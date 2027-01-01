import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, TouchableOpacity, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { loginPartner, clearError } from '../../store/slices/authSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import ThemeToggle from '../../components/ThemeToggle';
import { Ionicons } from '@expo/vector-icons';
import { sendLoginNotification } from '../../utils/notifications';

const logo = require('../../../assets/images/curry4u_partner_icon_safe.png');
const curryPic = require('../../../assets/images/curry1.jpg');

export default function LoginScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const dispatch = useDispatch();
  const { loading, error } = useSelector((s) => s.auth);
  const [loginMode, setLoginMode] = useState('otp'); // 'otp' or 'password'
  const [form, setForm] = useState({ mobile: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const insets = useSafeAreaInsets();

  const handleLogin = async () => {
    dispatch(clearError());
    const result = await dispatch(loginPartner(form));
    if (result.meta.requestStatus === 'fulfilled') {
      await sendLoginNotification(result.payload?.partner?.name);
      navigation.replace('MainTabs');
    }
  };

  const handleOTPLogin = () => {
    navigation.navigate('OTPLogin');
  };

  return (
    <LinearGradient colors={[colors.secondary, colors.heroTo]} style={[styles.container, { paddingTop: insets.top }]}>
      <ThemeToggle style={{ top: insets.top + 12 }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.inner}>
        <View style={styles.logoWrap}>
          <View style={styles.logoBox}><Image source={logo} style={styles.logoImage} resizeMode="contain" /></View>
          <Text style={styles.appName}>Curry4U Delivery</Text>
          <Text style={styles.tagline}>Deliver fresh curries with pride</Text>
        </View>

        <Image source={curryPic} style={styles.heroPic} resizeMode="cover" />

        <View style={styles.modeTabs}>
          <TouchableOpacity
            onPress={() => setLoginMode('otp')}
            style={[styles.modeTab, loginMode === 'otp' && styles.modeTabActive]}
          >
            <Ionicons name="call-outline" size={18} color={loginMode === 'otp' ? colors.primary : colors.textMid} />
            <Text style={[styles.modeText, loginMode === 'otp' && styles.modeTextActive]}>OTP Login</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setLoginMode('password')}
            style={[styles.modeTab, loginMode === 'password' && styles.modeTabActive]}
          >
            <Ionicons name="lock-closed-outline" size={18} color={loginMode === 'password' ? colors.primary : colors.textMid} />
            <Text style={[styles.modeText, loginMode === 'password' && styles.modeTextActive]}>Password</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.formTitle}>Sign In</Text>
          {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}

          {loginMode === 'otp' ? (
            <>
              <View style={styles.infoBox}>
                <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
                <Text style={styles.infoText}>Admin created your account. Use OTP to login.</Text>
              </View>

              <TouchableOpacity onPress={handleOTPLogin} style={styles.otpBtn}>
                <Ionicons name="call-outline" size={20} color={colors.white} style={{ marginRight: 8 }} />
                <Text style={styles.otpBtnText}>Send OTP to Phone</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.fieldWrap}>
                <Text style={styles.label}>Mobile Number</Text>
                <TextInput
                  style={styles.input}
                  placeholder="+91 XXXXXXXXXX"
                  keyboardType="number-pad"
                  value={form.mobile}
                  onChangeText={(v) => setForm({ ...form, mobile: v })}
                  placeholderTextColor={colors.textLight}
                />
              </View>

              <View style={styles.fieldWrap}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.passRow}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Your password"
                    secureTextEntry={!showPass}
                    value={form.password}
                    onChangeText={(v) => setForm({ ...form, password: v })}
                    placeholderTextColor={colors.textLight}
                  />
                  <TouchableOpacity onPress={() => setShowPass(!showPass)} style={styles.eyeBtn}>
                    <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMid} />
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                onPress={handleLogin}
                disabled={loading || !form.mobile || !form.password}
                style={[styles.loginBtn, (loading || !form.mobile || !form.password) && styles.loginBtnDisabled]}
              >
                <Text style={styles.loginBtnText}>{loading ? 'Signing in...' : 'Sign In'}</Text>
              </TouchableOpacity>
            </>
          )}

          <Text style={styles.note}>Your account is created by Admin only.</Text>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1 },
  inner: { flex: 1, padding: 24, justifyContent: 'center' },
  logoWrap: { alignItems: 'center', marginBottom: 18 },
  logoBox: { width: 100, height: 100, borderRadius: 26, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', marginBottom: 14, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.2, shadowRadius: 18, elevation: 10, padding: 10 },
  logoImage: { width: '100%', height: '100%' },
  appName: { fontSize: SIZES.xl, fontWeight: '900', color: colors.white, textAlign: 'center', paddingHorizontal: 16 },
  tagline: { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.78)', marginTop: 4, textAlign: 'center' },
  heroPic: { width: '100%', height: 120, borderRadius: 20, marginBottom: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  modeTabs: { flexDirection: 'row', marginBottom: 16, gap: 12 },
  modeTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, paddingHorizontal: 12, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: RADIUS.lg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  modeTabActive: { backgroundColor: colors.surface, borderColor: colors.primary },
  modeText: { fontSize: SIZES.xs, fontWeight: '700', color: 'rgba(255,255,255,0.72)', marginLeft: 6 },
  modeTextActive: { color: colors.primary },
  card: { backgroundColor: colors.surface, borderRadius: RADIUS.xxl, padding: 24, ...SHADOWS.md },
  formTitle: { fontSize: SIZES.xl, fontWeight: '800', color: colors.text, marginBottom: 18 },
  errorBox: { backgroundColor: colors.errorSoft, borderRadius: RADIUS.md, padding: 12, marginBottom: 16 },
  errorText: { color: colors.error, fontSize: SIZES.sm },
  infoBox: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: colors.infoSoft, borderRadius: RADIUS.md, padding: 12, marginBottom: 20, gap: 10 },
  infoText: { flex: 1, color: colors.primary, fontSize: SIZES.sm, fontWeight: '500' },
  otpBtn: { flexDirection: 'row', backgroundColor: colors.primary, borderRadius: RADIUS.xl, padding: 16, alignItems: 'center', justifyContent: 'center' },
  otpBtnText: { color: colors.white, fontWeight: '800', fontSize: SIZES.base },
  fieldWrap: { marginBottom: 16 },
  label: { fontSize: SIZES.xs, fontWeight: '700', color: colors.textMid, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { backgroundColor: colors.surfaceLight, borderRadius: RADIUS.lg, padding: 14, fontSize: SIZES.base, color: colors.text },
  passRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceLight, borderRadius: RADIUS.lg },
  eyeBtn: { padding: 14 },
  loginBtn: { backgroundColor: colors.primary, borderRadius: RADIUS.xl, padding: 16, alignItems: 'center', marginTop: 8 },
  loginBtnDisabled: { opacity: 0.5 },
  loginBtnText: { color: colors.white, fontWeight: '800', fontSize: SIZES.base, letterSpacing: 0.3 },
  note: { textAlign: 'center', fontSize: SIZES.xs, color: colors.textLight, marginTop: 16 },
});
