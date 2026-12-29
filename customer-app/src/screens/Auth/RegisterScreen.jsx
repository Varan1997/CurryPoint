import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { sendOTP, clearError } from '../../store/slices/authSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import Button from '../../components/common/Button';

const logo = require('../../../assets/images/curry4u_logo_no_yellow.png');
const curryPic = require('../../../assets/images/curry1.jpg');

export default function RegisterScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const dispatch = useDispatch();
  const { loading, error } = useSelector((s) => s.auth);
  const [mobile, setMobile] = useState('');
  const insets = useSafeAreaInsets();

  const handleSendOTP = async () => {
    if (mobile.length < 10) return;
    dispatch(clearError());
    const result = await dispatch(sendOTP(mobile));
    if (result.meta.requestStatus === 'fulfilled') {
      navigation.navigate('OTPVerification', { mobile, otpAlreadySent: true });
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
        <LinearGradient colors={[colors.heroFrom, colors.heroTo]} style={[styles.header, { paddingTop: insets.top + 20 }]}>
          <View style={styles.headerTop}>
            <View style={styles.brandRow}>
              <View style={styles.brandBadge}><Image source={logo} style={styles.brandLogo} resizeMode="contain" /></View>
              <View>
                <Text style={styles.eyebrow}>Curry4U</Text>
                <Text style={styles.headerSmall}>Fresh food, fast delivery</Text>
              </View>
            </View>
          </View>

          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>Welcome back</Text>
              <Text style={styles.headerSub}>Sign in to order hot curries and meals near you.</Text>
            </View>
            <Image source={curryPic} style={styles.heroImage} resizeMode="cover" />
          </View>
        </LinearGradient>

        <View style={styles.body}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Get started</Text>
            <Text style={styles.cardSub}>We'll send a one-time password to verify your number.</Text>

            <Text style={styles.label}>Mobile number</Text>
            <View style={styles.inputRow}>
              <View style={styles.prefix}>
                <Text style={styles.flag}>🇮🇳</Text>
                <Text style={styles.prefixText}>+91</Text>
              </View>
              <TextInput
                style={styles.input}
                placeholder="10-digit mobile number"
                keyboardType="number-pad"
                maxLength={10}
                value={mobile}
                onChangeText={(v) => setMobile(v.replace(/\D/g, ''))}
                placeholderTextColor={colors.textLight}
              />
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={colors.error} />
                <Text style={styles.error}>{error}</Text>
              </View>
            ) : null}

            <Button title="Continue" onPress={handleSendOTP} loading={loading} disabled={mobile.length < 10} size="full" style={styles.btn} />

            <View style={styles.trustRow}>
              <View style={styles.trustItem}><Ionicons name="shield-checkmark-outline" size={14} color={colors.success} /><Text style={styles.trustText}>Secure OTP</Text></View>
              <View style={styles.trustItem}><Ionicons name="flash-outline" size={14} color={colors.primary} /><Text style={styles.trustText}>Quick login</Text></View>
            </View>
          </View>

          <Text style={styles.terms}>
            By continuing, you agree to our <Text style={styles.link}>Terms</Text> and <Text style={styles.link}>Privacy Policy</Text>.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 24, paddingBottom: 54 },
  headerTop: { marginBottom: 24 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandBadge: { width: 54, height: 54, borderRadius: 16, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', padding: 6 },
  brandLogo: { width: '100%', height: '100%' },
  eyebrow: { fontSize: SIZES.base, fontWeight: '900', color: colors.white, letterSpacing: 0.2 },
  headerSmall: { fontSize: SIZES.xs, color: colors.heroMid, marginTop: 2, fontWeight: '600' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  headerTitle: { fontSize: 34, fontWeight: '900', color: colors.white, marginBottom: 10, letterSpacing: -0.5 },
  headerSub: { fontSize: SIZES.base, color: colors.heroMid, lineHeight: 22, maxWidth: 260 },
  heroImage: { width: 112, height: 112, borderRadius: 24, borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)' },
  body: { flex: 1, marginTop: -28, paddingHorizontal: 20, paddingBottom: 32 },
  card: { backgroundColor: colors.surface, borderRadius: 28, padding: 24, borderWidth: 1, borderColor: colors.border, ...SHADOWS.md },
  cardTitle: { fontSize: SIZES.xl, fontWeight: '800', color: colors.text, marginBottom: 6 },
  cardSub: { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 20, marginBottom: 24 },
  label: { fontSize: SIZES.xs, fontWeight: '700', color: colors.textMid, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.8 },
  inputRow: { flexDirection: 'row', borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.inputBg },
  prefix: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surfaceAlt, paddingHorizontal: 14, borderRightWidth: 1, borderRightColor: colors.border },
  flag: { fontSize: 16 },
  prefixText: { fontSize: SIZES.base, fontWeight: '700', color: colors.text },
  input: { flex: 1, paddingHorizontal: 14, paddingVertical: 16, fontSize: SIZES.md, color: colors.text, fontWeight: '600' },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, backgroundColor: colors.errorSoft, padding: 12, borderRadius: 12 },
  error: { flex: 1, fontSize: SIZES.sm, color: colors.error },
  btn: { marginTop: 24 },
  trustRow: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 20 },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trustText: { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '600' },
  terms: { textAlign: 'center', fontSize: SIZES.xs, color: colors.textLight, marginTop: 22, lineHeight: 18, paddingHorizontal: 16 },
  link: { color: colors.primary, fontWeight: '700' },
});


