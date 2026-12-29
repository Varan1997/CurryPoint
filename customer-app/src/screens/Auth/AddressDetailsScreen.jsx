import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { verifyOTPAndRegister, clearError, setCustomer } from '../../store/slices/authSlice';
import { customerAPI } from '../../services/api';
import { setItem } from '../../utils/storage';
import { STORAGE_KEYS } from '../../constants';
import { useTheme } from '../../utils/theme';
import { SIZES, SHADOWS } from '../../constants/theme';
import Button from '../../components/common/Button';
import { showPopup } from '../../components/common/Popup';

export default function AddressDetailsScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const { error, otpMeta } = useSelector((s) => s.auth);
  const {
    mobile, otp, name: initialName, latitude, longitude, formattedAddress,
    mode = 'login', returnTo, makeDefault,
  } = route.params || {};

  const [name, setName] = useState(initialName || otpMeta?.customerName || '');
  const [label, setLabel] = useState('Home');
  const [houseNumber, setHouseNumber] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [landmark, setLandmark] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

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
          body: 'Welcome' + (customerName ? ', ' + customerName : '') + '! You are logged in to Curry4U.',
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
      showPopup('Name required', 'Please enter your full name.');
      return;
    }
    if (!addressLine.trim()) {
      showPopup('Address required', 'Please enter your address/area.');
      return;
    }
    if (latitude == null || longitude == null) {
      showPopup('Location missing', 'Please go back and select your location on the map.');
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
        showPopup('Saved', 'Address added successfully.', [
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
        showPopup('OTP issue', `${msg}\n\nPlease check OTP and try again.`, [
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
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" bounces={false}>
        <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>{mode === 'addAddress' ? 'NEW ADDRESS' : 'STEP 3 OF 3'}</Text>
            <Text style={styles.title} numberOfLines={1}>{mode === 'addAddress' ? 'Add address' : 'Delivery details'}</Text>
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.locationSummary}>
            <View style={styles.locationIcon}><Ionicons name="location" size={18} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.locationLabel}>Selected location</Text>
              <Text style={styles.locationText} numberOfLines={2}>{formattedAddress || `${Number(latitude).toFixed(5)}, ${Number(longitude).toFixed(5)}`}</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.changeText}>Change</Text></TouchableOpacity>
          </View>

          <View style={styles.card}>
            {mode !== 'addAddress' ? <Field label="Full name *" value={name} onChangeText={setName} placeholder="Your name" colors={colors} /> : null}
            {mode !== 'addAddress' ? <Field label="Mobile number" value={mobile || ''} editable={false} colors={colors} /> : null}
            <Field label="Address label" value={label} onChangeText={setLabel} placeholder="Home / Work / Other" colors={colors} />
            <Field label="House / Flat / Floor" value={houseNumber} onChangeText={setHouseNumber} placeholder="e.g. Flat 302, Block A" colors={colors} />
            <Field label="Area / Street / Address *" value={addressLine} onChangeText={setAddressLine} placeholder="Street, area, colony" colors={colors} multiline />
            <Field label="Landmark (optional)" value={landmark} onChangeText={setLandmark} placeholder="Near temple, school, etc." colors={colors} />
            <Field label="Pincode (optional)" value={pinCode} onChangeText={(v) => setPinCode(v.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit pincode" colors={colors} keyboardType="number-pad" />

            {(error || saveError) ? (
              <View style={styles.errorBox}>
                <Ionicons name="information-circle-outline" size={16} color={colors.error} />
                <Text style={styles.errorText}>{error || saveError}</Text>
              </View>
            ) : null}

            <Button
              title={saving ? 'Saving...' : (mode === 'addAddress' ? 'Save address' : 'Save & continue')}
              onPress={handleSubmit}
              loading={saving}
              disabled={saving}
              size="full"
              style={{ marginTop: 6 }}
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
      <Text style={{ fontSize: 11, fontWeight: '800', color: colors.textMid, marginBottom: 7, textTransform: 'uppercase', letterSpacing: 0.6 }}>{label}</Text>
      <TextInput
        {...props}
        placeholderTextColor={colors.textLight}
        multiline={multiline}
        style={[{
          borderWidth: 1.5,
          borderColor: colors.border,
          borderRadius: 12,
          paddingHorizontal: 14,
          paddingVertical: multiline ? 11 : 13,
          minHeight: multiline ? 68 : undefined,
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
  scroll: { flexGrow: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { width: 30, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  eyebrow: { fontSize: 10, fontWeight: '900', color: colors.primary, letterSpacing: 1, marginBottom: 2 },
  title: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  body: { padding: 20, paddingBottom: 32 },
  locationSummary: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: colors.primarySoft, borderRadius: 12, padding: 12, marginBottom: 16 },
  locationIcon: { width: 32, height: 32, borderRadius: 9, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  locationLabel: { fontSize: 10, fontWeight: '800', color: colors.textMid, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 3 },
  locationText: { fontSize: SIZES.sm, color: colors.text, lineHeight: 18, fontWeight: '700' },
  changeText: { fontSize: SIZES.xs, fontWeight: '800', color: colors.primary, paddingTop: 3 },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.errorSoft, padding: 11, borderRadius: 10, marginBottom: 12 },
  errorText: { flex: 1, fontSize: SIZES.sm, color: colors.error },
  note: { fontSize: SIZES.xs, color: colors.textLight, textAlign: 'center', marginTop: 16, lineHeight: 18 },
});
