import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../utils/theme';
import { SIZES, SHADOWS } from '../../constants/theme';
import Button from '../../components/common/Button';
import MapLocationPicker from '../../components/common/MapLocationPicker';
import { showPopup } from '../../components/common/Popup';

const INITIAL_LOCATION = {
  latitude: 17.4933,
  longitude: 78.3915,
};

export default function LocationSetupScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const { mobile, otp, name, mode, returnTo, makeDefault } = route.params || {};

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
      showPopup('Location required', 'Please select your current location on the map.');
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
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>{mode === 'addAddress' ? 'NEW ADDRESS' : 'STEP 2 OF 3'}</Text>
          <Text style={styles.title} numberOfLines={1}>{mode === 'addAddress' ? 'Pick address location' : 'Confirm your location'}</Text>
        </View>
      </View>

      <View style={styles.mapContainer}>
        <MapLocationPicker
          initialLat={pin.latitude}
          initialLng={pin.longitude}
          onLocationSelect={handleLocationSelect}
        />
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]}>
        <Text style={styles.hint}>Search a place or drag the pin to your exact location</Text>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { width: 30, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  eyebrow: { fontSize: 10, fontWeight: '900', color: colors.primary, letterSpacing: 1, marginBottom: 2 },
  title: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  mapContainer: { flex: 1 },
  bottom: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  hint: { fontSize: SIZES.xs, color: colors.textLight, marginBottom: 10, fontWeight: '600' },
  addressCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: colors.surface, borderRadius: 12, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  addressIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  addressLabel: { fontSize: 10, fontWeight: '800', color: colors.textLight, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 3 },
  addressValue: { fontSize: SIZES.sm, color: colors.text, lineHeight: 19, fontWeight: '700' },
});
