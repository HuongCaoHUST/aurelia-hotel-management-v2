import { API_BASE_URL } from './booking';

// The mobile app never holds a realtime API key. It connects to the backend's
// WebSocket endpoint, which is the one that knows how to broadcast events.
function websocketUrl() {
  return (
    API_BASE_URL
      .replace(/^https:/, 'wss:')
      .replace(/^http:/, 'ws:')
      .replace(/\/api\/?$/, '') + '/ws/reservations'
  );
}

let socket = null;
let reconnectTimer = null;
let shouldReconnect = true;
const listeners = new Set();

function notify(event) {
  listeners.forEach((fn) => {
    try {
      fn(event);
    } catch {
      // ignore listener errors
    }
  });
}

function scheduleReconnect() {
  if (!shouldReconnect || reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectRealtime();
  }, 5000);
}

export function connectRealtime() {
  if (socket) return;
  shouldReconnect = true;
  try {
    socket = new WebSocket(websocketUrl());
  } catch {
    socket = null;
    scheduleReconnect();
    return;
  }

  socket.onmessage = (message) => {
    try {
      notify(JSON.parse(message.data));
    } catch {
      // ignore malformed messages
    }
  };
  socket.onclose = () => {
    socket = null;
    scheduleReconnect();
  };
  socket.onerror = () => {
    try {
      socket?.close();
    } catch {
      // ignore
    }
  };
}

export function subscribeRealtime(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function disconnectRealtime() {
  shouldReconnect = false;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (socket) {
    try {
      socket.close();
    } catch {
      // ignore
    }
    socket = null;
  }
}
