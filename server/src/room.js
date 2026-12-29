import { DurableObject } from 'cloudflare:workers';

const maxGuests = 8;
const maxMessageLength = 16384;
const maxMessagesPerSecond = { host: 1500, guest: 200 };
const closeCodes = { hostLeft: 4000, removed: 4001, missing: 4004, full: 4008, taken: 4009 };

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rates = new Map();
  }

  async fetch(request) {
    const role = new URL(request.url).searchParams.get('role');
    const [client, socket] = Object.values(new WebSocketPair());
    const refusal = this.findRefusal(role);

    if (refusal) {
      socket.accept();
      socket.close(refusal, 'refused');
    } else {
      const id = role === 'host' ? 'host' : crypto.randomUUID();
      this.ctx.acceptWebSocket(socket, [role, id]);
      socket.serializeAttachment({ role, id });
      if (role === 'guest') this.sendToHost({ from: id, event: 'open' });
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  findRefusal(role) {
    const hasHost = this.findOpen('host').length > 0;
    if (role === 'host') return hasHost ? closeCodes.taken : 0;
    if (!hasHost) return closeCodes.missing;
    return this.findOpen('guest').length >= maxGuests ? closeCodes.full : 0;
  }

  findOpen(tag) {
    return this.ctx.getWebSockets(tag).filter((socket) => socket.readyState === WebSocket.OPEN);
  }

  sendToHost(message) {
    this.findOpen('host').forEach((host) => host.send(JSON.stringify(message)));
  }

  isWithinRate(id, role) {
    const now = Date.now();
    const rate = this.rates.get(id);
    if (!rate || now - rate.start > 1000) {
      this.rates.set(id, { start: now, count: 1 });
      return true;
    }
    rate.count += 1;
    return rate.count <= maxMessagesPerSecond[role];
  }

  webSocketMessage(socket, text) {
    const { role, id } = socket.deserializeAttachment();
    if (typeof text !== 'string' || text.length > maxMessageLength) {
      socket.close(1009, 'invalid message');
      this.handleLeave(socket);
      return;
    }
    if (!this.isWithinRate(id, role)) return;

    let message;
    try {
      message = JSON.parse(text);
    } catch {
      return;
    }
    if (role === 'guest') {
      this.sendToHost({ from: id, data: message });
    } else {
      this.passToGuest(message);
    }
  }

  passToGuest(message) {
    if (typeof message !== 'object' || message === null || typeof message.to !== 'string') return;
    this.findOpen(message.to).forEach((guest) => {
      if (guest.deserializeAttachment().role !== 'guest') return;
      if (message.close === true) {
        guest.close(closeCodes.removed, 'removed');
      } else {
        guest.send(JSON.stringify(message.data ?? null));
      }
    });
  }

  handleLeave(socket) {
    const { role, id } = socket.deserializeAttachment();
    this.rates.delete(id);
    if (role === 'guest') {
      this.sendToHost({ from: id, event: 'close' });
    } else if (this.findOpen('host').length === 0) {
      this.findOpen('guest').forEach((guest) => guest.close(closeCodes.hostLeft, 'host left'));
    }
  }

  webSocketClose(socket) {
    socket.close(1000);
    this.handleLeave(socket);
  }

  webSocketError(socket) {
    this.handleLeave(socket);
  }
}
