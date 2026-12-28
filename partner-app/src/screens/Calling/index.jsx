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

export default function CallingScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { callSessionId, customerName } = route.params || {};
  const [status, setStatus] = useState('ringing'); // ringing | connecting | connected | ended | rejected
  const [duration, setDuration] = useState(0);
  const timerRef = useRef(null);
  const socketRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const endedRef = useRef(false);
  const acceptedRef = useRef(false);
  const insets = useSafeAreaInsets();

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTimer = () => {
    if (timerRef.current) return;
    timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
  };

  const cleanupMedia = () => {
    try { localStreamRef.current?.getTracks?.().forEach((t) => t.stop()); } catch {}
    localStreamRef.current = null;
    try { pcRef.current?.close?.(); } catch {}
    pcRef.current = null;
  };

  const cleanupAndBack = (delay = 1200) => {
    if (endedRef.current) return;
    endedRef.current = true;
    stopTimer();
    cleanupMedia();
    if (Platform.OS !== 'web') Vibration.vibrate(200);
    try { socketRef.current?.disconnect(); } catch {}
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
        socketRef.current.emit('call:ice-candidate', {
          callSessionId,
          candidate: event.candidate,
        });
      }
    };

    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === 'connected') {
        setStatus('connected');
        startTimer();
      }
      if (st === 'failed' || st === 'disconnected' || st === 'closed') {
        // don't force-end immediately on transient disconnected; but failed/closed should end
        if (st === 'failed' || st === 'closed') {
          setStatus('ended');
          cleanupAndBack();
        }
      }
    };

    pcRef.current = pc;
    return pc;
  };

  const startWebRTCOffer = async () => {
    if (acceptedRef.current) return;
    acceptedRef.current = true;
    try {
      setStatus('connecting');
      const stream = await getLocalAudioStream();
      const pc = createPeerConnection();
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: false,
      });
      await pc.setLocalDescription(offer);
      socketRef.current?.emit('call:offer', {
        callSessionId,
        offer: pc.localDescription || offer,
      });
    } catch (err) {
      console.error('WebRTC offer error', err);
      endCall(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    const start = async () => {
      try {
        if (!callSessionId) {
          console.warn('Missing call session');
          navigation.goBack();
          return;
        }
        const token = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
        const socket = io(SOCKET_URL, { auth: { token }, transports: ['websocket'] });
        socketRef.current = socket;

        socket.on('connect_error', (err) => {
          console.log('socket connect_error', err?.message);
        });

        socket.on('call:accepted', async () => {
          if (!mounted) return;
          await startWebRTCOffer();
        });

        socket.on('call:answer', async ({ answer }) => {
          if (!mounted || !pcRef.current || !answer) return;
          try {
            const { RTCSessionDescription, RTCIceCandidate } = getWebRTC();
            await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
            const queued = pendingCandidatesRef.current.splice(0);
            for (const candidate of queued) {
              try { await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
            }
            setStatus('connected');
            startTimer();
          } catch (err) {
            console.error('setRemoteDescription(answer) failed', err);
          }
        });

        socket.on('call:ice-candidate', async ({ candidate }) => {
          if (!mounted || !candidate) return;
          if (!pcRef.current) {
            pendingCandidatesRef.current.push(candidate);
            return;
          }
          try {
            const { RTCIceCandidate } = getWebRTC();
            await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (err) {
            // ignore late candidates
          }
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
      stopTimer();
      cleanupMedia();
      try { socketRef.current?.disconnect(); } catch {}
    };
  }, [callSessionId]);

  const endCall = async (notifyRemote = true) => {
    if (endedRef.current) return;
    setStatus('ended');
    if (notifyRemote) {
      try { socketRef.current?.emit('call:end', { callSessionId }); } catch {}
      try { if (callSessionId) await callAPI.end(callSessionId); } catch {}
    }
    cleanupAndBack();
  };

  const formatDuration = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const statusText =
    status === 'ringing' ? 'Ringing…' :
    status === 'connecting' ? 'Connecting…' :
    status === 'connected' ? formatDuration(duration) :
    status === 'rejected' ? 'Call declined' :
    'Call Ended';

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.content}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={52} color={colors.textMid} />
        </View>
        <Text style={styles.name}>{customerName || 'Customer'}</Text>
        <Text style={styles.statusLabel}>{statusText}</Text>

        <View style={styles.maskedNote}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.success} />
          <Text style={styles.maskedText}>Customer number is hidden</Text>
        </View>
      </View>

      {(status === 'ringing' || status === 'connecting' || status === 'connected') && (
        <View style={styles.controls}>
          <TouchableOpacity style={styles.endBtn} onPress={() => endCall(true)} activeOpacity={0.85}>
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
