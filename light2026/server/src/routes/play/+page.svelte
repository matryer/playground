<script lang="ts">
  import { page } from '$app/stores';
  const room = $page.url.searchParams.get('room') ?? 'DEMO';
  let canvas: HTMLCanvasElement, state: any = null, me = $state(-1), team = $state(0);
  const keys = new Set<string>(); let touch = { x: 0, y: 0, action: 0 };
  const ctx = () => canvas.getContext('2d')!;
  function loop() {
    const c = ctx(), W = canvas.width, H = canvas.height;
    c.fillStyle = '#2b1d0e'; c.fillRect(0, 0, W, H);
    if (state) {
      const sx = W / state.width, sy = H / state.height, X = (x: number) => (x + state.width / 2) * sx, Y = (y: number) => (y + state.height / 2) * sy;
      for (const r of state.rocks) { c.fillStyle = r.melted ? '#3a2c1a' : '#8a6d3b'; c.beginPath(); c.arc(X(r.pos.x), Y(r.pos.y), r.radius * sx, 0, 7); c.fill(); if (r.melted && !r.claimed) { c.fillStyle = '#ffd700'; c.fillText('◆×3', X(r.pos.x) - 12, Y(r.pos.y)); } }
      for (const b of state.bases) { c.fillStyle = b.team ? '#c0392b' : '#2980b9'; c.beginPath(); c.arc(X(b.pos.x), Y(b.pos.y), b.radius * sx, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillText(`♥ ${Math.ceil(b.hp)}`, X(b.pos.x) - 16, Y(b.pos.y)); }
      for (const m of state.mirrors) { c.strokeStyle = '#f3d9a4'; c.lineWidth = 4; c.beginPath(); c.moveTo(X(m.pos.x) - Math.cos(m.angle) * m.halfLen * sx, Y(m.pos.y) - Math.sin(m.angle) * m.halfLen * sy); c.lineTo(X(m.pos.x) + Math.cos(m.angle) * m.halfLen * sx, Y(m.pos.y) + Math.sin(m.angle) * m.halfLen * sy); c.stroke(); }
      for (const s of state.sources) { c.fillStyle = s.on ? '#ffdd55' : '#666'; c.beginPath(); c.arc(X(s.pos.x), Y(s.pos.y), 8, 0, 7); c.fill(); }
      for (const seg of state.beams) { c.strokeStyle = '#ff4444'; c.lineWidth = 5; c.shadowColor = '#ff0000'; c.shadowBlur = 12; c.beginPath(); c.moveTo(X(seg.from.x), Y(seg.from.y)); c.lineTo(X(seg.to.x), Y(seg.to.y)); c.stroke(); c.shadowBlur = 0; }
      for (const p of state.players) { c.fillStyle = p.alive ? (p.team ? '#e74c3c' : '#3498db') : '#555'; c.beginPath(); c.arc(X(p.pos.x), Y(p.pos.y), 0.4 * sx, 0, 7); c.fill(); if (p.id === me) { c.strokeStyle = '#fff'; c.stroke(); } if (p.minerals) c.fillStyle = '#ffd700', c.fillText(`◆${p.minerals}`, X(p.pos.x) - 10, Y(p.pos.y) - 14); }
    }
    requestAnimationFrame(loop);
  }
  $effect(() => {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${location.host}/rooms/${room}/ws`);
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'welcome') { me = m.playerId; team = m.team; } if (m.t === 'state') state = m; };
    const send = () => {
      let x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + touch.x;
      let y = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0) + touch.y;
      const action = keys.has('e') || touch.action === 1 ? 1 : keys.has('q') || touch.action === 2 ? 2 : 0;
      if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'input', x, y, action }));
    };
    const iv = setInterval(send, 50);
    loop();
    return () => { clearInterval(iv); ws.close(); };
  });
</script>
<svelte:window onkeydown={(e) => keys.add(e.key.toLowerCase())} onkeyup={(e) => keys.delete(e.key.toLowerCase())} />
<main>
  <header>🔆 Room <b>{room}</b> — You: <b>{team ? 'RED' : 'BLUE'}</b> · WASD/arrows move · <b>E</b> interact (toggle laser / rotate mirror, when close) · <b>Q</b> build mirror (◆3) · Drag to move, tap buttons on touch</header>
  <canvas bind:this={canvas} width="960" height="576" tabindex="0"
    onpointerdown={(e) => { const r = canvas.getBoundingClientRect(); const dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; touch.x = dx > 12 ? 1 : dx < -12 ? -1 : 0; touch.y = dy > 12 ? 1 : dy < -12 ? -1 : 0; }}
    onpointerup={() => { touch.x = 0; touch.y = 0; }}></canvas>
  <div class="btns">
    <button onpointerdown={() => (touch.action = 1)} onpointerup={() => (touch.action = 0)}>⚙ Interact</button>
    <button onpointerdown={() => (touch.action = 2)} onpointerup={() => (touch.action = 0)}>🪞 Build ◆3</button>
  </div>
  {#if state?.winner >= 0}<h2>🏆 {state.winner ? 'RED' : 'BLUE'} wins!</h2>{/if}
</main>
<style> main { background:#1a120b; color:#f3d9a4; font-family: Georgia, serif; padding:1rem; text-align:center; } canvas { max-width: 100%; border: 3px solid #b8860b; background:#2b1d0e; } .btns button { font-size:1.3rem; padding:1rem 1.5rem; margin:.5rem; } </style>
