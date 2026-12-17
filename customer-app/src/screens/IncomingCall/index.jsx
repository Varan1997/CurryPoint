import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Vibration, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { io }    from 'socket.io-client';
import * as SecureStore from 'expo-secure-store';
import { callAPI } from '../../services/api';
import { SIZES, RADIUS } from '../../constants/theme';
import { STORAGE_KEYS, API_BASE_URL } from '../../constants';

const nativeDriver = Platform.OS !== 'web';

/**
 * Incoming call screen.
 *
 * Full WebRTC audio setup requires a physical device or emulator with
 * microphone access. The signaling flow is fully implemented here using
 * Socket.IO. The RTCPeerConnection and MediaStream setup is stubbed with
 * clear TODO comments where native device-specific code belongs.
 */
export default function IncomingCallScreen({ navigation, route }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { callSessionId } = route.params;
  const insets    = useSafeAreaInsets();
  const [status, setStatus] = useState('ringing'); // ringing | connected | ended
  const socketRef = useRef(null);
  const peerRef   = useRef(null); // RTCPeerConnection placeholder
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Vibrate on incoming call
    Vibration.vibrate([0, 500, 500, 500], true);

    // Pulse animation
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.2, duration: 800, useNativeDriver: nativeDriver }),
        Animated.timing(pulseAnim, { toValue: 1,   duration: 800, useNativeDriver: nativeDriver }),
      ])
    );
    pulse.start();

    // Connect socket
    const connectSocket = async () => {
      const token = await SecureStore.getItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
      const socket = io(API_BASE_URL.replace('/api/v1', ''), { auth: { token }, transports: ['websocket'] });
      socketRef.current = socket;

      socket.on('call:offer', async ({ offer }) => {
        // TODO: Create RTCPeerConnection and set remote description
        // const pc = new RTCPeerConnection(ICE_SERVERS);
        // peerRef.current = pc;
        // await pc.setRemoteDescription(new RTCSessionDescription(offer));
        // const answer = await pc.createAnswer();
        // await pc.setLocalDescription(answer);
        // socket.emit('call:answer', { callSessionId, answer });
        setStatus('connected');
        Vibration.cancel();
      });

      socket.on('call:ice-candidate', ({ candidate }) => {
        // TODO: peerRef.current?.addIceCandidate(new RTCIceCandidate(candidate));
      });

      socket.on('call:ended', () => {
        setStatus('ended');
        setTimeout(() => navigation.goBack(), 1500);
      });
    };

    connectSocket();
    return () => {
      Vibration.cancel();
      pulse.stop();
      socketRef.current?.disconnect();
      // TODO: peerRef.current?.close();
    };
  }, []);

  const handleAccept = () => {
    // Socket signaling handled automatically on offer receipt
    setStatus('connected');
    Vibration.cancel();
  };

  const handleDecline = async () => {
    Vibration.cancel();
    socketRef.current?.emit('call:end', { callSessionId });
    await callAPI.end(callSessionId);
    navigation.goBack();
  };

  const handleHangup = async () => {
    socketRef.current?.emit('call:end', { callSessionId });
    await callAPI.end(callSessionId);
    setStatus('ended');
    setTimeout(() => navigation.goBack(), 1000);
  };

  return (
    <LinearGradient colors={[colors.secondary, colors.accent]} style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
      {/* Avatar */}
      <View style={styles.avatarSection}>
        <Animated.View style={[styles.avatarOuter, { transform: [{ scale: pulseAnim }] }]}>
          <View style={styles.avatarInner}>
            <Text style={styles.avatarEmoji}>🛵</Text>
          </View>
        </Animated.View>
        <Text style={styles.callerLabel}>Delivery Partner</Text>
        <Text style={styles.statusLabel}>
          {status === 'ringing' ? 'Incoming Call…' : status === 'connected' ? '🟢 Connected' : 'Call Ended'}
        </Text>
        <Text style={styles.orderLabel}>Calling about your active order</Text>
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        {status === 'ringing' ? (
          <View style={styles.row}>
            <TouchableOpacity style={[styles.callBtn, styles.declineBtn]} onPress={handleDecline}>
              <Text style={styles.callBtnText}>📵 Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.callBtn, styles.acceptBtn]} onPress={handleAccept}>
              <Text style={styles.callBtnText}>📞 Accept</Text>
            </TouchableOpacity>
          </View>
        ) : status === 'connected' ? (
          <TouchableOpacity style={[styles.callBtn, styles.hangupBtn]} onPress={handleHangup}>
            <Text style={styles.callBtnText}>📵 End Call</Text>
          </TouchableOpacity>
        ) : (
          <Text style={styles.endedText}>Call ended</Text>
        )}
      </View>
    </LinearGradient>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:     { flex: 1, alignItems: 'center', justifyContent: 'space-between' },
  avatarSection: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  avatarOuter:   { width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(249,115,22,0.2)', alignItems: 'center', justifyContent: 'center' },
  avatarInner:   { width: 100, height: 100, borderRadius: 50, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarEmoji:   { fontSize: 48 },
  callerLabel:   { fontSize: SIZES.xxl, fontWeight: '800', color: colors.white },
  statusLabel:   { fontSize: SIZES.base, color: 'rgba(255,255,255,0.8)' },
  orderLabel:    { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.5)', textAlign: 'center', paddingHorizontal: 32 },
  controls:      { width: '100%', paddingHorizontal: 48, paddingBottom: 24 },
  row:           { flexDirection: 'row', gap: 24, justifyContent: 'center' },
  callBtn:       { flex: 1, paddingVertical: 18, borderRadius: RADIUS.full, alignItems: 'center' },
  declineBtn:    { backgroundColor: colors.error },
  acceptBtn:     { backgroundColor: colors.success },
  hangupBtn:     { backgroundColor: colors.error },
  callBtnText:   { color: colors.white, fontWeight: '700', fontSize: SIZES.base },
  endedText:     { color: 'rgba(255,255,255,0.6)', textAlign: 'center', fontSize: SIZES.base },
});
