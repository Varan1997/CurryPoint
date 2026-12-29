import React from 'react';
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

// Ludo Shree–style palette adapted for Curry4U auth: purple hero, white sheet,
// very-light-gray page, charcoal text, green + subtle gold accents.
const PURPLE = '#5F3CAD';
const PURPLE_DEEP = '#4B2990';
const GOLD = '#BEC24D';
const GREEN = '#3FA046';
const PAGE_BG = '#F5F7FA';
const SOFT = '#F5F7FA';
const INK = '#25252A';
const MUTED = '#6E6C72';
const LINE = '#E4E7EE';
const FOOTER_TEXT = '#6E6C72';

const FEATURES = [
  { icon: 'restaurant-outline', title: 'Fresh homestyle curries', sub: 'Cooked fresh for every dinner service, packed hot.' },
  { icon: 'navigate-outline', title: 'Live delivery tracking', sub: 'See your partner and ETA on the map in real time.' },
  { icon: 'shield-checkmark-outline', title: 'Private in-app calling', sub: 'Talk to your delivery partner without sharing your number.' },
];

export default function RegisterScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const dispatch = useDispatch();
  const { loading, error } = useSelector((s) => s.auth);
  const [mobile, setMobile] = React.useState('');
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
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" bounces={false} showsVerticalScrollIndicator={false}>
        <ImageBackground source={curryPic} style={styles.hero} imageStyle={styles.heroImg}>
          <View style={styles.heroShade} />

          <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
            <View style={styles.brandRow}>
              <View style={styles.logoBadge}>
                <Image source={logo} style={styles.brandLogo} resizeMode="contain" />
              </View>
              <View>
                <Text style={styles.brandName}>Curry4U</Text>
                <Text style={styles.brandTag}>DINNER DELIVERY</Text>
              </View>
            </View>
            <View style={styles.serviceChip}>
              <View style={styles.serviceDot} />
              <Text style={styles.serviceText}>Homestyle</Text>
            </View>
          </View>

          <Text style={styles.heroKicker}>GHAR JAISA GARMA GARAM</Text>
          <Text style={styles.heroTitle}>Homestyle dinners,{'\n'}delivered hot.</Text>
          <Text style={styles.heroDesc}>
            Fresh curries from the Curry4U kitchen, packed with care and brought right to your doorstep.
          </Text>

          <View style={styles.featureList}>
            {FEATURES.map((f) => (
              <View key={f.title} style={styles.featureRow}>
                <View style={styles.featureIcon}>
                  <Ionicons name={f.icon} size={17} color={GOLD} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.featureTitle}>{f.title}</Text>
                  <Text style={styles.featureSub}>{f.sub}</Text>
                </View>
              </View>
            ))}
          </View>
        </ImageBackground>

        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Sign in to Curry4U</Text>
          <Text style={styles.sheetSub}>Enter your mobile number to get a one-time code.</Text>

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
              placeholderTextColor="#8E8C94"
            />
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="information-circle-outline" size={16} color={colors.error} />
              <Text style={styles.error}>{error}</Text>
            </View>
          ) : null}

          <Button
            title="Continue"
            onPress={handleSendOTP}
            loading={loading}
            disabled={mobile.length < 10}
            size="full"
            style={styles.btn}
          />

          <View style={styles.trustRow}>
            <View style={styles.trustItem}><Ionicons name="shield-checkmark-outline" size={14} color={GREEN} /><Text style={styles.trustText}>Secure OTP</Text></View>
            <View style={styles.trustItem}><Ionicons name="flash-outline" size={14} color={PURPLE} /><Text style={styles.trustText}>Quick sign in</Text></View>
          </View>
        </View>

        <Text style={styles.terms}>
          By continuing, you agree to our <Text style={styles.link}>Terms</Text> and <Text style={styles.link}>Privacy Policy</Text>.
          {'\n'}Need help? support@curry4u.in
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: PAGE_BG },
  scroll: { flexGrow: 1 },
  hero: { paddingHorizontal: 20, paddingBottom: 44, backgroundColor: PURPLE_DEEP },
  heroImg: { resizeMode: 'cover' },
  heroShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(75,41,144,0.90)' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoBadge: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 4 },
  brandLogo: { width: 34, height: 34 },
  brandName: { fontSize: SIZES.lg, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.3 },
  brandTag: { fontSize: 9, fontWeight: '900', color: GOLD, letterSpacing: 1.2, marginTop: 2 },
  serviceChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  serviceDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: GREEN },
  serviceText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  heroKicker: { fontSize: 10, fontWeight: '900', color: GOLD, letterSpacing: 1.4, marginBottom: 8 },
  heroTitle: { fontSize: 30, fontWeight: '900', color: '#FFFFFF', lineHeight: 36, letterSpacing: -0.6, marginBottom: 10 },
  heroDesc: { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.78)', lineHeight: 19, marginBottom: 24 },
  featureList: { gap: 13 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(190,194,77,0.35)', alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontSize: SIZES.base, fontWeight: '800', color: '#FFFFFF', marginBottom: 2 },
  featureSub: { fontSize: 11, color: 'rgba(255,255,255,0.68)', lineHeight: 15 },
  sheet: { backgroundColor: '#FFFFFF', marginHorizontal: 16, marginTop: -26, borderRadius: 22, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 24, borderWidth: 1, borderColor: LINE, ...SHADOWS.md },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: LINE, alignSelf: 'center', marginBottom: 16 },
  sheetTitle: { fontSize: SIZES.xl, fontWeight: '900', color: INK, marginBottom: 5, letterSpacing: -0.3 },
  sheetSub: { fontSize: SIZES.sm, color: MUTED, lineHeight: 20, marginBottom: 22 },
  label: { fontSize: 11, fontWeight: '800', color: MUTED, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 },
  inputRow: { flexDirection: 'row', borderWidth: 1.5, borderColor: LINE, borderRadius: 12, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  prefix: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: SOFT, paddingHorizontal: 12, borderRightWidth: 1, borderRightColor: LINE },
  flag: { fontSize: 15 },
  prefixText: { fontSize: SIZES.base, fontWeight: '800', color: INK },
  input: { flex: 1, paddingHorizontal: 12, paddingVertical: 14, fontSize: SIZES.md, color: INK, fontWeight: '600' },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, backgroundColor: colors.errorSoft, padding: 11, borderRadius: 10 },
  error: { flex: 1, fontSize: SIZES.sm, color: colors.error },
  btn: { marginTop: 22, backgroundColor: PURPLE, borderRadius: 12, ...SHADOWS.sm },
  trustRow: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 18 },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trustText: { fontSize: SIZES.xs, color: MUTED, fontWeight: '700' },
  terms: { textAlign: 'center', fontSize: SIZES.xs, color: FOOTER_TEXT, marginTop: 20, marginBottom: 28, lineHeight: 18, paddingHorizontal: 20 },
  link: { color: PURPLE, fontWeight: '800' },
});
