<script lang="ts">
  let code = $state('');
  let name = $state('');
  async function create() {
    const r = await fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
    const j = await r.json(); location.href = `/play?room=${j.code}`;
  }
  function join() { if (code.trim()) location.href = `/play?room=${encodeURIComponent(code.trim().toUpperCase())}`; }
</script>
<main>
  <h1>🔆 LIGHT 2026</h1>
  <p>Steampunk top-down laser warfare. Rotate mirrors, melt rock, harvest minerals,
     burn the enemy base — and don't touch a beam. Play with friends via a 4-letter room code.</p>
  <button onclick={create}>⚙ Create a room</button>
  <form onsubmit={(e) => { e.preventDefault(); join(); }}>
    <input bind:value={code} placeholder="ROOM CODE" maxlength="4" aria-label="Room code" />
    <button type="submit">Join</button>
  </form>
  <p class="hint">Works on phone, tablet and desktop. The Unity WebGL client and this
    web client play in the same rooms (same WebSocket protocol).</p>
</main>
<style>
  main { font-family: Georgia, serif; max-width: 640px; margin: 4rem auto; padding: 1rem; text-align: center; color: #f3d9a4; background: #1a120b; min-height: 100vh; }
  button { background: #b8860b; border: 2px solid #f3d9a4; padding: .7rem 1.2rem; font-size: 1.1rem; cursor: pointer; }
  input { padding: .6rem; font-size: 1.2rem; text-transform: uppercase; }
</style>
