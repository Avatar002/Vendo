import { first, insertedId, run, HttpError } from './db.js';

export async function push(env, userId, event, data) {
  const id = env.REALTIME.idFromName(String(userId));
  const stub = env.REALTIME.get(id);
  await stub.fetch('https://realtime/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, data }),
  });
}

export async function createNotification(env, userId, type, body, offerId) {
  const result = await run(
    env.DB,
    'INSERT INTO notifications(user_id,type,body,offer_id) VALUES(?,?,?,?)',
    userId,
    type,
    body,
    offerId,
  );
  const notification = await first(env.DB, 'SELECT * FROM notifications WHERE id=?', insertedId(result));
  await push(env, userId, 'notification', notification);
  return notification;
}

export async function persistMessage(env, userId, input) {
  if (!input || input.type !== 'message') throw new HttpError(400, 'Unknown message type');
  const offerId = Number(input.offer_id);
  if (!Number.isInteger(offerId) || offerId < 1) throw new HttpError(400, 'Invalid offer');
  if (typeof input.body !== 'string' || !input.body.trim() || input.body.length > 1000) {
    throw new HttpError(400, 'Message must be 1 to 1000 characters');
  }
  const offer = await first(
    env.DB,
    'SELECT o.*,l.seller_id FROM offers o JOIN listings l ON l.id=o.listing_id WHERE o.id=?',
    offerId,
  );
  if (!offer) throw new HttpError(404, 'Offer not found');
  if (offer.buyer_id !== userId && offer.seller_id !== userId) throw new HttpError(403, 'Forbidden');
  const result = await run(
    env.DB,
    'INSERT INTO messages(offer_id,sender_id,body) VALUES(?,?,?)',
    offerId,
    userId,
    input.body.trim(),
  );
  const message = await first(
    env.DB,
    'SELECT m.*,u.name sender_name FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.id=?',
    insertedId(result),
  );
  const recipientId = userId === offer.buyer_id ? offer.seller_id : offer.buyer_id;
  await createNotification(env, recipientId, 'message', `New message from ${message.sender_name}`, offerId);
  return {
    message,
    senderId: userId,
    recipientId: userId === offer.buyer_id ? offer.seller_id : offer.buyer_id,
  };
}

export class UserRealtimeSqlite {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/connect' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      server.serializeAttachment({ userId: Number(url.searchParams.get('userId')) });
      this.state.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }
    if (url.pathname === '/push' && request.method === 'POST') {
      const { event, data } = await request.json();
      this.broadcast(event, data);
      return new Response(null, { status: 204 });
    }
    return new Response('Not found', { status: 404 });
  }

  async webSocketMessage(socket, raw) {
    try {
      const attachment = socket.deserializeAttachment();
      const input = JSON.parse(raw);
      const { message, senderId, recipientId } = await persistMessage(this.env, attachment.userId, input);
      const event = JSON.stringify({ event: 'message', data: message });
      this.broadcastRaw([senderId], event);
      await push(this.env, recipientId, 'message', message);
    } catch (error) {
      if (!(error instanceof HttpError)) {
        console.error(JSON.stringify({
          event: 'websocket_message_failed',
          error: error instanceof Error ? error.message : 'Unknown error',
        }));
      }
      const message = error instanceof HttpError ? error.message : 'Invalid message';
      socket.send(JSON.stringify({ event: 'error', data: { error: message } }));
    }
  }

  webSocketError(socket) {
    socket.close();
  }

  broadcast(event, data) {
    this.broadcastRaw(null, JSON.stringify({ event, data }));
  }

  broadcastRaw(userIds, serialized) {
    const accepted = new Set(userIds || []);
    for (const socket of this.state.getWebSockets()) {
      const { userId } = socket.deserializeAttachment() || {};
      if ((!userIds || accepted.has(userId)) && socket.readyState === WebSocket.READY_STATE_OPEN) {
        socket.send(serialized);
      }
    }
  }
}
