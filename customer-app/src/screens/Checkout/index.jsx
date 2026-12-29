import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { selectCartTotal } from '../../store/slices/cartSlice';
import { placeOrder } from '../../store/slices/orderSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import Header from '../../components/common/Header';
import Button from '../../components/common/Button';
import VegBadge from '../../components/common/VegBadge';

export default function CheckoutScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const { customer } = useSelector((s) => s.auth);
  const cartItems = useSelector((s) => s.cart.items);
  const subtotal = useSelector(selectCartTotal);
  const { loading } = useSelector((s) => s.order);
  const addresses = useMemo(() => Array.isArray(customer?.addresses) ? customer.addresses : [], [customer]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [useCurrentLocation, setUseCurrentLocation] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [inlineError, setInlineError] = useState('');

  useEffect(() => {
    if (useCurrentLocation) return;
    if (selectedAddressId && addresses.some((a) => String(a._id) === String(selectedAddressId))) return;
    const def = addresses.find((a) => a.isDefault) || addresses[0];
    if (def?._id) setSelectedAddressId(String(def._id));
  }, [addresses, selectedAddressId, useCurrentLocation]);

  const selectedAddress = addresses.find((a) => String(a._id) === String(selectedAddressId));
  const selectedLabel = selectedAddress
    ? ([selectedAddress.houseNumber, selectedAddress.addressLine, selectedAddress.landmark].filter(Boolean).join(', ') || selectedAddress.formattedAddress || selectedAddress.label || 'Saved address')
    : (customer?.formattedAddress || [customer?.houseNumber, customer?.addressLine].filter(Boolean).join(', ') || 'Saved address');

  const handlePlaceOrder = async () => {
    setInlineError('');
    let latitude, longitude;

    if (useCurrentLocation) {
      setLocLoading(true);
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') { setInlineError('Location permission is needed to use your current location.'); setLocLoading(false); return; }
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        latitude = loc.coords.latitude;
        longitude = loc.coords.longitude;
      } catch (e) {
        console.warn('Current location failed:', e?.message || e);
        setInlineError('Could not get your location. Please try again.');
        setLocLoading(false);
        return;
      }
      setLocLoading(false);
    }

    const payload = {
      items: cartItems.map((i) => ({ menuItemId: i.menuItem, quantity: i.quantity })),
      useRegisteredLocation: !useCurrentLocation && !selectedAddressId,
      addressId: !useCurrentLocation ? selectedAddressId : undefined,
      latitude,
      longitude,
    };

    const result = await dispatch(placeOrder(payload));
    if (result.meta.requestStatus === 'fulfilled') {
      navigation.navigate('Payment', { order: result.payload.order });
    } else {
      console.warn('Place order failed:', result.payload);
      setInlineError(typeof result.payload === 'string' && result.payload ? result.payload : 'Could not place order. Please try again.');
    }
  };

  return (
    <View style={styles.container}>
      <Header title="Checkout" subtitle="Almost there — confirm your order" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={isDark ? [colors.surface, colors.surfaceAlt] : ['#1F2937', '#374151']} style={styles.heroCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroKicker}>Secure checkout</Text>
            <Text style={styles.heroTitle}>Your hot meal is one step away.</Text>
            <Text style={styles.heroSub}>Confirm delivery details and pay safely.</Text>
          </View>
          <View style={styles.heroIcon}><Ionicons name="shield-checkmark" size={24} color="#FECACA" /></View>
        </LinearGradient>

        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Delivery location</Text>
            <TouchableOpacity onPress={() => navigation.navigate('LocationSetup', { mode: 'addAddress', returnTo: 'Checkout', makeDefault: addresses.length === 0 })}>
              <Text style={styles.addLink}>+ Add address</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            {addresses.length > 0 ? addresses.map((a, idx) => {
              const selected = !useCurrentLocation && String(selectedAddressId) === String(a._id);
              const aCoords = a?.location?.coordinates || [];
              const aText = [a.houseNumber, a.addressLine, a.landmark].filter(Boolean).join(', ') || a.formattedAddress || (aCoords.length === 2 ? `${Number(aCoords[1]).toFixed(5)}, ${Number(aCoords[0]).toFixed(5)}` : 'Saved address');
              return (
                <TouchableOpacity
                  key={String(a._id || idx)}
                  style={[styles.addrRow, idx !== addresses.length - 1 && styles.addrRowBorder]}
                  onPress={() => { setUseCurrentLocation(false); setSelectedAddressId(String(a._id)); }}
                  activeOpacity={0.8}
                >
                  <View style={[styles.radio, selected && styles.radioActive]}>
                    {selected ? <View style={styles.radioDot} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={styles.locationLabel}>{a.label || `Address ${idx + 1}`}</Text>
                      {a.isDefault ? <Text style={styles.defaultTag}>Default</Text> : null}
                    </View>
                    <Text style={styles.locationDetail}>{aText}</Text>
                  </View>
                </TouchableOpacity>
              );
            }) : (
              <View style={styles.addrRow}>
                <View style={[styles.radio, !useCurrentLocation && styles.radioActive]}>{!useCurrentLocation ? <View style={styles.radioDot} /> : null}</View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.locationLabel}>Saved address</Text>
                  <Text style={styles.locationDetail}>{selectedLabel}</Text>
                </View>
              </View>
            )}

            <TouchableOpacity style={[styles.addrRow, styles.currentRow]} onPress={() => setUseCurrentLocation((v) => !v)} activeOpacity={0.8}>
              <View style={[styles.radio, useCurrentLocation && styles.radioActive]}>{useCurrentLocation ? <View style={styles.radioDot} /> : null}</View>
              <View style={{ flex: 1 }}>
                <Text style={styles.locationLabel}>Use current GPS location</Text>
                <Text style={styles.locationDetail}>We’ll capture your current location for this order.</Text>
              </View>
              <Ionicons name="navigate-outline" size={18} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Order summary</Text>
          <View style={styles.card}>
            {cartItems.map((item, idx) => (
              <View key={item.menuItem} style={[styles.itemRow, idx === cartItems.length - 1 && { borderBottomWidth: 0, paddingBottom: 0, marginBottom: 0 }]}>
                <VegBadge isVeg={item.isVeg} size={14} />
                <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.itemQty}>x{item.quantity}</Text>
                <Text style={styles.itemTotal}>₹{item.price * item.quantity}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.bill}>
          <Text style={styles.billTitle}>Payment summary</Text>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Item total</Text>
            <Text style={styles.billValue}>₹{subtotal}</Text>
          </View>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Delivery</Text>
            <Text style={[styles.billValue, { color: colors.success }]}>As applicable</Text>
          </View>
          <View style={[styles.billRow, styles.billTotal]}>
            <Text style={styles.billTotalLabel}>Total payable</Text>
            <Text style={styles.billTotalValue}>₹{subtotal}</Text>
          </View>
        </View>

        <View style={styles.noteRow}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.success} />
          <Text style={styles.note}>Payments are secure and powered by Razorpay.</Text>
        </View>
      </ScrollView>

      <View style={[styles.footerWrap, { paddingBottom: insets.bottom + 16 }]}>
        {inlineError ? <Text style={styles.inlineError}>{inlineError}</Text> : null}
        <View style={styles.footer}>
          <View style={styles.footerMeta}>
            <Text style={styles.footerTotalLabel}>Total</Text>
            <Text style={styles.footerTotal}>₹{subtotal}</Text>
          </View>
          <Button title="Pay securely" onPress={handlePlaceOrder} loading={loading || locLoading} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20 },
  heroCard: { borderRadius: 24, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20, ...SHADOWS.md },
  heroKicker: { color: '#FCA5A5', fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 },
  heroTitle: { color: colors.white, fontSize: 22, fontWeight: '900', lineHeight: 28, marginBottom: 6 },
  heroSub: { color: 'rgba(255,255,255,0.76)', fontSize: SIZES.sm, lineHeight: 20 },
  heroIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  section: { marginBottom: 20 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: SIZES.md, fontWeight: '900', color: colors.text, letterSpacing: -0.2 },
  addLink: { fontSize: SIZES.xs, fontWeight: '800', color: colors.primary },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 18, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  addrRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 4 },
  addrRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 12, marginBottom: 12 },
  currentRow: { paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  radioActive: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  locationLabel: { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginBottom: 4 },
  locationDetail: { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 20, paddingRight: 8 },
  defaultTag: { fontSize: 10, fontWeight: '800', color: colors.primary, backgroundColor: colors.primarySoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, marginBottom: 2, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  itemName: { flex: 1, fontSize: SIZES.base, color: colors.text, fontWeight: '700' },
  itemQty: { fontSize: SIZES.sm, color: colors.textLight, minWidth: 28, textAlign: 'center' },
  itemTotal: { fontSize: SIZES.base, fontWeight: '800', color: colors.text, minWidth: 64, textAlign: 'right' },
  bill: { backgroundColor: colors.surface, borderRadius: 22, padding: 20, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm, marginBottom: 14 },
  billTitle: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginBottom: 12 },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  billLabel: { fontSize: SIZES.sm, color: colors.textMid },
  billValue: { fontSize: SIZES.sm, fontWeight: '700', color: colors.text },
  billTotal: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 14 },
  billTotalLabel: { fontSize: SIZES.md, fontWeight: '900', color: colors.text },
  billTotalValue: { fontSize: SIZES.lg, fontWeight: '900', color: colors.primary },
  noteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 },
  note: { fontSize: SIZES.sm, color: colors.textLight },
  footerWrap: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  inlineError: { paddingHorizontal: 20, paddingTop: 10, fontSize: SIZES.xs, color: colors.error, textAlign: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 14, flexDirection: 'row', alignItems: 'center', gap: 16 },
  footerMeta: { minWidth: 72 },
  footerTotalLabel: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600', marginBottom: 2 },
  footerTotal: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text },
});
