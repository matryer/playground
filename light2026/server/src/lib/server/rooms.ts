// Adapter-cloudflare v7: bindings arrive via the `platform` argument of
// request handlers (no cloudflare:workers virtual module in this version).
export function roomStub(platform: App.Platform, code: string) {
  const ns = (platform.env as any).GAME_ROOMS;
  return ns.get(ns.idFromName(code.toUpperCase()));
}
export function newCode(): string {
  return Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
}
