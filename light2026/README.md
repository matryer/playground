# 🔆 LIGHT 2026 — Steampunk Laser Warfare

Two teams of brass automatons, viewed from above, fighting with their own
power. Each team has a **base laser** — the source of its power. You aim it
with **mirrors**, melt rock into **minerals**, and burn the enemy base.
Touch a beam — any beam, friend or foe — and you die. Bump into another
player and you **shove** them, undeterred. You can only interact with a
laser, mirror or rock when you physically walk up to it.

## Unity or Unreal? — Unity, decisively

Unreal's WebGL export is ~100 MB+, WebGPU-oriented and poor on mobile
browsers; Unity WebGL is wasm-mature, loads in seconds, and runs on phones,
tablets and desktops. The game is top-down and the simulation is
**server-authoritative**, so the engine only renders — Unreal's C++/Lumen
advantage buys nothing here. The C++ simulation core still exists
(`game-core/`, native tests, Wasm build) as the source of truth.

## Architecture

```
Browser / Unity WebGL (Wasm)  ──{t:"input"}──▶  SvelteKit Worker
        ▲ {t:"state"} 20 Hz              │
        └────── Durable Object: GameRoom ◀┘  (authoritative sim, 20 Hz)
```

- **`game-core/`** — pure C++17 simulation: ray-cast beams, mirror
  reflection, rock melting, mineral collection, shove physics, laser death,
  proximity-gated interactions. `cmake -B build -S . && ctest --test-dir build`
  (all 6 tests pass). Wasm via `build-wasm.sh` (Emscripten).
- **`server/`** — SvelteKit + `adapter-cloudflare` (v7) + a `GameRoom`
  Durable Object running a TypeScript mirror of the C++ sim (`src/lib/sim.mjs`,
  `npm test` — 4 tests pass). Rooms are 4-letter codes; up to 8 players,
  teams auto-balance. Lobby, `/play` canvas fallback (touch + keyboard) and
  the Unity client all share one WebSocket protocol.
- **`unity/`** — Unity 6 + URP top-down client (render-only). Build:
  Unity menu **Light2026 → Build WebGL (Wasm)** → `web/unity/`.

## Play locally

```sh
cd server
npm install
npm run dev          # http://localhost:8788
```

Create a room, share the code. Deploy:

```sh
cd server && npm run deploy   # wrangler deploy (Worker + Durable Object)
```

## Rules

| Action | How |
|---|---|
| Move | WASD / arrows / drag |
| Toggle base laser on/off | Walk to it, press **E** |
| Rotate mirror 15° | Walk to it, press **E** |
| Build mirror (◆3) | Press **Q** anywhere |
| Collect minerals | Melt a rock with a laser, switch it off, stand on the crater (◆3, once per rock) |
| Die | Touch any beam → respawn in 3 s |
| Shove | Walk into a player — physics push, no damage |
| Win | Reduce the enemy base to 0 HP |

## Status

- ✅ C++ core + tests, TS sim mirror + tests, SvelteKit Worker + Durable
  Object (verified live with `wrangler dev`: room creation + WebSocket
  input → state at 20 Hz).
- ✅ Unity client sources + WebGL build script (Unity itself is not
  installed in this environment — build the `.unity` scene per
  `unity/README.md`; no scene file is committed).
- ⏳ Deploy to Cloudflare (`npm run deploy`) and point `NetworkClient.serverUrl`
  at the deployed Worker.
