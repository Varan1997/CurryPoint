import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { selectCartTotal } from '../../store/slices/cartSlice';
import { placeOrder } from '../../store/slices/orderSlice';
import { SIZES, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import Header from '../../components/common/Header';
import Button from '../../components/common/Button';
import VegBadge from '../../components/common/VegBadge';

// Swiggy-style clean checkout: flat white sections, crisp radio rows, hairline bill.
export default function CheckoutScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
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
      <Header title="Checkout" subtitle="Confirm delivery & pay securely" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Delivery address</Text>
            <TouchableOpacity onPress={() => navigation.navigate('LocationSetup', { mode: 'addAddress', returnTo: 'Checkout', makeDefault: addresses.length === 0 })}>
              <Text style={styles.addLink}>+ Add new</Text>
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
                <Text style={styles.locationDetail}>Capture your current location for this order.</Text>
              </View>
              <Ionicons name="navigate-outline" size={18} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Order summary</Text>
          <View style={styles.card}>
            {cartItems.map((item, idx) => (
              <View key={item.menuItem} style={[styles.itemRow, idx === cartItems.length - 1 && { borderBottomWidth: 0, paddingBottom: 0 }]}>
                <VegBadge isVeg={item.isVeg} size={13} />
                <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.itemQty}>x{item.quantity}</Text>
                <Text style={styles.itemTotal}>₹{item.price * item.quantity}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.bill}>
          <Text style={styles.sectionLabel}>BILL DETAILS</Text>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Item total</Text>
            <Text style={styles.billValue}>₹{subtotal}</Text>
          </View>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Delivery</Text>
            <Text style={[styles.billValue, { color: colors.success }]}>As applicable</Text>
          </View>
          <View style={styles.billTotal}>
            <Text style={styles.billTotalLabel}>Total payable</Text>
            <Text style={styles.billTotalValue}>₹{subtotal}</Text>
          </View>
        </View>

        <View style={styles.noteRow}>
          <Ionicons name="shield-checkmark-outline" size={15} color={colors.textLight} />
          <Text style={styles.note}>Secure payments powered by Razorpay</Text>
        </View>
      </ScrollView>

      <View style={styles.footerWrap}>
        {inlineError ? <Text style={styles.inlineError}>{inlineError}</Text> : null}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>
          <View style={styles.footerMeta}>
            <Text style={styles.footerTotalLabel}>Total</Text>
            <Text style={styles.footerTotal}>₹{subtotal}</Text>
          </View>
          <Button title="Place order & pay" onPress={handlePlaceOrder} loading={loading || locLoading} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 8 },
  sectionLabel: { fontSize: 10, fontWeight: '900', color: colors.textLight, letterSpacing: 1 },
  content: { paddingHorizontal: 0, paddingTop: 4 },
  section: { marginBottom: 20 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingHorizontal: 16 },
  sectionLabel: { fontSize: 10, fontWeight: '900', color: colors.textLight, letterSpacing: 1, marginBottom: 8, paddingHorizontal: 16 },
  sectionTitle: { fontSize: SIZES.md, fontWeight: '900', color: colors.text, letterSpacing: -0.2 },
  addLink: { fontSize: SIZES.xs, fontWeight: '900', color: colors.primary },
  card: { backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, marginHorizontal: 16, paddingHorizontal: 14, ...SHADOWS.sm },
  addrRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 14 },
  addrRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  currentRow: { borderTopWidth: 1, borderTopColor: colors.border },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  radioActive: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  locationLabel: { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginBottom: 4 },
  locationDetail: { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 19, paddingRight: 8 },
  defaultTag: { fontSize: 10, fontWeight: '800', color: colors.primary, backgroundColor: colors.primarySoft, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4, gap: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  itemName: { flex: 1, fontSize: SIZES.base, color: colors.text, fontWeight: '700' },
  itemQty: { fontSize: SIZES.sm, color: colors.textLight, minWidth: 28, textAlign: 'center' },
  itemTotal: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, minWidth: 50, textAlign: 'right' },
  bill: { paddingTop: 14, paddingHorizontal: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, marginBottom: 14 },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9 },
  billLabel: { fontSize: SIZES.sm, color: colors.textMid },
  billValue: { fontSize: SIZES.sm, fontWeight: '800', color: colors.text },
  billTotal: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: colors.border, marginTop: 6, paddingVertical: 15 },
  billTotalLabel: { fontSize: SIZES.md, fontWeight: '900', color: colors.text },
  billTotalValue: { fontSize: SIZES.lg, fontWeight: '900', color: colors.primary },
  noteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 6 },
  note: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600' },
  footerWrap: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  inlineError: { paddingHorizontal: 20, paddingTop: 9, fontSize: SIZES.xs, color: colors.error, textAlign: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 14, flexDirection: 'row', alignItems: 'center', gap: 16 },
  footerMeta: { minWidth: 72 },
  footerTotalLabel: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '700', marginBottom: 2 },
  footerTotal: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text },
});
