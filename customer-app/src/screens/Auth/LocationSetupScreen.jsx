import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../utils/theme';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import Button from '../../components/common/Button';
import MapLocationPicker from '../../components/common/MapLocationPicker';

const INITIAL_LOCATION = {
  latitude: 17.4933,
  longitude: 78.3915,
};

export default function LocationSetupScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const { mobile, otp, name, mode, returnTo, makeDefault } = route.params || {};

  const [loading, setLoading] = useState(false);
  const [addressText, setAddressText] = useState('');
  const [pin, setPin] = useState(INITIAL_LOCATION);

  const handleLocationSelect = async (coords, formatted, opts) => {
    setPin(coords);
    if (formatted || opts?.skipReverse) {
      if (formatted) setAddressText(formatted);
      return;
    }
    try {
      const res = await Location.reverseGeocodeAsync(coords);
      const a = res?.[0];
      if (a) {
        const parts = [a.name, a.street, a.district, a.city || a.subregion, a.region, a.postalCode]
          .filter(Boolean)
          .map((s) => String(s).trim())
          .filter((s, i, arr) => s && arr.indexOf(s) === i);
        setAddressText(parts.join(', '));
      }
    } catch {
      // Silent fail
    }
  };

  const handleContinue = () => {
    if (!pin?.latitude || !pin?.longitude) {
      Alert.alert('Location required', 'Please select your current location on the map.');
      return;
    }
    navigation.navigate('AddressDetails', {
      mobile,
      otp,
      name,
      latitude: pin.latitude,
      longitude: pin.longitude,
      formattedAddress: addressText,
      mode: mode || 'login',
      returnTo: returnTo || null,
      makeDefault: !!makeDefault,
    });
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#1D2438', '#141826']} style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </TouchableOpacity>
        <Text style={styles.eyebrow}>{mode === 'addAddress' ? 'New address' : 'Step 2 of 3'}</Text>
        <Text style={styles.title}>{mode === 'addAddress' ? 'Pick address location' : 'Confirm your location'}</Text>
        <Text style={styles.subtitle}>Search a place or drag the marker to select your exact location</Text>
      </LinearGradient>

      <View style={styles.mapContainer}>
        <MapLocationPicker
          initialLat={pin.latitude}
          initialLng={pin.longitude}
          onLocationSelect={handleLocationSelect}
        />
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.addressCard}>
          <View style={styles.addressIcon}>
            <Ionicons name="location" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.addressLabel}>Selected location</Text>
            <Text style={styles.addressValue} numberOfLines={2}>
              {addressText || `${pin.latitude.toFixed(5)}, ${pin.longitude.toFixed(5)}`}
            </Text>
          </View>
        </View>

        <Button
          title="Confirm location & continue"
          onPress={handleContinue}
          disabled={!pin}
          size="full"
        />
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  eyebrow: { fontSize: SIZES.xs, fontWeight: '700', color: colors.primary, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 8 },
  title: { fontSize: 28, fontWeight: '800', color: colors.white, marginBottom: 6 },
  subtitle: { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.72)', lineHeight: 20 },
  mapContainer: { flex: 1 },
  bottom: { padding: 16, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  addressCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  addressIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  addressLabel: { fontSize: SIZES.xs, fontWeight: '700', color: colors.textMid, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  addressValue: { fontSize: SIZES.sm, color: colors.text, lineHeight: 20, fontWeight: '500' },
});
