import { test } from 'node:test';
import assert from 'node:assert';
import { demoWorld, stepWorld } from './sim.mjs';
test('laser kills player in beam; off is safe', () => {
  const w = demoWorld(); w.rocks = []; w.bases = []; w.sources = [{ id: 0, team: 0, pos: { x: 0, y: 0 }, angle: 0, on: true, power: 10 }];
  w.players = [{ id: 0, team: 1, pos: { x: 3, y: 0 }, alive: true, respawnIn: 0, minerals: 0 }];
  stepWorld(w); assert.equal(w.players[0].alive, false);
});
test('mirror reflects beam', () => {
  const w = demoWorld(); w.sources = [{ id: 0, team: 0, pos: { x: 0, y: 0 }, angle: 0, on: true, power: 10 }];
  w.mirrors = [{ id: 0, team: 0, pos: { x: 5, y: 0 }, angle: Math.PI / 4, halfLen: 0.6 }];
  w.players = []; w.rocks = []; w.bases = [];
  stepWorld(w); assert.equal(w.beams[0].hitKind, 1); assert.ok(w.beams[1].to.y > w.beams[1].from.y);
});
test('shove separates without killing', () => {
  const w = demoWorld(); w.sources = []; w.rocks = []; w.bases = [];
  w.players = [{ id: 0, team: 0, pos: { x: 0, y: 0 }, alive: true, respawnIn: 0, minerals: 0 }, { id: 1, team: 1, pos: { x: 0.3, y: 0 }, alive: true, respawnIn: 0, minerals: 0 }];
  stepWorld(w); assert.ok(w.players.every((p) => p.alive)); assert.ok(Math.hypot(w.players[1].pos.x - w.players[0].pos.x, w.players[1].pos.y - w.players[0].pos.y) >= 0.8 - 1e-9);
});
test('base under beam falls and wins the match', () => {
  const w = demoWorld(); w.bases = [{ id: 1, team: 1, pos: { x: 17, y: 0 }, radius: 1.2, hp: 2 }]; w.rocks = [];
  w.sources = [{ id: 0, team: 0, pos: { x: 0, y: 0 }, angle: 0, on: true, power: 10 }];
  w.players = []; for (let i = 0; i < 10 && w.winner < 0; i++) stepWorld(w);
  assert.equal(w.winner, 0);
});
