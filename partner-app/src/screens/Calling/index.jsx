import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Vibration, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { io } from 'socket.io-client';
import { getItem } from '../../utils/storage';
import { SOCKET_URL, STORAGE_KEYS } from '../../constants';
import { callAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { Ionicons } from '@expo/vector-icons';

export default function CallingScreen({ navigation, route }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { callSessionId, customerName } = route.params || {};
  const [status, setStatus] = useState('ringing'); // ringing | connected | ended | rejected
  const [duration, setDuration] = useState(0);
  const timerRef = useRef(null);
  const socketRef = useRef(null);
  const endedRef = useRef(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let mounted = true;
    const start = async () => {
      try {
        const token = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
        const socket = io(SOCKET_URL, { auth: { token }, transports: ['websocket'] });
        socketRef.current = socket;

        socket.on('call:accepted', () => {
          if (!mounted) return;
          setStatus('connected');
          if (!timerRef.current) timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
        });

        socket.on('call:rejected', () => {
          if (!mounted) return;
          setStatus('rejected');
          cleanupAndBack();
        });

        socket.on('call:ended', () => {
          if (!mounted) return;
          setStatus('ended');
          cleanupAndBack();
        });
      } catch (err) {
        console.error('Call error', err);
        if (mounted) setStatus('ended');
      }
    };

    start();
    return () => {
      mounted = false;
      clearInterval(timerRef.current);
      socketRef.current?.disconnect();
    };
  }, [callSessionId]);

  const cleanupAndBack = () => {
    if (endedRef.current) return;
    endedRef.current = true;
    clearInterval(timerRef.current);
    if (Platform.OS !== 'web') Vibration.vibrate(200);
    socketRef.current?.disconnect();
    setTimeout(() => {
      if (navigation.canGoBack()) navigation.goBack();
    }, 1200);
  };

  const endCall = async () => {
    if (endedRef.current) return;
    setStatus('ended');
    try { socketRef.current?.emit('call:end', { callSessionId }); } catch {}
    try { if (callSessionId) await callAPI.end(callSessionId); } catch {}
    cleanupAndBack();
  };

  const formatDuration = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.content}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={52} color={colors.textMid} />
        </View>
        <Text style={styles.name}>{customerName || 'Customer'}</Text>
        <Text style={styles.statusLabel}>
          {status === 'ringing' && 'Ringing…'}
          {status === 'connected' && formatDuration(duration)}
          {status === 'rejected' && 'Call declined'}
          {status === 'ended' && 'Call Ended'}
        </Text>

        <View style={styles.maskedNote}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.success} />
          <Text style={styles.maskedText}>Customer number is hidden</Text>
        </View>
      </View>

      {(status === 'ringing' || status === 'connected') && (
        <View style={styles.controls}>
          <TouchableOpacity style={styles.endBtn} onPress={endCall} activeOpacity={0.85}>
            <Ionicons name="call" size={30} color={colors.white} style={{ transform: [{ rotate: '135deg' }] }} />
          </TouchableOpacity>
          <Text style={styles.endLabel}>End Call</Text>
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, alignItems: 'center' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: colors.surfaceLight, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  name: { fontSize: SIZES.xxl, fontWeight: '800', color: colors.text, marginBottom: 8 },
  statusLabel: { fontSize: SIZES.lg, color: colors.textMid, marginBottom: 24 },
  maskedNote: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.successSoft, paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.full },
  maskedText: { fontSize: SIZES.sm, color: colors.success },
  controls: { alignItems: 'center', paddingBottom: 20 },
  endBtn: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center', marginBottom: 10, ...SHADOWS.lg },
  endLabel: { fontSize: SIZES.sm, color: colors.textMid },
});
