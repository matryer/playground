import { DurableObject } from 'cloudflare:workers';
// @ts-ignore - plain-JS sim, mirrored from game-core/game.hpp
import { demoWorld, stepWorld, serialize, TICK } from './sim.mjs';

// One GameRoom per lobby code. Authoritative: clients only send inputs;
// the DO steps the world at 20 Hz and broadcasts state. Group play: up to
// 8 players, balanced across two teams (first joiner picks, rest auto-balance).
export class GameRoom extends DurableObject {
  world: any = demoWorld();
  sockets = new Set<WebSocket>();
  inputs: Record<number, { x: number; y: number; action: number }> = {};
  timer: ReturnType<typeof setInterval> | null = null;
  nextPlayerId = 0;

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/join') && request.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      const id = this.nextPlayerId++;
      const team = this.world.players.filter((p: any) => p.team === 0).length <=
        this.world.players.filter((p: any) => p.team === 1).length ? 0 : 1;
      const spawn = team === 0 ? { x: -13, y: id % 2 ? 2 : -2 } : { x: 13, y: id % 2 ? 2 : -2 };
      this.world.players.push({ id, team, pos: spawn, alive: true, respawnIn: 0, minerals: 0 });
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ playerId: id });
      server.send(JSON.stringify({ t: 'welcome', playerId: id, team }));
      this.start();
      return new Response(null, { status: 101, webSocket: client });
    }
    if (url.pathname.endsWith('/state')) return new Response(serialize(this.world), { headers: { 'content-type': 'application/json' } });
    return new Response('not found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    try {
      const msg = JSON.parse(String(message));
      const att = ws.deserializeAttachment() as { playerId: number } | null;
      if (msg.t === 'input' && att) this.inputs[att.playerId] = { x: msg.x || 0, y: msg.y || 0, action: msg.action || 0 };
    } catch { /* ignore malformed input */ }
  }
  async webSocketClose(ws: WebSocket) {
    this.sockets.delete(ws);
    const att = ws.deserializeAttachment() as { playerId: number } | null;
    if (att) this.world.players = this.world.players.filter((p: any) => p.id !== att.playerId);
    if (this.world.players.length === 0) { this.stop(); this.world = demoWorld(); this.nextPlayerId = 0; }
  }
  async webSocketError() { /* connection dropped; close handler cleans up */ }

  private start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      stepWorld(this.world, this.inputs);
      const payload = serialize(this.world);
      // ctx.getWebSockets() is the durable set; fall back to local set.
      for (const ws of this.ctx.getWebSockets()) { try { ws.send(payload); } catch { /* dead socket */ } }
      if (this.world.winner >= 0) this.stop();
    }, TICK * 1000);
  }
  private stop() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
}
