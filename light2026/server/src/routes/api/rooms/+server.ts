import { json } from '@sveltejs/kit';
import { newCode, roomStub } from '$lib/server/rooms';
export async function POST({ request, platform }) {
  const body = await request.json().catch(() => ({}));
  const code = newCode();
  await roomStub(platform, code).fetch(new URL('https://room/state'));
  return json({ code, name: body.name ?? null }, { status: 201 });
}
