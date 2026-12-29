import React, { useEffect, useRef } from 'react';
import { Platform, AppState } from 'react-native';
import { useSelector } from 'react-redux';
import * as Notifications from 'expo-notifications';
import { notificationAPI } from '../../services/api';
import { getItem, setItem } from '../../utils/storage';
import { io } from 'socket.io-client';
import { navigate, navigationRef } from '../../navigation/navigationRef';
import { API_BASE_URL, STORAGE_KEYS } from '../../constants';

const SOCKET_URL = API_BASE_URL.replace('/api/v1', '');
const SEEN_KEY = 'seenNotificationIds';
const PERMISSION_KEY = 'notifPermissionGranted';
const POLL_MS = 20000;

async function ensureDefaultChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Curry4U Updates',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#5F3CAD',
      sound: 'default',
      enableVibrate: true,
      showBadge: true,
    });
  } catch {}
}

// Polls the notification inbox and shows an immediate local banner for new items.
// Works even when Expo Go push delivery is unavailable.
export default function NotificationBridge() {
  const token = useSelector((s) => s.auth?.token);
  const initialized = useRef(false);

  useEffect(() => {
    if (Platform.OS === 'web' || !token) {
      initialized.current = false;
      return undefined;
    }

    let active = true;
    let responseSub;

    const maybeOpenIncomingCall = (data) => {
      const type = String(data?.type || '');
      const callSessionId = data?.callSessionId;
      if (type === 'INCOMING_CALL' && callSessionId) {
        if (navigationRef.getCurrentRoute?.()?.name === 'IncomingCall') return;
        navigate('IncomingCall', { callSessionId: String(callSessionId), orderId: data?.orderId ? String(data.orderId) : undefined });
      }
    };

    responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
      maybeOpenIncomingCall(response?.notification?.request?.content?.data || {});
    });

    const check = async () => {
      try {
        const res = await notificationAPI.list();
        const items = res.data?.data || [];
        try { await Notifications.setBadgeCountAsync(items.filter((n) => !n.isRead).length); } catch {}
        let seen = [];
        try { seen = JSON.parse((await getItem(SEEN_KEY)) || '[]'); } catch { seen = []; }
        const seenIds = new Set(seen);
        // Remove deleted notification ids from seen set so they never reappear as fresh.
        const currentIds = new Set(items.map((n) => String(n._id)));
        const prunedSeen = [...seenIds].filter((id) => currentIds.has(String(id)));
        if (prunedSeen.length !== seenIds.size) {
          await setItem(SEEN_KEY, JSON.stringify(prunedSeen));
        }

        // Create the Android channel BEFORE checking permissions (required on Android 13+).
        await ensureDefaultChannel();
        const { status } = await Notifications.getPermissionsAsync();
        const wasGranted = (await getItem(PERMISSION_KEY)) === '1';
        if (status === 'granted' && !wasGranted) {
          // Permission just turned on: let currently unread inbox items show once.
          await setItem(SEEN_KEY, '[]');
          seenIds.clear();
          await setItem(PERMISSION_KEY, '1');
        }

        const fresh = items.filter((n) => !seenIds.has(n._id) && !n.isRead);
        if (fresh.length) {
          for (const n of fresh) {
            if (String(n.type) === 'INCOMING_CALL' && n.data?.callSessionId) {
              navigate('IncomingCall', { callSessionId: String(n.data.callSessionId), orderId: n.data?.orderId ? String(n.data.orderId) : undefined });
            }
          }

          if (status === 'granted') {
            for (const n of fresh) {
              await Notifications.scheduleNotificationAsync({
                content: {
                  title: n.title,
                  body: n.body,
                  sound: 'default',
                  ...(Platform.OS === 'android' ? { priority: Notifications.AndroidNotificationPriority.HIGH } : {}),
                  data: { notificationId: String(n._id || ''), type: String(n.type || ''), ...(n.data || {}) },
                },
                // On Android, channelId belongs on the trigger — otherwise the
                // notification lands in the low-priority "Miscellaneous" channel.
                trigger: Platform.OS === 'android' ? { channelId: 'default' } : null,
              });
            }
          }
          await setItem(SEEN_KEY, JSON.stringify([...seenIds, ...fresh.map((n) => n._id)]));
        }
      } catch {
        // Notification polling must never break the app.
      }
    };

    check();
    const interval = setInterval(() => { if (active) check(); }, POLL_MS);
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (active && state === 'active') check();
    });
    return () => {
      active = false;
      clearInterval(interval);
      appStateSub?.remove?.();
      responseSub?.remove?.();
    };
  }, [token]);

  // Real-time incoming call signal from the backend (instant ring while app is open).
  useEffect(() => {
    if (Platform.OS === 'web' || !token) return undefined;
    let socket = null;
    let active = true;
    (async () => {
      try {
        const authToken = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
        if (!active || !authToken) return;
        socket = io(SOCKET_URL, { auth: { token: authToken }, transports: ['websocket'] });
        socket.on('call:incoming', ({ callSessionId, orderId }) => {
          if (!callSessionId) return;
          if (navigationRef.getCurrentRoute?.()?.name === 'IncomingCall') return;
          navigate('IncomingCall', {
            callSessionId: String(callSessionId),
            orderId: orderId ? String(orderId) : undefined,
          });
        });
      } catch (err) {
        console.warn('[CallBridge] connect failed:', err?.message || err);
      }
    })();
    return () => {
      active = false;
      try { socket?.disconnect(); } catch {}
    };
  }, [token]);

  return null;
}
