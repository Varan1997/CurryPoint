import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, TouchableOpacity, Image } from 'react-native';
import { getItem, setItem } from '../../utils/storage';
import { STORAGE_KEYS } from '../../constants';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { loadPartnerSession } from '../../store/slices/authSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import ThemeToggle from '../../components/ThemeToggle';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { sendLoginNotification } from '../../utils/notifications';

const logo = require('../../../assets/images/curry4u_scooter_crimson_square.png');

export default function OTPLoginScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const dispatch = useDispatch();
  const [step, setStep] = useState('mobile'); // 'mobile' or 'otp'
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [timer, setTimer] = useState(0);
  const insets = useSafeAreaInsets();

  // Timer for OTP resend
  useEffect(() => {
    let interval;
    if (timer > 0) {
      interval = setInterval(() => setTimer(t => t - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [timer]);

  const handleSendOTP = async () => {
    setError('');
    if (!mobile || mobile.length !== 10) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/auth/partner/send-otp', { mobile });
      if (response.data.success) {
        setStep('otp');
        setTimer(60); // 60 second countdown
        console.log(`[Test OTP] Check backend logs for OTP code`);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    setError('');
    if (!otp || otp.length !== 6) {
      setError('Please enter a valid 6-digit OTP');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/auth/partner/verify-otp', { mobile, otp });
      if (response.data.success) {
        const { accessToken, refreshToken, partner } = response.data.data;
        
        // Store tokens and partner info
        await setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
        await setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
        await setItem(STORAGE_KEYS.PARTNER_DATA, JSON.stringify(partner));
        await dispatch(loadPartnerSession());

        // Login-success notification, same as customer app
        await sendLoginNotification(partner?.name);

        // Navigate to main app
        navigation.replace('MainTabs');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Invalid or expired OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={[colors.secondary, colors.background]} style={[styles.container, { paddingTop: insets.top }]}>
      <ThemeToggle style={{ top: insets.top + 12 }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.inner}>
        {/* Logo */}
        <View style={styles.logoWrap}>
          <View style={styles.logoBox}><Image source={logo} style={styles.logoImage} resizeMode="contain" /></View>
          <Text style={styles.appName}>Curry4U Delivery</Text>
          <Text style={styles.tagline}>Delivery Partner App</Text>
        </View>

        {/* Form */}
        <View style={styles.card}>
          <Text style={styles.formTitle}>
            {step === 'mobile' ? 'Enter Mobile' : 'Verify OTP'}
          </Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {step === 'mobile' ? (
            <>
              <View style={styles.fieldWrap}>
                <Text style={styles.label}>Mobile Number</Text>
                <TextInput
                  style={styles.input}
                  placeholder="10-digit number"
                  keyboardType="number-pad"
                  maxLength={10}
                  value={mobile}
                  onChangeText={setMobile}
                  placeholderTextColor={colors.textLight}
                />
              </View>

              <TouchableOpacity
                onPress={handleSendOTP}
                disabled={loading || !mobile || mobile.length !== 10}
                style={[styles.btn, (loading || !mobile || mobile.length !== 10) && styles.btnDisabled]}
              >
                <Text style={styles.btnText}>{loading ? 'Sending...' : 'Send OTP'}</Text>
              </TouchableOpacity>

              <Text style={styles.note}>Admin registers you with this mobile number. OTP will be sent to verify your registration.</Text>
            </>
          ) : (
            <>
              <View style={styles.fieldWrap}>
                <Text style={styles.label}>OTP Code</Text>
                <TextInput
                  style={styles.input}
                  placeholder="6-digit OTP"
                  keyboardType="number-pad"
                  maxLength={6}
                  value={otp}
                  onChangeText={setOtp}
                  placeholderTextColor={colors.textLight}
                />
              </View>

              <TouchableOpacity
                onPress={handleVerifyOTP}
                disabled={loading || !otp || otp.length !== 6}
                style={[styles.btn, (loading || !otp || otp.length !== 6) && styles.btnDisabled]}
              >
                <Text style={styles.btnText}>{loading ? 'Verifying...' : 'Verify & Login'}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleSendOTP}
                disabled={timer > 0}
                style={styles.resendBtn}
              >
                <Text style={[styles.resendText, timer > 0 && styles.resendTextDisabled]}>
                  {timer > 0 ? `Resend OTP in ${timer}s` : 'Resend OTP'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => { setStep('mobile'); setMobile(''); setOtp(''); setError(''); }}>
                <Text style={styles.changeNumber}>Change Number</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Testing Helper - Dev Only */}
        <View style={styles.devNote}>
          <Text style={styles.devText}>Tip: Check backend console for OTP code during development</Text>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:    { flex: 1 },
  inner:        { flex: 1, padding: 24, justifyContent: 'center' },
  logoWrap:     { alignItems: 'center', marginBottom: 40 },
  logoBox:      { width: 90, height: 90, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 16, shadowColor: colors.primary, shadowOffset:{width:0,height:12}, shadowOpacity:0.4, shadowRadius:20, elevation:12 },
  logoImage:    { width: '100%', height: '100%' },
  appName:      { fontSize: SIZES.xxxl, fontWeight: '800', color: colors.text },
  tagline:      { fontSize: SIZES.sm, color: colors.textMid, marginTop: 4 },
  card:         { backgroundColor: colors.surface, borderRadius: RADIUS.xxl, padding: 28, ...SHADOWS.md },
  formTitle:    { fontSize: SIZES.xl, fontWeight: '800', color: colors.text, marginBottom: 20 },
  errorBox:     { backgroundColor: colors.errorSoft, borderRadius: RADIUS.md, padding: 12, marginBottom: 16 },
  errorText:    { color: colors.error, fontSize: SIZES.sm },
  fieldWrap:    { marginBottom: 16 },
  label:        { fontSize: SIZES.xs, fontWeight: '600', color: colors.textMid, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  input:        { backgroundColor: colors.surfaceLight, borderRadius: RADIUS.lg, padding: 14, fontSize: SIZES.base, color: colors.text },
  btn:          { backgroundColor: colors.primary, borderRadius: RADIUS.xl, padding: 16, alignItems: 'center', marginTop: 8 },
  btnDisabled:  { opacity: 0.5 },
  btnText:      { color: colors.white, fontWeight: '800', fontSize: SIZES.base },
  resendBtn:    { marginTop: 16, alignItems: 'center', paddingVertical: 12 },
  resendText:   { color: colors.primary, fontWeight: '600', fontSize: SIZES.sm },
  resendTextDisabled: { color: colors.textLight, fontWeight: '400' },
  changeNumber: { color: colors.primary, fontWeight: '600', fontSize: SIZES.sm, textAlign: 'center', marginTop: 16 },
  note:         { textAlign: 'center', fontSize: SIZES.xs, color: colors.textLight, marginTop: 16 },
  devNote:      { marginTop: 20, padding: 12, backgroundColor: colors.infoSoft, borderRadius: RADIUS.lg, borderLeftWidth: 3, borderLeftColor: colors.primary },
  devText:      { fontSize: SIZES.xs, color: colors.primary, fontWeight: '600' },
});

