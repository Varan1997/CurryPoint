import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, Animated, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { sendOTP, clearError, verifyOTPAndRegister } from '../../store/slices/authSlice';
import { SIZES, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import Button from '../../components/common/Button';
import { sendLoginNotification } from '../../utils/notifications';

const OTP_LENGTH = 6;
const nativeDriver = Platform.OS !== 'web';

export default function OTPScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { mobile, otpAlreadySent } = route.params;
  const dispatch = useDispatch();
  const { loading, error, otpMeta } = useSelector((s) => s.auth);
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [timer, setTimer] = useState(60);
  const insets = useSafeAreaInsets();
  const inputRef = useRef(null);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const knownExisting = !!otpMeta?.isExistingCustomer && !!otpMeta?.isEligible;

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

  const handleContinue = async () => {
    if (otp.length < OTP_LENGTH) { shake(); return; }
    dispatch(clearError());
    setSubmitting(true);
    try {
      // Try direct OTP login first (works for already-registered eligible customers).
      const result = await dispatch(verifyOTPAndRegister({ mobile, otp, name: name?.trim() || undefined }));
      if (result.meta.requestStatus === 'fulfilled') {
        const data = result.payload || {};
        if (data.accessToken && data.customer?.isEligible) {
          await sendLoginNotification(data.customer?.name);
          navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
          return;
        }

        // Existing but not eligible / no session: continue to location setup to capture location.
        navigation.navigate('LocationSetup', {
          mobile,
          otp,
          name: name?.trim() || undefined,
        });
        return;
      }

      // New user / missing details: go to location+address flow.
      const msg = String(result.payload || '');
      const needsProfile = /name is required|location is required|new registration/i.test(msg);
      if (needsProfile) {
        navigation.navigate('LocationSetup', {
          mobile,
          otp,
          name: name?.trim() || undefined,
        });
        return;
      }

      // Actual OTP/auth error is already shown inline via Redux error.
      if (!msg) console.warn('OTP login failed');
    } finally {
      setSubmitting(false);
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
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" bounces={false}>
        <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.brandText}>Curry4U</Text>
          <View style={{ width: 32 }} />
        </View>

        <View style={styles.body}>
          <View style={styles.head}>
            <Text style={styles.eyebrow}>VERIFY YOUR NUMBER</Text>
            <Text style={styles.title}>Enter OTP</Text>
            <Text style={styles.subtitle}>We sent a 6-digit code to <Text style={styles.mobile}>+91 {mobile}</Text></Text>
          </View>

          <View style={styles.card}>
            {!knownExisting ? (
              <View style={styles.fieldWrap}>
                <Text style={styles.label}>Your name <Text style={styles.optional}>(only for new users)</Text></Text>
                <TextInput
                  style={styles.nameInput}
                  placeholder="Enter your full name"
                  value={name}
                  onChangeText={setName}
                  placeholderTextColor={colors.textLight}
                />
              </View>
            ) : (
              <View style={styles.welcomeBox}>
                <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                <Text style={styles.welcomeText}>Welcome back! Enter OTP to login.</Text>
              </View>
            )}

            <Text style={styles.label}>One-time password</Text>
            <Animated.View style={{ transform: [{ translateX: shakeAnim }] }}>
              <TouchableOpacity onPress={() => inputRef.current?.focus()} activeOpacity={1} style={styles.otpWrap}>
                <View style={styles.otpRow}>
                  {Array.from({ length: OTP_LENGTH }).map((_, i) => (
                    <View key={i} style={[styles.otpBox, otp.length === i && styles.otpBoxActive, otp[i] && styles.otpBoxFilled]}>
                      <Text style={styles.otpDigit}>{otp[i] || ''}</Text>
                    </View>
                  ))}
                </View>
                <TextInput
                  ref={inputRef}
                  value={otp}
                  onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, OTP_LENGTH))}
                  keyboardType="number-pad"
                  maxLength={OTP_LENGTH}
                  style={styles.hiddenInput}
                  autoFocus
                  caretHidden
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                />
              </TouchableOpacity>
            </Animated.View>

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="information-circle-outline" size={16} color={colors.error} />
                <Text style={styles.error}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.resendRow}>
              <Text style={styles.resendHint}>Didn't receive it?</Text>
              <TouchableOpacity onPress={resend} disabled={timer > 0 || loading || submitting}>
                <Text style={[styles.resendText, timer > 0 && styles.resendDisabled]}>
                  {timer > 0 ? `Resend in ${timer}s` : 'Resend OTP'}
                </Text>
              </TouchableOpacity>
            </View>

            <Button
              title={knownExisting ? 'Login' : 'Continue'}
              onPress={handleContinue}
              loading={loading || submitting}
              disabled={otp.length < OTP_LENGTH}
              size="full"
            />
          </View>

          <View style={styles.noteRow}>
            <Ionicons name={knownExisting ? 'shield-checkmark-outline' : 'location-outline'} size={16} color={colors.textLight} />
            <Text style={styles.note}>
              {knownExisting
                ? 'Already registered account. We will log you in directly after OTP verification.'
                : 'New user? After OTP, confirm your location and delivery details once.'}
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: colors.background },
  scroll:       { flexGrow: 1 },
  topBar:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn:      { width: 32, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  brandText:    { fontSize: SIZES.md, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  body:         { padding: 20, paddingBottom: 32 },
  head:         { marginBottom: 20 },
  eyebrow:      { fontSize: 10, fontWeight: '900', color: colors.primary, letterSpacing: 1.1, marginBottom: 8 },
  title:        { fontSize: 32, fontWeight: '900', color: colors.text, marginBottom: 6, letterSpacing: -0.6 },
  subtitle:     { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 20 },
  mobile:       { color: colors.text, fontWeight: '800' },
  card:         { backgroundColor: colors.surface, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  fieldWrap:    { marginBottom: 20 },
  welcomeBox:   { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.successSoft, borderRadius: 10, padding: 12, marginBottom: 18 },
  welcomeText:  { flex: 1, color: colors.text, fontSize: SIZES.sm, fontWeight: '700' },
  label:        { fontSize: 11, fontWeight: '800', color: colors.textMid, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.6 },
  optional:     { fontWeight: '500', textTransform: 'none', color: colors.textLight, letterSpacing: 0 },
  nameInput:    { borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: SIZES.base, color: colors.text, backgroundColor: colors.inputBg },
  otpWrap:      { position: 'relative', marginBottom: 8 },
  otpRow:       { flexDirection: 'row', gap: 8 },
  otpBox:       { flex: 1, height: 54, borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.inputBg },
  otpBoxActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  otpBoxFilled: { borderColor: colors.primary + '90', backgroundColor: colors.primarySoft },
  otpDigit:     { fontSize: SIZES.xl, fontWeight: '900', color: colors.text },
  hiddenInput:  { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.02, color: 'transparent', zIndex: 2 },
  errorBox:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, backgroundColor: colors.errorSoft, padding: 11, borderRadius: 10 },
  error:        { flex: 1, fontSize: SIZES.sm, color: colors.error },
  resendRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 18 },
  resendHint:   { fontSize: SIZES.sm, color: colors.textMid },
  resendText:   { fontSize: SIZES.sm, fontWeight: '800', color: colors.primary },
  resendDisabled:{ color: colors.textLight },
  noteRow:      { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 18, paddingHorizontal: 4 },
  note:         { flex: 1, fontSize: SIZES.xs, color: colors.textLight, lineHeight: 18 },
});
