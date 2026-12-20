// TypeScript/JavaScript mirror of game-core/game.hpp (the C++ source of truth).
// Authoritative on the server: Durable Object runs step() at 20 Hz.
// Protocol: client -> {t:'input', x, y, action} ; server -> {t:'state', ...} 20 Hz
export const TICK = 0.05;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dot = (a, b) => a.x * b.x + a.y * b.y;
const len = (a) => Math.hypot(a.x, a.y);
const norm = (a) => { const l = len(a); return l > 1e-9 ? { x: a.x / l, y: a.y / l } : { x: 1, y: 0 }; };

export function demoWorld() {
  return {
    width: 40, height: 24, winner: -1,
    players: [
      { id: 0, team: 0, pos: { x: -13, y: -2 }, alive: true, respawnIn: 0, minerals: 0 },
      { id: 1, team: 0, pos: { x: -13, y: 2 }, alive: true, respawnIn: 0, minerals: 0 },
      { id: 2, team: 1, pos: { x: 13, y: -2 }, alive: true, respawnIn: 0, minerals: 0 },
      { id: 3, team: 1, pos: { x: 13, y: 2 }, alive: true, respawnIn: 0, minerals: 0 },
    ],
    sources: [
      { id: 0, team: 0, pos: { x: -15, y: 0 }, angle: 0, on: true, power: 10 },
      { id: 1, team: 1, pos: { x: 15, y: 0 }, angle: Math.PI, on: true, power: 10 },
    ],
    mirrors: [], // {id, team, pos, angle (surface), halfLen}
    rocks: [
      { id: 0, pos: { x: 0, y: 0 }, radius: 1.2, hp: 60, melted: false, claimed: false },
      { id: 1, pos: { x: -7, y: -6 }, radius: 1.0, hp: 45, melted: false, claimed: false },
      { id: 2, pos: { x: 7, y: 6 }, radius: 1.0, hp: 45, melted: false, claimed: false },
    ],
    bases: [
      { id: 0, team: 0, pos: { x: -17, y: 0 }, radius: 1.2, hp: 200 },
      { id: 1, team: 1, pos: { x: 17, y: 0 }, radius: 1.2, hp: 200 },
    ],
    beams: [],
  };
}
function rayCircle(o, d, c, r) {
  const oc = { x: o.x - c.x, y: o.y - c.y }; const b = 2 * dot(oc, d); const cc = dot(oc, oc) - r * r;
  const disc = b * b - 4 * cc; if (disc < 0) return -1;
  let t = (-b - Math.sqrt(disc)) / 2; if (t < 1e-4) t = (-b + Math.sqrt(disc)) / 2;
  return t > 1e-4 ? t : -1;
}
function rayMirror(o, d, m) {
  const tangent = { x: Math.cos(m.angle), y: Math.sin(m.angle) };
  const n = { x: -tangent.y, y: tangent.x }; const denom = dot(d, n); if (Math.abs(denom) < 1e-9) return null;
  const t = dot({ x: m.pos.x - o.x, y: m.pos.y - o.y }, n) / denom; if (t < 1e-4) return null;
  const hit = { x: o.x + d.x * t, y: o.y + d.y * t };
  const along = dot({ x: hit.x - m.pos.x, y: hit.y - m.pos.y }, tangent);
  if (along > m.halfLen || along < -m.halfLen) return null;
  return { t, reflected: { x: d.x - n.x * 2 * dot(d, n), y: d.y - n.y * 2 * dot(d, n) } };
}
function traceBeam(w, src) {
  if (!src.on || w.winner >= 0) return;
  let o = { ...src.pos }; let d = { x: Math.cos(src.angle), y: Math.sin(src.angle) };
  for (let bounce = 0; bounce < 8; ++bounce) {
    let bestT = Infinity, kind = 5, hitId = -1, reflected = null;
    let tWall = Infinity;
    if (d.x > 1e-9) tWall = Math.min(tWall, (w.width / 2 - o.x) / d.x);
    if (d.x < -1e-9) tWall = Math.min(tWall, (-w.width / 2 - o.x) / d.x);
    if (d.y > 1e-9) tWall = Math.min(tWall, (w.height / 2 - o.y) / d.y);
    if (d.y < -1e-9) tWall = Math.min(tWall, (-w.height / 2 - o.y) / d.y);
    bestT = tWall;
    for (const m of w.mirrors) { const r = rayMirror(o, d, m); if (r && r.t < bestT) { bestT = r.t; kind = 1; hitId = m.id; reflected = r.reflected; } }
    for (const r of w.rocks) { if (r.melted) continue; const t = rayCircle(o, d, r.pos, r.radius); if (t > 0 && t < bestT) { bestT = t; kind = 2; hitId = r.id; } }
    for (const b of w.bases) { const t = rayCircle(o, d, b.pos, b.radius); if (t > 0 && t < bestT) { bestT = t; kind = 3; hitId = b.id; } }
    for (const p of w.players) { if (!p.alive) continue; const t = rayCircle(o, d, p.pos, 0.4); if (t > 0 && t < bestT) { bestT = t; kind = 4; hitId = p.id; } }
    const end = { x: o.x + d.x * bestT, y: o.y + d.y * bestT };
    w.beams.push({ from: o, to: end, hitKind: kind, hitId });
    if (kind === 4) { const p = w.players.find((q) => q.id === hitId); if (p && p.alive) { p.alive = false; p.respawnIn = 3; } }
    o = end; if (kind !== 1) break; d = norm(reflected);
  }
}
export function stepWorld(w, inputs = {}) {
  if (w.winner >= 0) return;
  w.beams = [];
  for (const p of w.players) {
    if (!p.alive) { p.respawnIn -= TICK; if (p.respawnIn <= 0) { p.alive = true; p.pos = p.team === 0 ? { x: -13, y: -2 } : { x: 13, y: -2 }; } continue; }
    const inp = inputs[p.id]; let mv = inp ? { x: inp.x || 0, y: inp.y || 0 } : { x: 0, y: 0 };
    if (len(mv) > 1) mv = norm(mv);
    p.pos.x = clamp(p.pos.x + mv.x * 5 * TICK, -w.width / 2 + 0.4, w.width / 2 - 0.4);
    p.pos.y = clamp(p.pos.y + mv.y * 5 * TICK, -w.height / 2 + 0.4, w.height / 2 - 0.4);
  }
  // Shove: overlap => separate, no damage, either team.
  for (let i = 0; i < w.players.length; ++i) for (let j = i + 1; j < w.players.length; ++j) {
    const a = w.players[i], b = w.players[j]; if (!a.alive || !b.alive) continue;
    const diff = { x: b.pos.x - a.pos.x, y: b.pos.y - a.pos.y }; const dist = len(diff);
    if (dist < 0.8 && dist > 1e-9) { const n = { x: diff.x / dist, y: diff.y / dist }; const push = (0.8 - dist) / 2; a.pos.x -= n.x * push; a.pos.y -= n.y * push; b.pos.x += n.x * push; b.pos.y += n.y * push; }
  }
  // Interactions: physical proximity only (1.6). action 1 = toggle source / rotate mirror; 2 = build mirror (3 minerals).
  for (const p of w.players) {
    if (!p.alive) continue; const inp = inputs[p.id]; if (!inp || !inp.action) continue;
    if (inp.action === 1) {
      let best = null, bd = 1.6; for (const s of w.sources) { const d = Math.hypot(s.pos.x - p.pos.x, s.pos.y - p.pos.y); if (d < bd) { bd = d; best = s; } }
      if (best) { best.on = !best.on; continue; }
      bd = 1.6; for (const m of w.mirrors) { const d = Math.hypot(m.pos.x - p.pos.x, m.pos.y - p.pos.y); if (d < bd) { bd = d; best = m; } }
      if (best) best.angle += Math.PI / 12;
    } else if (inp.action === 2 && p.minerals >= 3) { p.minerals -= 3; w.mirrors.push({ id: w.mirrors.length, team: p.team, pos: { ...p.pos }, angle: Math.PI / 4, halfLen: 0.6 }); }
  }
  for (const src of w.sources) {
    const before = w.beams.length; traceBeam(w, src);
    for (let i = before; i < w.beams.length; ++i) {
      const seg = w.beams[i];
      if (seg.hitKind === 3) { const b = w.bases.find((q) => q.id === seg.hitId); if (b) b.hp -= src.power * TICK; }
      if (seg.hitKind === 2) { const r = w.rocks.find((q) => q.id === seg.hitId); if (r && !r.melted) { r.hp -= src.power * TICK; if (r.hp <= 0) r.melted = true; } }
    }
  }
  for (const b of w.bases) if (b.hp <= 0) w.winner = b.team === 0 ? 1 : 0;
  for (const p of w.players) if (p.alive) for (const r of w.rocks)
    if (r.melted && !r.claimed && Math.hypot(r.pos.x - p.pos.x, r.pos.y - p.pos.y) < r.radius + 0.7) { p.minerals += 3; r.claimed = true; }
}
export const serialize = (w) => JSON.stringify({ t: 'state', ...w });
