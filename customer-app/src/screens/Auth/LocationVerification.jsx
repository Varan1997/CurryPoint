import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { serviceAreaAPI } from '../../services/api';
import { SIZES, SHADOWS } from '../../constants/theme';
import Button from '../../components/common/Button';

export default function LocationVerification({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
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
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity onPress={() => navigation.replace('Onboarding')} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.brandText}>Curry4U</Text>
          <View style={{ width: 30 }} />
        </View>

        <View style={styles.body}>
          <View style={styles.iconWrap}><Ionicons name="location" size={32} color={colors.primary} /></View>
          <Text style={styles.eyebrow}>SERVICE AREA</Text>
          <Text style={styles.title}>Are we near you?</Text>
          <Text style={styles.sub}>We deliver in KPHB, Hyderabad. Let us verify your location so we can confirm your delivery area.</Text>

          {result && (
            <View style={[styles.resultCard, { borderColor: result.eligible ? colors.success + '50' : colors.error + '50' }]}>
              <Ionicons
                name={result.eligible ? 'checkmark-circle' : 'alert-circle'}
                size={30}
                color={result.eligible ? colors.success : colors.error}
              />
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
            style={{ marginTop: 18 }}
          />

          {result?.eligible && (
            <Button
              title="Verify OTP to Continue"
              onPress={continueLogin}
              size="full"
              style={{ marginTop: 10 }}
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

const makeStyles = (colors) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: colors.background },
  scroll:       { flexGrow: 1 },
  topBar:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn:      { width: 30, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  brandText:    { fontSize: SIZES.md, fontWeight: '900', color: colors.text },
  body:         { padding: 24, paddingBottom: 40 },
  iconWrap:     { width: 64, height: 64, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  eyebrow:      { fontSize: 10, fontWeight: '900', color: colors.primary, letterSpacing: 1.1, marginBottom: 8 },
  title:        { fontSize: 30, fontWeight: '900', color: colors.text, letterSpacing: -0.6, marginBottom: 8 },
  sub:          { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 20 },
  resultCard:   { backgroundColor: colors.surface, borderRadius: 16, padding: 20, alignItems: 'center', borderWidth: 1, marginTop: 22, ...SHADOWS.sm },
  resultTitle:  { fontSize: SIZES.lg, fontWeight: '900', marginTop: 10, marginBottom: 6 },
  resultSub:    { fontSize: SIZES.sm, color: colors.textMid, textAlign: 'center', lineHeight: 20 },
  errorCard:    { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.errorSoft, borderRadius: 12, padding: 13, marginTop: 16 },
  errorText:    { flex: 1, fontSize: SIZES.sm, color: colors.error, fontWeight: '600' },
});
