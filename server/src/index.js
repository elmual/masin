export { Room } from './room.js';

const roomPath = /^\/room\/([a-z0-9]{10})$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const parts = roomPath.exec(url.pathname);
    const role = url.searchParams.get('role');

    if (!parts || (role !== 'host' && role !== 'guest')) {
      return new Response('Not found', { status: 404 });
    }
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('WebSocket required', { status: 426 });
    }
    if (!env.ALLOWED_ORIGINS.split(',').includes(request.headers.get('Origin'))) {
      return new Response('Forbidden', { status: 403 });
    }
    return env.ROOMS.get(env.ROOMS.idFromName(parts[1])).fetch(request);
  }
};
