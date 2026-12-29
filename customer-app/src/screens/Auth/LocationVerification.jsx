import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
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
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={['#1F2937', '#374151']} style={styles.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          <View style={styles.heroIcon}><Ionicons name="location" size={30} color="#FECACA" /></View>
          <Text style={styles.heroKicker}>Curry4U • Service area</Text>
          <Text style={styles.heroTitle}>Are we near you?</Text>
          <Text style={styles.heroSub}>We deliver in KPHB, Hyderabad. Let us verify your location so we can confirm your delivery area.</Text>
        </LinearGradient>

        <View style={styles.body}>
          {result && (
            <View style={[styles.resultCard, { borderColor: result.eligible ? colors.success + '45' : colors.error + '45' }]}>
              <View style={[styles.resultIcon, { backgroundColor: (result.eligible ? colors.success : colors.error) + '18' }]}>
                <Ionicons name={result.eligible ? 'checkmark-circle' : 'alert-circle'} size={36} color={result.eligible ? colors.success : colors.error} />
              </View>
              <Text style={[styles.resultTitle, { color: result.eligible ? colors.success : colors.error }]}>
                {result.eligible ? 'We deliver to you!' : 'Outside our area'}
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
              <Ionicons name="information-circle-outline" size={18} color={colors.error} />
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
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: colors.background },
  scroll:       { flexGrow: 1 },
  hero:         { padding: 28, paddingBottom: 48, alignItems: 'center', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  heroIcon:     { width: 68, height: 68, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  heroKicker:   { fontSize: 10, fontWeight: '800', color: '#FCA5A5', textTransform: 'uppercase', letterSpacing: 1.1, marginBottom: 8 },
  heroTitle:    { fontSize: 28, fontWeight: '900', color: colors.white, textAlign: 'center', marginBottom: 8, letterSpacing: -0.4 },
  heroSub:      { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.78)', textAlign: 'center', lineHeight: 20, maxWidth: 320 },
  body:         { padding: 20, marginTop: -22 },
  resultCard:   { backgroundColor: colors.surface, borderRadius: 24, padding: 24, alignItems: 'center', borderWidth: 1, ...SHADOWS.md },
  resultIcon:   { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  resultTitle:  { fontSize: SIZES.xl, fontWeight: '900', marginBottom: 8 },
  resultSub:    { fontSize: SIZES.sm, color: colors.textMid, textAlign: 'center', lineHeight: 20 },
  errorCard:    { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.error + '12', borderRadius: 16, padding: 14, marginTop: 16 },
  errorText:    { flex: 1, fontSize: SIZES.sm, color: colors.error, fontWeight: '600' },
});
