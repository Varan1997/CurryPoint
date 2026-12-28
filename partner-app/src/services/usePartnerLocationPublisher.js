import { useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import { getSocket } from './socket';

/**
 * Publishes partner GPS to the server while a group is active.
 * Server broadcasts to customers tracking orders in that group.
 */
export function usePartnerLocationPublisher(groupId, enabled = true) {
  const lastSentRef = useRef(0);

  useEffect(() => {
    let watchSub = null;
    let cancelled = false;

    const start = async () => {
      if (!groupId || !enabled) return;
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted' || cancelled) return;

      watchSub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: 5000, distanceInterval: 15 },
        async (loc) => {
          try {
            const now = Date.now();
            if (now - lastSentRef.current < 4000) return; // throttle
            lastSentRef.current = now;
            const socket = await getSocket();
            if (!socket) return;
            socket.emit('partner:location', {
              groupId,
              lat: loc.coords.latitude,
              lng: loc.coords.longitude,
            });
          } catch {}
        }
      );
    };

    start();
    return () => {
      cancelled = true;
      try { watchSub?.remove?.(); } catch {}
    };
  }, [groupId, enabled]);
}
