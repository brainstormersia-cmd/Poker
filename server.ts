import dotenv from 'dotenv';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { decideBotAction } from './src/game/bot';
import {
  addBot,
  addPlayer,
  advanceStreetOrRunout,
  applyPlayerAction,
  buildSnapshot,
  createRoomState,
  handleTurnTimeout,
  rebuyPlayer,
  removePlayer,
  resetRoomToLobby,
  setPlayerReady,
  startHand,
  updateConfig,
} from './src/game/engine';
import type { ClientToServerMessage, RoomConfig, RoomState, ServerToClientMessage } from './src/game/types';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface ConnectedClient {
  ws: WebSocket;
  role: 'tv' | 'player';
  roomCode: string;
  playerId: string | null;
}

interface ManagedRoom {
  state: RoomState;
  clients: Set<ConnectedClient>;
  processedActionIds: Set<string>;
  turnTimer: ReturnType<typeof setTimeout> | null;
  botTimer: ReturnType<typeof setTimeout> | null;
  runoutTimer: ReturnType<typeof setTimeout> | null;
  nextHandTimer: ReturnType<typeof setTimeout> | null;
  lastActivityAt: number;
}

const rooms = new Map<string, ManagedRoom>();

function generateRoomCode(): string {
  for (let i = 0; i < 40; i++) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    const code = String(1000 + (buf[0] % 9000));
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function sendJson(ws: WebSocket, payload: ServerToClientMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function clearTimers(room: ManagedRoom): void {
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (room.runoutTimer) {
    clearTimeout(room.runoutTimer);
    room.runoutTimer = null;
  }
  if (room.nextHandTimer) {
    clearTimeout(room.nextHandTimer);
    room.nextHandTimer = null;
  }
}

function broadcastRoom(room: ManagedRoom): void {
  const now = Date.now();
  room.lastActivityAt = now;
  const tvSnap = buildSnapshot(room.state, 'tv', null, now);

  for (const client of room.clients) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    if (client.role === 'tv') {
      sendJson(client.ws, { type: 'snapshot', snapshot: tvSnap });
    } else if (client.playerId) {
      const pSnap = buildSnapshot(room.state, 'player', client.playerId, now);
      sendJson(client.ws, { type: 'snapshot', snapshot: pSnap });
    }
  }
}

function speedDelay(speed: RoomConfig['animationSpeed'], baseMs: number): number {
  if (speed === 'instant') return Math.max(90, Math.round(baseMs * 0.14));
  if (speed === 'fast') return Math.max(250, Math.round(baseMs * 0.48));
  return baseMs;
}

function scheduleNextStep(room: ManagedRoom): void {
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (room.runoutTimer) {
    clearTimeout(room.runoutTimer);
    room.runoutTimer = null;
  }
  if (room.nextHandTimer) {
    clearTimeout(room.nextHandTimer);
    room.nextHandTimer = null;
  }

  const st = room.state;
  if (st.status !== 'playing') return;

  // 1. Showdown -> schedule next hand automatically
  if (st.phase === 'showdown' && st.nextHandAt) {
    const delay = Math.max(400, st.nextHandAt - Date.now());
    room.nextHandTimer = setTimeout(() => {
      if (room.state.status === 'playing' && room.state.phase === 'showdown') {
        startHand(room.state);
        broadcastRoom(room);
        scheduleNextStep(room);
      }
    }, delay);
    return;
  }

  // 2. All-in runout -> step street by street with cinematic delay
  if (st.allInRunout && !st.activePlayerId) {
    const delay = speedDelay(st.config.animationSpeed, 1650);
    room.runoutTimer = setTimeout(() => {
      if (room.state.status !== 'playing' || !room.state.allInRunout) return;
      advanceStreetOrRunout(room.state);
      broadcastRoom(room);
      scheduleNextStep(room);
    }, delay);
    return;
  }

  // 3. Active player turn
  if (st.activePlayerId) {
    const active = st.players.find((p) => p.id === st.activePlayerId);
    if (!active) return;

    // Bot turn
    if (active.isBot) {
      const botDelay = speedDelay(st.config.animationSpeed, 950 + Math.floor(Math.random() * 650));
      room.botTimer = setTimeout(() => {
        if (room.state.status !== 'playing' || room.state.activePlayerId !== active.id) return;
        const botSnap = buildSnapshot(room.state, 'player', active.id);
        const actionId = `bot_${room.state.handNumber}_${room.state.handActionSeq}_${Date.now()}`;
        const decision = decideBotAction(botSnap, actionId);
        if (decision) {
          applyPlayerAction(room.state, active.id, decision);
          broadcastRoom(room);
          scheduleNextStep(room);
        }
      }, botDelay);
      return;
    }

    // Human turn deadline
    const waitMs = Math.max(500, (st.turnDeadline ?? Date.now() + st.turnDurationMs) - Date.now());
    room.turnTimer = setTimeout(() => {
      if (room.state.status !== 'playing' || room.state.activePlayerId !== active.id) return;
      handleTurnTimeout(room.state);
      broadcastRoom(room);
      scheduleNextStep(room);
    }, waitMs);
  }
}

function getOrCreateRoom(code: string, overrides?: Partial<RoomConfig>): ManagedRoom {
  const clean = code.trim().toUpperCase();
  let room = rooms.get(clean);
  if (!room) {
    room = {
      state: createRoomState(clean, overrides),
      clients: new Set(),
      processedActionIds: new Set(),
      turnTimer: null,
      botTimer: null,
      runoutTimer: null,
      nextHandTimer: null,
      lastActivityAt: Date.now(),
    };
    rooms.set(clean, room);
  }
  return room;
}

function recordActionId(room: ManagedRoom, actionId: string): boolean {
  if (!actionId || typeof actionId !== 'string') return false;
  if (room.processedActionIds.has(actionId)) return false;
  room.processedActionIds.add(actionId);
  if (room.processedActionIds.size > 500) {
    const first = room.processedActionIds.values().next().value;
    if (first) room.processedActionIds.delete(first);
  }
  return true;
}

function detachClient(client: ConnectedClient | null): void {
  if (!client) return;
  const room = rooms.get(client.roomCode);
  if (!room) return;
  room.clients.delete(client);
  if (client.role === 'player' && client.playerId) {
    const player = room.state.players.find((p) => p.id === client.playerId);
    // Only mark disconnected if no other socket is attached for same playerId
    const stillConnected = Array.from(room.clients).some(
      (c) => c.role === 'player' && c.playerId === client.playerId
    );
    if (player && !stillConnected) {
      player.connected = false;
      broadcastRoom(room);
    }
  }
}

// Cleanup abandoned rooms (> 4 hours idle and zero sockets)
setInterval(() => {
  const cutoff = Date.now() - 4 * 60 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    if (room.clients.size === 0 && room.lastActivityAt < cutoff) {
      clearTimers(room);
      rooms.delete(code);
    }
  }
}, 10 * 60 * 1000).unref();

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false, message: 'Stanza non trovata.' });
      return;
    }
    res.json({
      exists: true,
      code: room.state.code,
      status: room.state.status,
      variant: room.state.config.variant,
      playerCount: room.state.players.length,
      maxPlayers: room.state.config.maxPlayers,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    let boundClient: ConnectedClient | null = null;

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientToServerMessage;
      } catch {
        sendJson(ws, { type: 'error', message: 'Messaggio non valido.' });
        return;
      }

      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
        return;
      }

      if (msg.type === 'ping') {
        sendJson(ws, { type: 'pong', serverNow: Date.now() });
        return;
      }

      if (msg.type === 'tv:create') {
        detachClient(boundClient);
        const code = generateRoomCode();
        const room = getOrCreateRoom(code, msg.config);
        boundClient = { ws, role: 'tv', roomCode: code, playerId: null };
        room.clients.add(boundClient);
        const snapshot = buildSnapshot(room.state, 'tv', null);
        sendJson(ws, { type: 'room:created', roomCode: code, snapshot });
        return;
      }

      if (msg.type === 'tv:attach') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        if (!/^[A-Z0-9]{4}$/.test(code)) {
          sendJson(ws, { type: 'error', message: 'Codice stanza non valido.' });
          return;
        }
        detachClient(boundClient);
        const room = rooms.get(code) ?? getOrCreateRoom(code);
        boundClient = { ws, role: 'tv', roomCode: code, playerId: null };
        room.clients.add(boundClient);
        sendJson(ws, { type: 'snapshot', snapshot: buildSnapshot(room.state, 'tv', null) });
        return;
      }

      if (msg.type === 'player:join') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: `Stanza ${code} non trovata. Verifica il codice sulla TV.`, code: 'ROOM_NOT_FOUND' });
          return;
        }
        const res = addPlayer(room.state, {
          name: String(msg.name || ''),
          avatarId: String(msg.avatarId || 'marco'),
          sessionToken: msg.sessionToken ? String(msg.sessionToken) : undefined,
        });
        if (res.error || !res.player) {
          sendJson(ws, { type: 'error', message: res.error || 'Impossibile accedere alla stanza.' });
          return;
        }
        detachClient(boundClient);
        boundClient = { ws, role: 'player', roomCode: code, playerId: res.player.id };
        room.clients.add(boundClient);

        const pSnap = buildSnapshot(room.state, 'player', res.player.id);
        sendJson(ws, {
          type: 'player:joined',
          roomCode: code,
          playerId: res.player.id,
          sessionToken: res.player.sessionToken,
          snapshot: pSnap,
        });
        broadcastRoom(room);
        return;
      }

      // All remaining actions require a valid bound room
      const roomCode = 'roomCode' in msg ? String(msg.roomCode || '').trim().toUpperCase() : '';
      const room = rooms.get(roomCode);
      if (!room || !boundClient || boundClient.roomCode !== roomCode) {
        sendJson(ws, { type: 'error', message: 'Sessione stanza non attiva.' });
        return;
      }

      switch (msg.type) {
        case 'tv:update_config': {
          if (boundClient.role !== 'tv') return;
          const res = updateConfig(room.state, msg.config || {});
          if (res.error) {
            sendJson(ws, { type: 'error', message: res.error });
            return;
          }
          broadcastRoom(room);
          break;
        }

        case 'tv:add_bot': {
          if (boundClient.role !== 'tv') return;
          const res = addBot(room.state);
          if (res.error) {
            sendJson(ws, { type: 'error', message: res.error });
            return;
          }
          broadcastRoom(room);
          break;
        }

        case 'tv:remove_player': {
          if (boundClient.role !== 'tv') return;
          removePlayer(room.state, String(msg.playerId || ''));
          broadcastRoom(room);
          break;
        }

        case 'tv:start_game': {
          if (boundClient.role !== 'tv') return;
          const res = startHand(room.state);
          if (res.error) {
            sendJson(ws, { type: 'error', message: res.error });
            return;
          }
          broadcastRoom(room);
          scheduleNextStep(room);
          break;
        }

        case 'tv:next_hand': {
          if (boundClient.role !== 'tv') return;
          if (room.state.phase === 'showdown' && room.state.status === 'playing') {
            clearTimers(room);
            const res = startHand(room.state);
            if (res.error) {
              sendJson(ws, { type: 'error', message: res.error });
              return;
            }
            broadcastRoom(room);
            scheduleNextStep(room);
          }
          break;
        }

        case 'tv:restart_lobby': {
          if (boundClient.role !== 'tv') return;
          clearTimers(room);
          resetRoomToLobby(room.state);
          broadcastRoom(room);
          break;
        }

        case 'player:ready': {
          if (boundClient.role !== 'player' || !boundClient.playerId) return;
          setPlayerReady(room.state, boundClient.playerId, Boolean(msg.ready));
          broadcastRoom(room);
          break;
        }

        case 'player:update_profile': {
          if (boundClient.role !== 'player' || !boundClient.playerId) return;
          const pid = boundClient.playerId;
          const p = room.state.players.find((pl) => pl.id === pid);
          if (p && room.state.status === 'lobby') {
            if (msg.name && msg.name.trim()) p.name = msg.name.trim().slice(0, 18);
            if (msg.avatarId) p.avatarId = msg.avatarId;
            broadcastRoom(room);
          }
          break;
        }

        case 'player:action': {
          if (boundClient.role !== 'player' || !boundClient.playerId) return;
          const action = msg.action;
          if (!action || typeof action !== 'object') return;
          if (!recordActionId(room, action.actionId)) {
            return; // Silently ignore duplicate retry
          }
          const res = applyPlayerAction(room.state, boundClient.playerId, action);
          if (res.error) {
            sendJson(ws, { type: 'error', message: res.error });
            return;
          }
          broadcastRoom(room);
          scheduleNextStep(room);
          break;
        }

        case 'player:rebuy': {
          if (boundClient.role !== 'player' || !boundClient.playerId) return;
          const res = rebuyPlayer(room.state, boundClient.playerId);
          if (res.error) {
            sendJson(ws, { type: 'error', message: res.error });
            return;
          }
          broadcastRoom(room);
          break;
        }

        case 'player:leave': {
          if (boundClient.role !== 'player' || !boundClient.playerId) return;
          const pid = boundClient.playerId;
          if (room.state.status === 'lobby') {
            removePlayer(room.state, pid);
          } else {
            const p = room.state.players.find((pl) => pl.id === pid);
            if (p) p.connected = false;
          }
          detachClient(boundClient);
          boundClient = null;
          broadcastRoom(room);
          break;
        }
      }
    });

    ws.on('close', () => {
      detachClient(boundClient);
      boundClient = null;
    });

    ws.on('error', () => {
      detachClient(boundClient);
      boundClient = null;
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const staticDir = __dirname;
    app.use(express.static(staticDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(staticDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ROYAL TABLE server listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start ROYAL TABLE server:', err);
  process.exit(1);
});
