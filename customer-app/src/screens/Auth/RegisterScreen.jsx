import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Image, ImageBackground } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { sendOTP, clearError } from '../../store/slices/authSlice';
import { SIZES, SHADOWS } from '../../constants/theme';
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
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" bounces={false}>
        <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
          <View style={styles.brandRow}>
            <Image source={logo} style={styles.brandLogo} resizeMode="contain" />
            <Text style={styles.brandText}>Curry4U</Text>
          </View>
          <View style={styles.brandTag}><Text style={styles.brandTagText}>Fresh & Hot</Text></View>
        </View>

        <View style={styles.body}>
          <ImageBackground source={curryPic} style={styles.foodBanner} imageStyle={styles.foodBannerImg}>
            <View style={styles.foodShade}>
              <Text style={styles.foodKicker}>Ghar jaisa garma garam</Text>
              <Text style={styles.foodTitle}>Dinner, sorted.</Text>
              <Text style={styles.foodSub}>Fresh homestyle curries delivered to your door.</Text>
            </View>
          </ImageBackground>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sign in to Curry4U</Text>
            <Text style={styles.cardSub}>Enter your mobile number to get a one-time code.</Text>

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
                <Ionicons name="information-circle-outline" size={16} color={colors.error} />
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
  scroll: { flexGrow: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandLogo: { width: 32, height: 32 },
  brandText: { fontSize: SIZES.md, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  brandTag: { backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  brandTagText: { fontSize: 10, fontWeight: '900', color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.6 },
  body: { padding: 20, paddingBottom: 32 },
  foodBanner: { height: 168, borderRadius: 20, overflow: 'hidden', marginBottom: 20, justifyContent: 'flex-end', ...SHADOWS.md },
  foodBannerImg: { borderRadius: 20 },
  foodShade: { backgroundColor: 'rgba(46,34,25,0.68)', padding: 18 },
  foodKicker: { fontSize: 10, fontWeight: '900', color: '#B8ECEC', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 5 },
  foodTitle: { fontSize: 26, fontWeight: '900', color: colors.white, letterSpacing: -0.4, marginBottom: 4 },
  foodSub: { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.84)' },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  cardTitle: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text, marginBottom: 6, letterSpacing: -0.3 },
  cardSub: { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 20, marginBottom: 22 },
  label: { fontSize: 11, fontWeight: '800', color: colors.textMid, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 },
  inputRow: { flexDirection: 'row', borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.inputBg },
  prefix: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surfaceAlt, paddingHorizontal: 12, borderRightWidth: 1, borderRightColor: colors.border },
  flag: { fontSize: 15 },
  prefixText: { fontSize: SIZES.base, fontWeight: '800', color: colors.text },
  input: { flex: 1, paddingHorizontal: 12, paddingVertical: 14, fontSize: SIZES.md, color: colors.text, fontWeight: '600' },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, backgroundColor: colors.errorSoft, padding: 11, borderRadius: 10 },
  error: { flex: 1, fontSize: SIZES.sm, color: colors.error },
  btn: { marginTop: 22 },
  trustRow: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 18 },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trustText: { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '700' },
  terms: { textAlign: 'center', fontSize: SIZES.xs, color: colors.textLight, marginTop: 22, lineHeight: 18, paddingHorizontal: 16 },
  link: { color: colors.primary, fontWeight: '800' },
});
