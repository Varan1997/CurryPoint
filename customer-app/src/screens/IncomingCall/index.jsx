import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Vibration, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { io } from 'socket.io-client';
import { getItem } from '../../utils/storage';
import { callAPI } from '../../services/api';
import { SIZES, RADIUS } from '../../constants/theme';
import { STORAGE_KEYS, API_BASE_URL } from '../../constants';

const nativeDriver = Platform.OS !== 'web';
const SOCKET_URL = API_BASE_URL.replace('/api/v1', '');

export default function IncomingCallScreen({ navigation, route }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { callSessionId } = route.params || {};
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState('ringing'); // ringing | connected | ended
  const socketRef = useRef(null);
  const endedRef = useRef(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (Platform.OS !== 'web') Vibration.vibrate([0, 500, 500, 500], true);
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.2, duration: 800, useNativeDriver: nativeDriver }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: nativeDriver }),
      ])
    );
    pulse.start();

    const connectSocket = async () => {
      const token = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
      const socket = io(SOCKET_URL, { auth: { token }, transports: ['websocket'] });
      socketRef.current = socket;
      socket.on('call:ended', () => {
        if (endedRef.current) return;
        endedRef.current = true;
        Vibration.cancel();
        setStatus('ended');
        setTimeout(() => navigation.goBack(), 1000);
      });
    };
    connectSocket();

    return () => {
      Vibration.cancel();
      pulse.stop();
      socketRef.current?.disconnect();
    };
  }, [callSessionId]);

  const goBackSafe = () => {
    if (navigation.canGoBack()) navigation.goBack();
  };

  const handleAccept = () => {
    Vibration.cancel();
    socketRef.current?.emit('call:accept', { callSessionId });
    setStatus('connected');
  };

  const handleDecline = async () => {
    Vibration.cancel();
    try { socketRef.current?.emit('call:reject', { callSessionId }); } catch {}
    try { if (callSessionId) await callAPI.end(callSessionId); } catch {}
    goBackSafe();
  };

  const handleHangup = async () => {
    Vibration.cancel();
    try { socketRef.current?.emit('call:end', { callSessionId }); } catch {}
    try { if (callSessionId) await callAPI.end(callSessionId); } catch {}
    setStatus('ended');
    setTimeout(goBackSafe, 800);
  };

  return (
    <LinearGradient colors={[colors.secondary, colors.accent]} style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.avatarSection}>
        <Animated.View style={[styles.avatarOuter, { transform: [{ scale: pulseAnim }] }]}>
          <View style={styles.avatarInner}>
            <Text style={styles.avatarEmoji}>🛵</Text>
          </View>
        </Animated.View>
        <Text style={styles.callerLabel}>Delivery Partner</Text>
        <Text style={styles.statusLabel}>
          {status === 'ringing' ? 'Incoming Call…' : status === 'connected' ? 'Connected' : 'Call Ended'}
        </Text>
        <Text style={styles.orderLabel}>Calling about your active order</Text>
      </View>

      <View style={styles.controls}>
        {status === 'ringing' ? (
          <View style={styles.row}>
            <TouchableOpacity style={[styles.callBtn, styles.declineBtn]} onPress={handleDecline}>
              <Text style={styles.callBtnText}>Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.callBtn, styles.acceptBtn]} onPress={handleAccept}>
              <Text style={styles.callBtnText}>Accept</Text>
            </TouchableOpacity>
          </View>
        ) : status === 'connected' ? (
          <TouchableOpacity style={[styles.callBtn, styles.hangupBtn]} onPress={handleHangup}>
            <Text style={styles.callBtnText}>End Call</Text>
          </TouchableOpacity>
        ) : (
          <Text style={styles.endedText}>Call ended</Text>
        )}
      </View>
    </LinearGradient>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'space-between' },
  avatarSection: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  avatarOuter: { width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(220,38,38,0.18)', alignItems: 'center', justifyContent: 'center' },
  avatarInner: { width: 100, height: 100, borderRadius: 50, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarEmoji: { fontSize: 48 },
  callerLabel: { fontSize: SIZES.xxl, fontWeight: '800', color: colors.white },
  statusLabel: { fontSize: SIZES.base, color: 'rgba(255,255,255,0.8)' },
  orderLabel: { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.6)', textAlign: 'center', paddingHorizontal: 32 },
  controls: { width: '100%', paddingHorizontal: 48, paddingBottom: 24 },
  row: { flexDirection: 'row', gap: 24, justifyContent: 'center' },
  callBtn: { flex: 1, paddingVertical: 18, borderRadius: RADIUS.full, alignItems: 'center' },
  declineBtn: { backgroundColor: colors.error },
  acceptBtn: { backgroundColor: colors.success },
  hangupBtn: { backgroundColor: colors.error },
  callBtnText: { color: colors.white, fontWeight: '700', fontSize: SIZES.base },
  endedText: { color: 'rgba(255,255,255,0.7)', textAlign: 'center', fontSize: SIZES.base },
});
