import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { selectCartTotal } from '../../store/slices/cartSlice';
import { placeOrder } from '../../store/slices/orderSlice';
import { COLORS, SIZES, RADIUS, SHADOWS } from '../../constants/theme';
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
  const [useRegistered, setUseRegistered] = useState(true);
  const [locLoading, setLocLoading] = useState(false);

  const handlePlaceOrder = async () => {
    let latitude, longitude;

    if (!useRegistered) {
      setLocLoading(true);
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') { Alert.alert('Permission Denied', 'Location permission needed.'); setLocLoading(false); return; }
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        latitude = loc.coords.latitude;
        longitude = loc.coords.longitude;
      } catch {
        Alert.alert('Error', 'Could not get current location.');
        setLocLoading(false);
        return;
      }
      setLocLoading(false);
    }

    const payload = {
      items: cartItems.map((i) => ({ menuItemId: i.menuItem, quantity: i.quantity })),
      useRegisteredLocation: useRegistered,
      latitude,
      longitude,
    };

    const result = await dispatch(placeOrder(payload));
    if (result.meta.requestStatus === 'fulfilled') {
      navigation.navigate('Payment', { order: result.payload.order });
    } else {
      Alert.alert('Error', result.payload || 'Could not place order');
    }
  };

  return (
    <View style={styles.container}>
      <Header title="Checkout" subtitle="Confirm details before payment" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Delivery location</Text>
          <View style={styles.card}>
            <View style={styles.locationRow}>
              <View style={styles.locationIcon}><Ionicons name="location-outline" size={18} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.locationLabel}>Use registered address</Text>
                <Text style={styles.locationDetail}>
                  {useRegistered
                    ? (customer?.registeredLocation ? 'Your saved delivery location will be used.' : 'Saved location on your account.')
                    : 'We’ll capture your current GPS location.'}
                </Text>
              </View>
              <Switch value={useRegistered} onValueChange={setUseRegistered} thumbColor={colors.white} trackColor={{ true: colors.primary, false: '#D7DBE5' }} />
            </View>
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
          <View style={[styles.billRow, styles.billTotal]}>
            <Text style={styles.billTotalLabel}>Total payable</Text>
            <Text style={styles.billTotalValue}>₹{subtotal}</Text>
          </View>
        </View>

        <View style={styles.noteRow}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.success} />
          <Text style={styles.note}>Secure online payment via Razorpay.</Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.footerMeta}>
          <Text style={styles.footerTotalLabel}>Total</Text>
          <Text style={styles.footerTotal}>₹{subtotal}</Text>
        </View>
        <Button title="Pay securely" onPress={handlePlaceOrder} loading={loading || locLoading} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: SIZES.sm, fontWeight: '800', color: colors.text, marginBottom: 10, letterSpacing: 0.2 },
  card: { backgroundColor: colors.white, borderRadius: 22, padding: 18, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  locationRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  locationIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  locationLabel: { fontSize: SIZES.base, fontWeight: '700', color: colors.text, marginBottom: 4 },
  locationDetail: { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 20, paddingRight: 8 },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, marginBottom: 2, gap: 8, borderBottomWidth: 1, borderBottomColor: '#F1F3F7' },
  itemName: { flex: 1, fontSize: SIZES.base, color: colors.text, fontWeight: '600' },
  itemQty: { fontSize: SIZES.sm, color: colors.textLight, minWidth: 28, textAlign: 'center' },
  itemTotal: { fontSize: SIZES.base, fontWeight: '700', color: colors.text, minWidth: 64, textAlign: 'right' },
  bill: { backgroundColor: colors.white, borderRadius: 22, padding: 20, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm, marginBottom: 14 },
  billTitle: { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginBottom: 12 },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  billLabel: { fontSize: SIZES.sm, color: colors.textMid },
  billValue: { fontSize: SIZES.sm, fontWeight: '700', color: colors.text },
  billTotal: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 14 },
  billTotalLabel: { fontSize: SIZES.md, fontWeight: '800', color: colors.text },
  billTotalValue: { fontSize: SIZES.lg, fontWeight: '800', color: colors.primary },
  noteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 },
  note: { fontSize: SIZES.sm, color: colors.textLight },
  footer: { paddingHorizontal: 20, paddingTop: 14, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 16 },
  footerMeta: { minWidth: 72 },
  footerTotalLabel: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600', marginBottom: 2 },
  footerTotal: { fontSize: SIZES.xl, fontWeight: '800', color: colors.text },
});


