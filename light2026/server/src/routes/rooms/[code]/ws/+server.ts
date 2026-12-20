import { roomStub } from '$lib/server/rooms';
// Proxy the upgraded WebSocket request into the Durable Object.
export const GET = ({ request, params, platform }) =>
  roomStub(platform, params.code).fetch(new Request(request.url.replace(/\/ws$/, '/join'), request));
