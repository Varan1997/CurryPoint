import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Vibration, Platform, Alert, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../utils/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { io } from 'socket.io-client';
import { getItem } from '../../utils/storage';
import { callAPI } from '../../services/api';
import { SIZES, RADIUS } from '../../constants/theme';
import { STORAGE_KEYS, API_BASE_URL } from '../../constants';

const nativeDriver = Platform.OS !== 'web';
const SOCKET_URL = API_BASE_URL.replace('/api/v1', '');
const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

// react-native-webrtc is a native module. It is unavailable in Expo Go and works
// only in a native build (EAS APK / custom dev build). Load it lazily so the app
// never crashes on startup when running in Expo Go.
let webrtcModule = null;
const getWebRTC = () => {
  if (webrtcModule) return webrtcModule;
  try {
    webrtcModule = require('react-native-webrtc');
    return webrtcModule;
  } catch (err) {
    throw new Error('In-app voice calls need the installed APK (Expo Go does not support WebRTC native module).');
  }
};

export default function IncomingCallScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { callSessionId } = route.params || {};
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState('ringing'); // ringing | connecting | connected | ended
  const socketRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const endedRef = useRef(false);
  const acceptedRef = useRef(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const cleanupMedia = () => {
    try { localStreamRef.current?.getTracks?.().forEach((t) => t.stop()); } catch {}
    localStreamRef.current = null;
    try { pcRef.current?.close?.(); } catch {}
    pcRef.current = null;
  };

  const safeGoBack = (delay = 800) => {
    if (endedRef.current) return;
    endedRef.current = true;
    cleanupMedia();
    try { socketRef.current?.disconnect(); } catch {}
    Vibration.cancel();
    setTimeout(() => {
      if (navigation.canGoBack()) navigation.goBack();
    }, delay);
  };

  const getLocalAudioStream = async () => {
    if (localStreamRef.current) return localStreamRef.current;
    const { mediaDevices } = getWebRTC();
    const stream = await mediaDevices.getUserMedia({ audio: true, video: false });
    localStreamRef.current = stream;
    return stream;
  };

  const createPeerConnection = () => {
    if (pcRef.current) return pcRef.current;
    const { RTCPeerConnection } = getWebRTC();
    const pc = new RTCPeerConnection(ICE_SERVERS);
    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current && callSessionId) {
        socketRef.current.emit('call:ice-candidate', { callSessionId, candidate: event.candidate });
      }
    };
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === 'connected') setStatus('connected');
      if (st === 'failed' || st === 'closed') {
        setStatus('ended');
        safeGoBack(1000);
      }
    };
    pcRef.current = pc;
    return pc;
  };

  const flushPendingCandidates = async (pc) => {
    const { RTCIceCandidate } = getWebRTC();
    const queued = pendingCandidatesRef.current.splice(0);
    for (const candidate of queued) {
      try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
    }
  };

  const handleOffer = async (offer) => {
    try {
      if (!offer) return;
      setStatus('connecting');
      const stream = await getLocalAudioStream();
      const pc = createPeerConnection();
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      const { RTCSessionDescription } = getWebRTC();
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      await flushPendingCandidates(pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socketRef.current?.emit('call:answer', { callSessionId, answer: pc.localDescription || answer });
      setStatus('connected');
    } catch (err) {
      console.error('handleOffer error', err);
      await handleHangup(false);
    }
  };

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

      socket.on('call:offer', async ({ offer }) => {
        await handleOffer(offer);
      });

      socket.on('call:ice-candidate', async ({ candidate }) => {
        if (!candidate) return;
        if (!pcRef.current) {
          pendingCandidatesRef.current.push(candidate);
          return;
        }
        try {
          const { RTCIceCandidate } = getWebRTC();
          await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {}
      });

      socket.on('call:ended', () => {
        if (endedRef.current) return;
        setStatus('ended');
        safeGoBack(1000);
      });
    };
    connectSocket();

    return () => {
      Vibration.cancel();
      pulse.stop();
      cleanupMedia();
      try { socketRef.current?.disconnect(); } catch {}
    };
  }, [callSessionId]);

  const handleAccept = async () => {
    try {
      Vibration.cancel();
      acceptedRef.current = true;
      setStatus('connecting');
      // prepare mic permission early; actual offer arrives after partner gets call:accepted
      await getLocalAudioStream();
      socketRef.current?.emit('call:accept', { callSessionId });
    } catch (err) {
      console.error('accept error', err);
      Alert.alert('Microphone needed', err?.message || 'Please allow microphone access to take the call.');
      setStatus('ringing');
    }
  };

  const handleDecline = async () => {
    Vibration.cancel();
    try { socketRef.current?.emit('call:reject', { callSessionId }); } catch {}
    try { if (callSessionId) await callAPI.end(callSessionId); } catch {}
    safeGoBack(0);
  };

  const handleHangup = async (notifyRemote = true) => {
    Vibration.cancel();
    if (notifyRemote) {
      try { socketRef.current?.emit('call:end', { callSessionId }); } catch {}
      try { if (callSessionId) await callAPI.end(callSessionId); } catch {}
    }
    setStatus('ended');
    safeGoBack(800);
  };

  return (
    <LinearGradient colors={['#1F2937', '#DC2626']} style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 28 }]}>
      <View style={styles.brandPill}>
        <Ionicons name="restaurant" size={14} color="#FECACA" />
        <Text style={styles.brandText}>Curry4U • In-app call</Text>
      </View>

      <View style={styles.avatarSection}>
        <Animated.View style={[styles.avatarOuter, { transform: [{ scale: pulseAnim }] }]}>
          <View style={styles.avatarInner}>
            <Ionicons name="bicycle" size={48} color={colors.white} />
          </View>
        </Animated.View>
        <Text style={styles.callerLabel}>Delivery Partner</Text>
        <Text style={styles.statusLabel}>
          {status === 'ringing' ? 'Calling you…' : status === 'connecting' ? 'Connecting your call…' : status === 'connected' ? 'Connected' : 'Call Ended'}
        </Text>
        <View style={styles.privacyCard}>
          <Ionicons name="shield-checkmark-outline" size={18} color="#FCA5A5" />
          <Text style={styles.orderLabel}>Your phone number stays private. Talk directly through the app.</Text>
        </View>
      </View>

      <View style={styles.controls}>
        {status === 'ringing' ? (
          <View style={styles.row}>
            <TouchableOpacity style={[styles.callBtn, styles.declineBtn]} onPress={handleDecline} activeOpacity={0.9}>
              <Ionicons name="call-end" size={22} color={colors.white} />
              <Text style={styles.callBtnText}>Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.callBtn, styles.acceptBtn]} onPress={handleAccept} activeOpacity={0.9}>
              <Ionicons name="call" size={22} color={colors.white} />
              <Text style={styles.callBtnText}>Accept</Text>
            </TouchableOpacity>
          </View>
        ) : (status === 'connecting' || status === 'connected') ? (
          <TouchableOpacity style={[styles.callBtn, styles.hangupBtn]} onPress={() => handleHangup(true)} activeOpacity={0.9}>
            <Ionicons name="call-end" size={22} color={colors.white} />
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
  brandPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.full, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  brandText: { color: colors.white, fontSize: SIZES.xs, fontWeight: '800', letterSpacing: 0.4 },
  avatarSection: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  avatarOuter: { width: 152, height: 152, borderRadius: 76, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  avatarInner: { width: 108, height: 108, borderRadius: 54, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'rgba(255,255,255,0.28)' },
  callerLabel: { fontSize: SIZES.xxl, fontWeight: '900', color: colors.white, letterSpacing: -0.4 },
  statusLabel: { fontSize: SIZES.base, color: 'rgba(255,255,255,0.84)', marginTop: -8, fontWeight: '600' },
  privacyCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: 'rgba(17,24,39,0.26)', borderRadius: 20, padding: 16, marginTop: 12, maxWidth: 330 },
  orderLabel: { flex: 1, fontSize: SIZES.sm, color: 'rgba(255,255,255,0.8)', lineHeight: 20, fontWeight: '500' },
  controls: { width: '100%', paddingHorizontal: 28 },
  row: { flexDirection: 'row', gap: 14, justifyContent: 'center' },
  callBtn: { flex: 1, paddingVertical: 18, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10 },
  declineBtn: { backgroundColor: '#111827' },
  acceptBtn: { backgroundColor: colors.primary },
  hangupBtn: { backgroundColor: '#111827' },
  callBtnText: { color: colors.white, fontWeight: '900', fontSize: SIZES.base },
  endedText: { color: 'rgba(255,255,255,0.7)', textAlign: 'center', fontSize: SIZES.base },
});

