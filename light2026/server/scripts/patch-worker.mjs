// adapter-cloudflare generates a worker with only a default (fetch) export,
// but Durable Objects must be named exports. Append the export (idempotent).
// Wrangler re-bundles _worker.js, resolving the .ts source.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const p = '.svelte-kit/cloudflare/_worker.js';
if (!existsSync(p)) { console.error('patch-worker: no generated worker at', p); process.exit(1); }
const src = readFileSync(p, 'utf8');
if (src.includes('LIGHT2026_DO_EXPORT')) { console.log('patch-worker: already patched'); process.exit(0); }
writeFileSync(p, src + "\n// LIGHT2026_DO_EXPORT - do not remove\nexport { GameRoom } from '../../src/lib/durable-objects.ts';\n");
console.log('patch-worker: GameRoom export appended');
