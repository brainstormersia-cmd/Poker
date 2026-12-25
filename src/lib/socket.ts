import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientSnapshot, ClientToServerMessage, ServerToClientMessage } from '../game/types';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

interface StoredSession {
  roomCode: string;
  playerId: string;
  sessionToken: string;
  name: string;
  avatarId: string;
}

const SESSION_KEY = 'royal_table_session_v1';

export function loadStoredSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed.roomCode || !parsed.sessionToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: StoredSession | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY);
    } else {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export function useRoyalSocket(onError?: (msg: string) => void) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const queueRef = useRef<ClientToServerMessage[]>([]);

  const [connState, setConnState] = useState<ConnectionState>('connecting');
  const [snapshot, setSnapshot] = useState<ClientSnapshot | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const reconnectPayloadRef = useRef<ClientToServerMessage | null>(null);

  const flushQueue = useCallback(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    while (queueRef.current.length > 0) {
      const next = queueRef.current.shift()!;
      ws.send(JSON.stringify(next));
    }
  }, []);

  const connect = useCallback(() => {
    if (!mountedRef.current) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mountedRef.current) return;
        setConnState('connected');
        if (reconnectPayloadRef.current) {
          ws.send(JSON.stringify(reconnectPayloadRef.current));
        }
        flushQueue();
      };

      ws.onmessage = (evt) => {
        if (!mountedRef.current) return;
        let msg: ServerToClientMessage;
        try {
          msg = JSON.parse(String(evt.data)) as ServerToClientMessage;
        } catch {
          return;
        }
        if (msg.type === 'room:created') {
          setRoomCode(msg.roomCode);
          setSnapshot(msg.snapshot);
          setLastError(null);
          reconnectPayloadRef.current = { type: 'tv:attach', roomCode: msg.roomCode };
        } else if (msg.type === 'player:joined') {
          setRoomCode(msg.roomCode);
          setPlayerId(msg.playerId);
          setSnapshot(msg.snapshot);
          setLastError(null);
          const self = msg.snapshot.players.find((p) => p.id === msg.playerId);
          if (self) {
            saveStoredSession({
              roomCode: msg.roomCode,
              playerId: msg.playerId,
              sessionToken: msg.sessionToken,
              name: self.name,
              avatarId: self.avatarId,
            });
            reconnectPayloadRef.current = {
              type: 'player:join',
              roomCode: msg.roomCode,
              name: self.name,
              avatarId: self.avatarId,
              sessionToken: msg.sessionToken,
            };
          }
        } else if (msg.type === 'snapshot') {
          setRoomCode(msg.snapshot.code);
          setSnapshot(msg.snapshot);
          if (msg.snapshot.role === 'tv') {
            reconnectPayloadRef.current = { type: 'tv:attach', roomCode: msg.snapshot.code };
          }
        } else if (msg.type === 'error') {
          setLastError(msg.message);
          onErrorRef.current?.(msg.message);
        }
      };

      ws.onclose = () => {
        if (!mountedRef.current) return;
        setConnState('reconnecting');
        if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
        reconnectTimer.current = setTimeout(connect, 1400);
      };

      ws.onerror = () => {
        if (!mountedRef.current) return;
        setConnState('reconnecting');
      };
    } catch {
      setConnState('offline');
    }
  }, [flushQueue]);

  useEffect(() => {
    mountedRef.current = true;
    connect();
    const ping = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping' }));
      }
    }, 20000);

    return () => {
      mountedRef.current = false;
      clearInterval(ping);
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  const send = useCallback((msg: ClientToServerMessage) => {
    if (msg.type === 'tv:attach' || msg.type === 'player:join') {
      reconnectPayloadRef.current = msg;
    }
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    } else {
      queueRef.current.push(msg);
    }
  }, []);

  const clearError = useCallback(() => setLastError(null), []);

  const leaveSession = useCallback(() => {
    saveStoredSession(null);
    reconnectPayloadRef.current = null;
    setSnapshot(null);
    setRoomCode(null);
    setPlayerId(null);
  }, []);

  return {
    connState,
    snapshot,
    roomCode,
    playerId,
    lastError,
    clearError,
    send,
    leaveSession,
  };
}
