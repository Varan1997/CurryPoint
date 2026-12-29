import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { deliveryAPI, groupAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { openOrderInGoogleMaps } from '../../utils/googleMaps';
import { showPopup } from '../../components/common/Popup';
import { Ionicons } from '@expo/vector-icons';

export default function OrderDetailsScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { order, group } = route.params || {};
  const insets = useSafeAreaInsets();
  const [delivering, setDelivering] = useState(false);
  const [currentOrder, setCurrentOrder] = useState(order);

  useEffect(() => {
    const unsub = navigation.addListener('focus', async () => {
      try {
        const r = await deliveryAPI.getOrder(currentOrder._id);
        setCurrentOrder(r.data.data);
      } catch {}
    });
    return unsub;
  }, [navigation, currentOrder?._id]);

  const handleCall = async () => {
    const raw = currentOrder?.customerId?.mobile
      || currentOrder?.customerId?.phone
      || currentOrder?.customerPhone;
    if (!raw) {
      showPopup('Number unavailable', 'Customer phone number is not available for this order.', null, { tone: 'warning' });
      return;
    }
    const digits = String(raw).replace(/[^\d]/g, '');
    const phone = digits.startsWith('91') && digits.length === 12
      ? `+${digits}`
      : `+91${digits.replace(/^0/, '')}`;
    const telUrl = `tel:${phone}`;
    try {
      const supported = await Linking.canOpenURL(telUrl);
      if (!supported) {
        showPopup('Cannot open dialer', 'This device does not support phone calls.', null, { tone: 'warning' });
        return;
      }
      await Linking.openURL(telUrl);
    } catch (err) {
      console.warn('Dialer open failed:', err?.message || err);
      showPopup('Cannot open dialer', 'Please try again.', null, { tone: 'warning' });
    }
  };

  const handleUploadProof = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') { showPopup('Permission needed', 'Camera permission is required for delivery photo proof.', null, { tone: 'warning' }); return; }

    const result = await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: false });
    if (result.canceled) return;

    const { status: locStatus } = await Location.requestForegroundPermissionsAsync();
    if (locStatus !== 'granted') { showPopup('Permission needed', 'Location permission is required for delivery proof.', null, { tone: 'warning' }); return; }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });

    setDelivering(true);
    try {
      const formData = new FormData();
      formData.append('photo', { uri: result.assets[0].uri, type: 'image/jpeg', name: `delivery_${currentOrder._id}.jpg` });
      formData.append('gpsLat', String(loc.coords.latitude));
      formData.append('gpsLng', String(loc.coords.longitude));

      const r = await deliveryAPI.markDelivered(currentOrder._id, formData);
      const msg = r.data?.message || 'Proof saved. Waiting for customer to confirm receipt.';
      showPopup('Proof saved', msg, [
        {
          text: 'OK',
          onPress: async () => {
            try {
              const gr = await groupAPI.get(group?._id);
              navigation.navigate('MainTabs', { screen: 'Map', params: { group: gr.data.data } });
            } catch {
              navigation.goBack();
            }
          },
        },
      ]);
    } catch (err) {
      console.warn('Mark delivered failed:', err?.message || err);
    }
    setDelivering(false);
  };

  const o = currentOrder || {};
  const isDelivered = o.status === 'delivered';
  const customerName = o.customerId?.name || 'Customer';
  const address = o.deliveryLocation?.addressLabel || 'Address not available';
  const coords = o.deliveryLocation?.coordinates;
  const items = o.items || [];
  const total = o.totalAmount ?? items.reduce((s, it) => s + (Number(it.price || 0) * Number(it.quantity || 1)), 0);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Order Details</Text>
          <Text style={styles.subtitle}>#{String(o._id || '').slice(-8).toUpperCase()}</Text>
        </View>
        <View style={[styles.statusPill, { backgroundColor: isDelivered ? `${colors.success}18` : `${colors.primary}18` }]}>
          <View style={[styles.statusDot, { backgroundColor: isDelivered ? colors.success : colors.primary }]} />
          <Text style={[styles.statusPillText, { color: isDelivered ? colors.success : colors.primary }]}>
            {isDelivered ? 'Delivered' : 'Out for delivery'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconWrap, { backgroundColor: `${colors.primary}15` }]}>
              <Ionicons name="person" size={18} color={colors.primary} />
            </View>
            <Text style={styles.cardTitle}>Customer</Text>
          </View>
          <Text style={styles.customerName}>{customerName}</Text>
          <Text style={styles.muted}>
            {currentOrder?.customerId?.mobile
              ? `+91 ${String(currentOrder.customerId.mobile).replace(/^(\+91|91|0)/, '')} · Tap to call directly`
              : 'Tap Call customer to open your phone dialer'}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconWrap, { backgroundColor: `${colors.info}15` }]}>
              <Ionicons name="location" size={18} color={colors.info} />
            </View>
            <Text style={styles.cardTitle}>Delivery address</Text>
          </View>
          <Text style={styles.address}>{address}</Text>
          {coords?.length >= 2 && (
            <Text style={styles.coordsSmall}>{coords[1].toFixed(5)}, {coords[0].toFixed(5)}</Text>
          )}
          {!isDelivered && (
            <TouchableOpacity style={styles.navBtn} onPress={() => openOrderInGoogleMaps(o)}>
              <Ionicons name="navigate" size={16} color={colors.primary} />
              <Text style={styles.navBtnText}>Navigate in Google Maps</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconWrap, { backgroundColor: `${colors.warning}15` }]}>
              <Ionicons name="bag-handle" size={18} color={colors.warning} />
            </View>
            <Text style={styles.cardTitle}>Order items</Text>
            <Text style={styles.itemsCount}>{items.length} item{items.length === 1 ? '' : 's'}</Text>
          </View>

          {items.length === 0 ? (
            <Text style={styles.muted}>No items found for this order.</Text>
          ) : (
            <View style={styles.itemsBox}>
              {items.map((item, i) => (
                <View key={i} style={[styles.itemRow, i === items.length - 1 && { marginBottom: 0 }]}>
                  <View style={styles.qtyBadge}><Text style={styles.qtyText}>×{item.quantity || 1}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName} numberOfLines={2}>{item.name || 'Item'}</Text>
                    {item.price != null && <Text style={styles.itemPrice}>₹{item.price} each</Text>}
                  </View>
                  <Text style={styles.itemTotal}>₹{Number(item.price || 0) * Number(item.quantity || 1)}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total amount</Text>
            <Text style={styles.totalValue}>₹{total}</Text>
          </View>
        </View>

        {!isDelivered && (
          <View style={styles.actions}>
            <TouchableOpacity style={styles.callBtn} onPress={handleCall} disabled={delivering}>
              <Ionicons name="call" size={18} color={colors.white} />
              <Text style={styles.callBtnText}>Call customer</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.deliverBtn} onPress={handleUploadProof} disabled={delivering}>
              {delivering ? <ActivityIndicator color={colors.white} /> : <Ionicons name="camera" size={20} color={colors.white} />}
              <Text style={styles.deliverBtnText}>{delivering ? 'Submitting proof...' : 'Take photo proof'}</Text>
            </TouchableOpacity>

            <Text style={styles.proofNote}>Hand over the order, then take photo/GPS proof. The order becomes Delivered only after the customer taps "Taken" in their app.</Text>
          </View>
        )}

        {isDelivered && (
          <View style={styles.deliveredCard}>
            <Ionicons name="checkmark-circle" size={28} color={colors.success} />
            <View style={{ flex: 1 }}>
              <Text style={styles.deliveredTitle}>Order delivered</Text>
              <Text style={styles.deliveredSub}>Customer confirmed "Taken". This stop is completed.</Text>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  back: { width: 40, height: 40, borderRadius: RADIUS.full, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  title: { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2, fontWeight: '600' },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: RADIUS.full },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusPillText: { fontSize: SIZES.xs, fontWeight: '800' },
  content: { padding: 16, gap: 12 },
  card: { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 16, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  iconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: SIZES.sm, fontWeight: '800', color: colors.text, flex: 1 },
  customerName: { fontSize: SIZES.lg, fontWeight: '800', color: colors.text, marginBottom: 4 },
  muted: { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 20 },
  address: { fontSize: SIZES.base, color: colors.text, lineHeight: 22, fontWeight: '500' },
  coordsSmall: { fontSize: SIZES.xs, color: colors.textMuted, marginTop: 8 },
  navBtn: { marginTop: 14, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: `${colors.primary}12`, paddingHorizontal: 14, paddingVertical: 10, borderRadius: RADIUS.lg },
  navBtnText: { color: colors.primary, fontWeight: '800', fontSize: SIZES.sm },
  itemsCount: { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '700' },
  itemsBox: { backgroundColor: '#F4F0FB', borderRadius: RADIUS.lg, padding: 8, borderWidth: 1, borderColor: '#DCD5EE' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: RADIUS.md, padding: 10, marginBottom: 6, borderWidth: 1, borderColor: '#E3DCF2' },
  qtyBadge: { minWidth: 34, paddingHorizontal: 8, paddingVertical: 6, borderRadius: RADIUS.sm, backgroundColor: colors.primary, alignItems: 'center' },
  qtyText: { fontSize: SIZES.xs, fontWeight: '900', color: colors.white },
  itemName: { fontSize: SIZES.base, fontWeight: '900', color: colors.text },
  itemPrice: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2 },
  itemTotal: { fontSize: SIZES.base, fontWeight: '900', color: colors.success },
  totalRow: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { fontSize: SIZES.base, fontWeight: '700', color: colors.textMid },
  totalValue: { fontSize: SIZES.xl, fontWeight: '900', color: colors.primary },
  actions: { gap: 12, marginTop: 4 },
  callBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.info, borderRadius: RADIUS.xl, padding: 16 },
  callBtnText: { color: colors.white, fontWeight: '800', fontSize: SIZES.base },
  deliverBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.success, borderRadius: RADIUS.xl, padding: 16, ...SHADOWS.sm },
  deliverBtnText: { color: colors.white, fontWeight: '800', fontSize: SIZES.base },
  proofNote: { fontSize: SIZES.xs, color: colors.textMid, lineHeight: 18, textAlign: 'center', paddingHorizontal: 8 },
  deliveredCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: `${colors.success}12`, borderRadius: RADIUS.xl, padding: 16, borderWidth: 1, borderColor: `${colors.success}30` },
  deliveredTitle: { fontSize: SIZES.base, fontWeight: '800', color: colors.success },
  deliveredSub: { fontSize: SIZES.sm, color: colors.textMid, marginTop: 2, lineHeight: 20 },
});
