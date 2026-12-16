import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Vibration, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { io } from 'socket.io-client';
import { getItem } from '../../utils/storage';
import { SOCKET_URL, STORAGE_KEYS } from '../../constants';
import { callAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';

export default function CallingScreen({ navigation, route }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { orderId, customerName } = route.params || {};
  const [status, setStatus]     = useState('connecting'); // connecting | ringing | connected | ended
  const [duration, setDuration] = useState(0);
  const [callId, setCallId]     = useState(null);
  const timerRef  = useRef(null);
  const socketRef = useRef(null);
  const insets    = useSafeAreaInsets();

  useEffect(() => {
    let mounted = true;
    const start = async () => {
      try {
        // Init socket
        const token = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
        const socket = io(SOCKET_URL, { auth: { token }, transports: ['websocket'] });
        socketRef.current = socket;

        // Initiate call via API
        const r = await callAPI.initiate(orderId);
        const call = r.data.data;
        if (!mounted) return;
        setCallId(call._id);
        setStatus('ringing');

        socket.on('call_accepted', () => {
          if (!mounted) return;
          setStatus('connected');
          timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
        });

        socket.on('call_ended', () => { endCall(); });
        socket.on('call_rejected', () => { endCall(); });

      } catch (err) {
        console.error('Call error', err);
        setStatus('ended');
      }
    };

    start();
    return () => {
      mounted = false;
      clearInterval(timerRef.current);
      socketRef.current?.disconnect();
    };
  }, []);

  const endCall = async () => {
    clearInterval(timerRef.current);
    setStatus('ended');
    if (Platform.OS !== 'web') Vibration.vibrate(200);
    if (callId) { try { await callAPI.end(callId); } catch {} }
    socketRef.current?.disconnect();
    setTimeout(() => navigation.goBack(), 1500);
  };

  const formatDuration = (s) => `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`;

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.content}>
        {/* Avatar */}
        <View style={styles.avatar}>
          <Ionicons name="person" size={52} color={colors.textMid} />
        </View>
        <Text style={styles.name}>{customerName || 'Customer'}</Text>
        <Text style={styles.statusLabel}>
          {status === 'connecting' && 'Connecting…'}
          {status === 'ringing'     && 'Ringing…'}
          {status === 'connected'   && formatDuration(duration)}
          {status === 'ended'       && 'Call Ended'}
        </Text>

        {/* Masked notice */}
        <View style={styles.maskedNote}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.success} />
          <Text style={styles.maskedText}>Your number is hidden from the customer</Text>
        </View>
      </View>

      {/* Controls */}
      {status !== 'ended' && (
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

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background, alignItems: 'center' },
  content:     { flex: 1, alignItems: 'center', justifyContent: 'center' },
  avatar:      { width: 100, height: 100, borderRadius: 50, backgroundColor: colors.surfaceLight, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  name:        { fontSize: SIZES.xxl, fontWeight: '800', color: colors.text, marginBottom: 8 },
  statusLabel: { fontSize: SIZES.lg, color: colors.textMid, marginBottom: 24 },
  maskedNote:  { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.successSoft, paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.full },
  maskedText:  { fontSize: SIZES.sm, color: colors.success },
  controls:    { alignItems: 'center', paddingBottom: 20 },
  endBtn:      { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center', marginBottom: 10, ...SHADOWS.lg },
  endLabel:    { fontSize: SIZES.sm, color: colors.textMid },
});


