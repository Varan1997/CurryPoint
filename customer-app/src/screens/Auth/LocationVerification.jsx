import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { serviceAreaAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import Button from '../../components/common/Button';

export default function LocationVerification({ navigation, route }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const mobile = route?.params?.mobile;
  const [loading, setLoading]   = useState(false);
  const [result, setResult]     = useState(
    route?.params?.reason
      ? { eligible: false, businessUnit: null, message: route.params.reason }
      : null
  );
  const [error, setError]       = useState(null);
  const insets = useSafeAreaInsets();

  const checkLocation = async () => {
    setLoading(true); setError(null); setResult(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Location permission is required to check service availability.');
        setLoading(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const res = await serviceAreaAPI.checkEligibility(loc.coords.latitude, loc.coords.longitude);
      const data = res.data?.data || {};
      setResult({ ...data, message: res.data?.message });
    } catch (err) {
      setError(
        err?.response?.status === 401
          ? 'Please login again, then verify your location.'
          : 'Could not verify location. Please try again.'
      );
    }
    setLoading(false);
  };

  // Outside-area users never receive a session. Once inside the area, re-verify OTP to log in.
  const continueLogin = () => {
    if (!mobile) {
      setError('Please start again from the OTP screen.');
      return;
    }
    navigation.replace('OTPVerification', { mobile });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <LinearGradient colors={[colors.secondary, colors.secondaryMid]} style={styles.hero}>
        <Text style={styles.emoji}>📍</Text>
        <Text style={styles.heroTitle}>Confirm Service Area</Text>
        <Text style={styles.heroSub}>We deliver in KPHB, Hyderabad. Let us verify your location.</Text>
      </LinearGradient>

      <View style={styles.body}>
        {result && (
          <View style={[styles.resultCard, { borderColor: result.eligible ? colors.success : colors.error }]}>
            <Text style={styles.resultEmoji}>{result.eligible ? '✅' : '❌'}</Text>
            <Text style={[styles.resultTitle, { color: result.eligible ? colors.success : colors.error }]}>
              {result.eligible ? 'Service Available!' : 'Outside Service Area'}
            </Text>
            <Text style={styles.resultSub}>
              {result.eligible
                ? `You're in ${result.businessUnit?.name || 'our service area'}. Verify OTP to continue.`
                : (result.message || "We're not in your area yet. We're expanding soon!")}
            </Text>
          </View>
        )}

        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Button
          title={loading ? 'Checking Location…' : 'Check My Location'}
          onPress={checkLocation}
          loading={loading}
          size="full"
          style={{ marginTop: 16 }}
        />

        {result?.eligible && (
          <Button
            title="Verify OTP to Continue"
            onPress={continueLogin}
            size="full"
            style={{ marginTop: 8 }}
          />
        )}

        <Button
          title="Back to Home"
          onPress={() => navigation.replace('Onboarding')}
          variant="ghost"
          size="full"
          style={{ marginTop: 8 }}
        />
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: colors.background },
  hero:         { padding: 32, paddingBottom: 48, alignItems: 'center' },
  emoji:        { fontSize: 64, marginBottom: 16 },
  heroTitle:    { fontSize: SIZES.xxl, fontWeight: '800', color: colors.white, textAlign: 'center', marginBottom: 8 },
  heroSub:      { fontSize: SIZES.base, color: 'rgba(255,255,255,0.7)', textAlign: 'center', lineHeight: 22 },
  body:         { flex: 1, padding: 24, marginTop: -24 },
  resultCard:   { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 24, alignItems: 'center', borderWidth: 2, marginBottom: 16, ...SHADOWS.md },
  resultEmoji:  { fontSize: 40, marginBottom: 8 },
  resultTitle:  { fontSize: SIZES.lg, fontWeight: '700', marginBottom: 6 },
  resultSub:    { fontSize: SIZES.base, color: colors.textMid, textAlign: 'center', lineHeight: 20 },
  errorCard:    { backgroundColor: colors.error + '15', borderRadius: RADIUS.lg, padding: 16, marginBottom: 16 },
  errorText:    { fontSize: SIZES.base, color: colors.error },
});
