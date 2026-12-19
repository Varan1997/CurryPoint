import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useSelector } from 'react-redux';
import * as Notifications from 'expo-notifications';
import { notificationAPI } from '../../services/api';
import { getItem, setItem } from '../../utils/storage';

const SEEN_KEY = 'seenNotificationIds';
const POLL_MS = 20000;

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

    const check = async () => {
      try {
        const res = await notificationAPI.list();
        const items = res.data?.data || [];
        let seen = [];
        try { seen = JSON.parse((await getItem(SEEN_KEY)) || '[]'); } catch { seen = []; }
        const seenIds = new Set(seen);

        if (!initialized.current) {
          // Seed silently so old notifications do not pop up on app start.
          await setItem(SEEN_KEY, JSON.stringify(items.map((n) => n._id)));
          initialized.current = true;
          return;
        }

        const fresh = items.filter((n) => !seenIds.has(n._id) && !n.isRead);
        if (fresh.length) {
          const { status } = await Notifications.getPermissionsAsync();
          if (status === 'granted') {
            for (const n of fresh) {
              await Notifications.scheduleNotificationAsync({
                content: {
                  title: n.title,
                  body: n.body,
                  sound: true,
                  data: { notificationId: String(n._id || ''), type: String(n.type || '') },
                },
                trigger: null,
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
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [token]);

  return null;
}

