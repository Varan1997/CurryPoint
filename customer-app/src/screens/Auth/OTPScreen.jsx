import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, Animated, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { verifyOTPAndRegister, sendOTP, clearError } from '../../store/slices/authSlice';
import * as Location from 'expo-location';
import { COLORS, SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import Button from '../../components/common/Button';

const OTP_LENGTH = 6;
const nativeDriver = Platform.OS !== 'web';

export default function OTPScreen({ navigation, route }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { mobile, otpAlreadySent } = route.params;
  const dispatch = useDispatch();
  const { loading, error } = useSelector((s) => s.auth);
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [timer, setTimer] = useState(60);
  const [locationLoading, setLocationLoading] = useState(false);
  const insets = useSafeAreaInsets();
  const inputRef = useRef(null);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!otpAlreadySent) {
      dispatch(sendOTP(mobile));
    }
  }, [mobile, dispatch, otpAlreadySent]);

  useEffect(() => {
    const interval = setInterval(() => setTimer((t) => (t > 0 ? t - 1 : 0)), 1000);
    return () => clearInterval(interval);
  }, []);

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: nativeDriver }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: nativeDriver }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: nativeDriver }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: nativeDriver }),
    ]).start();
  };

  const handleVerify = async () => {
    if (otp.length < OTP_LENGTH) { shake(); return; }
    dispatch(clearError());

    setLocationLoading(true);
    let latitude, longitude;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationLoading(false);
        alert('Location permission is required. Please allow location access to continue.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      latitude  = loc.coords.latitude;
      longitude = loc.coords.longitude;
    } catch (e) {
      setLocationLoading(false);
      alert('Could not get your current location. Please turn on GPS and try again.');
      return;
    }
    setLocationLoading(false);

    if (latitude == null || longitude == null) {
      alert('Current location is required to continue.');
      return;
    }

    const payload = { mobile, otp, name: name || undefined, latitude, longitude };
    const result = await dispatch(verifyOTPAndRegister(payload));
    if (result.meta.requestStatus === 'fulfilled') {
      const data = result.payload || {};
      if (data.accessToken && data.customer?.isEligible) {
        navigation.replace('MainTabs');
      } else {
        navigation.replace('LocationVerification', {
          reason: data.message || 'Service not available in this area',
          coords: { latitude, longitude },
          mobile,
        });
      }
    } else {
      shake();
    }
  };

  const resend = async () => {
    if (timer > 0) return;
    setTimer(60);
    setOtp('');
    await dispatch(sendOTP(mobile));
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
        <LinearGradient colors={['#1D2438', '#141826']} style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={colors.white} />
          </TouchableOpacity>
          <Text style={styles.eyebrow}>Verification</Text>
          <Text style={styles.title}>Enter OTP</Text>
          <Text style={styles.subtitle}>We sent a 6-digit code to <Text style={styles.mobile}>+91 {mobile}</Text></Text>
        </LinearGradient>

        <View style={styles.body}>
          <View style={styles.card}>
            <View style={styles.fieldWrap}>
              <Text style={styles.label}>Your name <Text style={styles.optional}>(for new users)</Text></Text>
              <TextInput
                style={styles.nameInput}
                placeholder="Enter your full name"
                value={name}
                onChangeText={setName}
                placeholderTextColor={colors.textLight}
              />
            </View>

            <Text style={styles.label}>One-time password</Text>
            <Animated.View style={{ transform: [{ translateX: shakeAnim }] }}>
              <TouchableOpacity onPress={() => inputRef.current?.focus()} activeOpacity={1}>
                <View style={styles.otpRow}>
                  {Array.from({ length: OTP_LENGTH }).map((_, i) => (
                    <View key={i} style={[styles.otpBox, otp.length === i && styles.otpBoxActive, otp[i] && styles.otpBoxFilled]}>
                      <Text style={styles.otpDigit}>{otp[i] || ''}</Text>
                    </View>
                  ))}
                </View>
              </TouchableOpacity>
              <TextInput
                ref={inputRef}
                value={otp}
                onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, OTP_LENGTH))}
                keyboardType="number-pad"
                maxLength={OTP_LENGTH}
                style={styles.hiddenInput}
                autoFocus
              />
            </Animated.View>

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={colors.error} />
                <Text style={styles.error}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.resendRow}>
              <Text style={styles.resendHint}>Didn't receive it?</Text>
              <TouchableOpacity onPress={resend} disabled={timer > 0}>
                <Text style={[styles.resendText, timer > 0 && styles.resendDisabled]}>
                  {timer > 0 ? `Resend in ${timer}s` : 'Resend OTP'}
                </Text>
              </TouchableOpacity>
            </View>

            <Button
              title={locationLoading ? 'Getting location...' : 'Verify & continue'}
              onPress={handleVerify}
              loading={loading || locationLoading}
              disabled={otp.length < OTP_LENGTH}
              size="full"
              style={{ marginTop: 8 }}
            />
          </View>

          <View style={styles.noteRow}>
            <Ionicons name="location-outline" size={16} color={colors.textLight} />
            <Text style={styles.note}>We’ll use your location to confirm service availability.</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: colors.background },
  header:       { paddingHorizontal: 24, paddingBottom: 52 },
  backBtn:      { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', marginBottom: 22 },
  eyebrow:      { fontSize: SIZES.xs, fontWeight: '700', color: colors.primary, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 10 },
  title:        { fontSize: 34, fontWeight: '800', color: colors.white, marginBottom: 8, letterSpacing: -0.5 },
  subtitle:     { fontSize: SIZES.base, color: 'rgba(255,255,255,0.72)', lineHeight: 22 },
  mobile:       { color: colors.white, fontWeight: '700' },
  body:         { flex: 1, marginTop: -28, paddingHorizontal: 20, paddingBottom: 32 },
  card:         { backgroundColor: colors.white, borderRadius: 28, padding: 24, borderWidth: 1, borderColor: colors.border, ...SHADOWS.md },
  fieldWrap:    { marginBottom: 22 },
  label:        { fontSize: SIZES.xs, fontWeight: '700', color: colors.textMid, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.8 },
  optional:     { fontWeight: '500', textTransform: 'none', color: colors.textLight, letterSpacing: 0 },
  nameInput:    { borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, fontSize: SIZES.base, color: colors.text, backgroundColor: '#FCFCFD' },
  otpRow:       { flexDirection: 'row', gap: 8, marginBottom: 8 },
  otpBox:       { flex: 1, height: 56, borderWidth: 1.5, borderColor: colors.border, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FCFCFD' },
  otpBoxActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  otpBoxFilled: { borderColor: '#FDBA8C', backgroundColor: colors.primarySoft },
  otpDigit:     { fontSize: SIZES.xl, fontWeight: '800', color: colors.text },
  hiddenInput:  { position: 'absolute', opacity: 0, height: 0, width: 0 },
  errorBox:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, backgroundColor: '#FEF2F2', padding: 12, borderRadius: 12 },
  error:        { flex: 1, fontSize: SIZES.sm, color: colors.error },
  resendRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, marginBottom: 18 },
  resendHint:   { fontSize: SIZES.sm, color: colors.textMid },
  resendText:   { fontSize: SIZES.sm, fontWeight: '700', color: colors.primary },
  resendDisabled:{ color: colors.textLight },
  noteRow:      { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 18, paddingHorizontal: 6 },
  note:         { flex: 1, fontSize: SIZES.sm, color: colors.textLight, lineHeight: 20 },
});


