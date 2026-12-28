import { io } from 'socket.io-client';
import { getItem } from '../utils/storage';
import { STORAGE_KEYS, API_BASE_URL } from '../constants';

const SOCKET_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
let socket = null;

export const getSocket = async () => {
  if (socket?.connected) return socket;
  const token = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
  if (!token) return null;

  if (socket) {
    socket.auth = { token };
    if (!socket.connected) socket.connect();
    return socket;
  }

  socket = io(SOCKET_URL, {
    transports: ['websocket'],
    auth: { token },
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1500,
  });
  return socket;
};

export const disconnectSocket = () => {
  try { socket?.disconnect(); } catch {}
  socket = null;
};
