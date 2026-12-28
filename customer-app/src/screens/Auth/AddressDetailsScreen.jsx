import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { verifyOTPAndRegister, clearError, setCustomer } from '../../store/slices/authSlice';
import { customerAPI } from '../../services/api';
import { setItem } from '../../utils/storage';
import { STORAGE_KEYS } from '../../constants';
import { useTheme } from '../../utils/theme';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import Button from '../../components/common/Button';

export default function AddressDetailsScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const { loading, error } = useSelector((s) => s.auth);

  const { mobile, otp, name: nameParam, latitude, longitude, formattedAddress, mode = 'login', returnTo, makeDefault } = route.params || {};
  const [name, setName] = useState(nameParam || '');
  const [label, setLabel] = useState(mode === 'addAddress' ? '' : 'Home');
  const [houseNumber, setHouseNumber] = useState('');
  const [addressLine, setAddressLine] = useState(formattedAddress || '');
  const [landmark, setLandmark] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const busy = loading || saving;

  const sendWelcomeNotification = async (customerName) => {
    try {
      const { status: existing } = await Notifications.getPermissionsAsync();
      let finalStatus = existing;
      if (existing !== 'granted') {
        const req = await Notifications.requestPermissionsAsync();
        finalStatus = req.status;
      }
      if (finalStatus !== 'granted') return;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Login successful',
          body: 'Welcome' + (customerName ? ', ' + customerName : '') + '! You are logged in to Dinner Delivery.',
          sound: true,
        },
        trigger: null,
      });
    } catch (e) {
      console.log('Welcome notification skipped:', e?.message || e);
    }
  };

  const persistCustomer = async (updated) => {
    if (!updated) return;
    await setItem(STORAGE_KEYS.CUSTOMER_DATA, JSON.stringify(updated));
    dispatch(setCustomer(updated));
  };

  const handleSubmit = async () => {
    if (mode !== 'addAddress' && (!name.trim() || name.trim().length < 2)) {
      Alert.alert('Name required', 'Please enter your full name.');
      return;
    }
    if (!addressLine.trim()) {
      Alert.alert('Address required', 'Please enter your address/area.');
      return;
    }
    if (latitude == null || longitude == null) {
      Alert.alert('Location missing', 'Please go back and select your location on the map.');
      return;
    }

    // Add-address mode (logged-in user from Profile/Checkout)
    if (mode === 'addAddress') {
      try {
        setSaving(true);
        const res = await customerAPI.addAddress({
          latitude,
          longitude,
          label: label.trim(),
          addressLine: addressLine.trim(),
          houseNumber: houseNumber.trim(),
          landmark: landmark.trim(),
          formattedAddress: (formattedAddress || addressLine).trim(),
          pinCode: pinCode.trim(),
          makeDefault: !!makeDefault,
        });
        await persistCustomer(res.data?.data);
        Alert.alert('Saved', 'Address added successfully.', [
          { text: 'OK', onPress: () => (returnTo ? navigation.navigate(returnTo) : navigation.goBack()) },
        ]);
      } catch (e) {
        console.warn('Save address failed:', e?.message || e);
        setSaveError('Could not save address. Please try again.');
      } finally {
        setSaving(false);
      }
      return;
    }

    dispatch(clearError());
    const payload = {
      mobile,
      otp,
      name: name.trim(),
      latitude,
      longitude,
      addressLine: addressLine.trim(),
      houseNumber: houseNumber.trim(),
      landmark: landmark.trim(),
      formattedAddress: (formattedAddress || addressLine).trim(),
      pinCode: pinCode.trim(),
    };

    const result = await dispatch(verifyOTPAndRegister(payload));
    if (result.meta.requestStatus !== 'fulfilled') {
      const msg = result.payload || 'Verification failed';
      if (String(msg).toLowerCase().includes('otp') || String(msg).toLowerCase().includes('expired')) {
        Alert.alert('OTP issue', `${msg}\n\nPlease check OTP and try again.`, [
          { text: 'Back to OTP', onPress: () => navigation.navigate('OTPVerification', { mobile, otpAlreadySent: true }) },
        ]);
      }
      return;
    }

    const data = result.payload || {};
    if (data.accessToken && data.customer?.isEligible) {
      let updated = data.customer;
      try {
        setSaving(true);
        const res = await customerAPI.updateLocation({
          latitude,
          longitude,
          name: name.trim(),
          addressLine: addressLine.trim(),
          houseNumber: houseNumber.trim(),
          landmark: landmark.trim(),
          formattedAddress: (formattedAddress || addressLine).trim(),
          pinCode: pinCode.trim(),
          label: label.trim() || 'Home',
        });
        updated = res.data?.data || updated;
        await persistCustomer(updated);
      } catch (e) {
        console.log('Address save warning:', e?.message || e);
      } finally {
        setSaving(false);
      }
      await sendWelcomeNotification(updated?.name || name.trim());
      navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
      return;
    }

    navigation.replace('LocationVerification', {
      reason: data.message || 'Service not available in this area',
      coords: { latitude, longitude },
      mobile,
    });
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
        <LinearGradient colors={['#1D2438', '#141826']} style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={colors.white} />
          </TouchableOpacity>
          <Text style={styles.eyebrow}>{mode === 'addAddress' ? 'New address' : 'Step 3 of 3'}</Text>
          <Text style={styles.title}>{mode === 'addAddress' ? 'Add address' : 'Delivery details'}</Text>
          <Text style={styles.subtitle}>{mode === 'addAddress' ? 'Save this location for faster checkout.' : 'Add your details so we can deliver to the right place.'}</Text>
        </LinearGradient>

        <View style={styles.body}>
          <View style={styles.card}>
            <View style={styles.locationSummary}>
              <View style={styles.locationIcon}><Ionicons name="location" size={18} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.locationLabel}>Selected location</Text>
                <Text style={styles.locationText} numberOfLines={2}>{formattedAddress || `${Number(latitude).toFixed(5)}, ${Number(longitude).toFixed(5)}`}</Text>
              </View>
              <TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.changeText}>Change</Text></TouchableOpacity>
            </View>

            {mode !== 'addAddress' ? <Field label="Full name *" value={name} onChangeText={setName} placeholder="Your name" colors={colors} /> : null}
            {mode !== 'addAddress' ? <Field label="Mobile number" value={mobile || ''} editable={false} colors={colors} /> : null}
            <Field label="Address label" value={label} onChangeText={setLabel} placeholder="Home / Work / Other" colors={colors} />
            <Field label="House / Flat / Floor" value={houseNumber} onChangeText={setHouseNumber} placeholder="e.g. Flat 302, Block A" colors={colors} />
            <Field label="Area / Street / Address *" value={addressLine} onChangeText={setAddressLine} placeholder="Street, area, colony" colors={colors} multiline />
            <Field label="Landmark (optional)" value={landmark} onChangeText={setLandmark} placeholder="Near temple, school, etc." colors={colors} />
            <Field label="Pincode (optional)" value={pinCode} onChangeText={(v) => setPinCode(v.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit pincode" colors={colors} keyboardType="number-pad" />

            {(error || saveError) ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={colors.error} />
                <Text style={styles.errorText}>{error || saveError}</Text>
              </View>
            ) : null}

            <Button
              title={busy ? 'Saving...' : (mode === 'addAddress' ? 'Save address' : 'Save & continue')}
              onPress={handleSubmit}
              loading={busy}
              disabled={busy}
              size="full"
              style={{ marginTop: 8 }}
            />
          </View>

          <Text style={styles.note}>Your location is used to confirm service availability and delivery.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, colors, multiline, style, ...props }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontSize: SIZES.xs, fontWeight: '700', color: colors.textMid, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.6 }}>{label}</Text>
      <TextInput
        {...props}
        placeholderTextColor={colors.textLight}
        multiline={multiline}
        style={[{
          borderWidth: 1.5,
          borderColor: colors.border,
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: multiline ? 12 : 14,
          minHeight: multiline ? 72 : undefined,
          fontSize: SIZES.base,
          color: colors.text,
          backgroundColor: props.editable === false ? colors.surfaceAlt : colors.inputBg,
          textAlignVertical: multiline ? 'top' : 'center',
        }, style]}
      />
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 20, paddingBottom: 44 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  eyebrow: { fontSize: SIZES.xs, fontWeight: '700', color: colors.primary, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 8 },
  title: { fontSize: 30, fontWeight: '800', color: colors.white, marginBottom: 6 },
  subtitle: { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.72)', lineHeight: 20 },
  body: { flex: 1, marginTop: -24, paddingHorizontal: 20, paddingBottom: 32 },
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: colors.border, ...SHADOWS.md },
  locationSummary: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: colors.primarySoft, borderRadius: 14, padding: 12, marginBottom: 18 },
  locationIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  locationLabel: { fontSize: SIZES.xs, fontWeight: '700', color: colors.textMid, marginBottom: 2 },
  locationText: { fontSize: SIZES.sm, color: colors.text, lineHeight: 18 },
  changeText: { fontSize: SIZES.xs, fontWeight: '700', color: colors.primary, paddingTop: 2 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.error + '12', padding: 12, borderRadius: 12, marginBottom: 12 },
  errorText: { flex: 1, fontSize: SIZES.sm, color: colors.error },
  note: { fontSize: SIZES.xs, color: colors.textLight, textAlign: 'center', marginTop: 16, lineHeight: 18 },
});