import React, { useCallback, useEffect, useState } from 'react';
import * as Location from 'expo-location';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { groupAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  if ([lat1, lon1, lat2, lon2].some((v) => typeof v !== 'number' || Number.isNaN(v))) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
    + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180)
    * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const formatDistance = (km) => {
  if (km == null) return null;
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
};

const ORDER_META = {
  pending_payment:  { label: 'Pending payment', color: 'warning' },
  confirmed:        { label: 'Confirmed',        color: 'info' },
  grouped:          { label: 'Preparing',        color: 'primary' },
  out_for_delivery: { label: 'Out for delivery', color: 'primary' },
  delivered:        { label: 'Delivered',        color: 'success' },
  returned:         { label: 'Returned',         color: 'error' },
  cancelled:        { label: 'Cancelled',        color: 'error' },
};

const GROUP_LABELS = {
  available: 'Available',
  claimed: 'Claimed',
  in_progress: 'In progress',
  completed: 'Completed',
  returned_available: 'Returned group',
  returned_claimed: 'Returned group',
  returned_completed: 'Returned completed',
};

export default function GroupDetailsScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { groupId } = route.params;
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const loadedOnceRef = React.useRef(false);
  const [myLocation, setMyLocation] = useState(null);
  const insets = useSafeAreaInsets();

  useFocusEffect(useCallback(() => { loadGroupDetails(); }, [groupId]));

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        const status = perm.status === 'granted' ? perm.status : (await Location.requestForegroundPermissionsAsync()).status;
        if (status !== 'granted') return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (mounted) setMyLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      } catch {}
    })();
    return () => { mounted = false; };
  }, []);

  const loadGroupDetails = async () => {
    try {
      if (!loadedOnceRef.current) setLoading(true);
      const response = await groupAPI.get(groupId);
      setGroup(response.data.data);
      loadedOnceRef.current = true;
    } catch (err) {
      console.warn('Load group details failed:', err?.message || err);
      if (!loadedOnceRef.current) navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => {
    loadGroupDetails();
  }, [groupId]));

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!group) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>Group not found</Text>
      </View>
    );
  }

  const orderList = group.orderIds || [];
  const totalValue = orderList.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
  const deliveredCount = orderList.filter((o) => o.status === 'delivered').length;
  const statusLabel = GROUP_LABELS[group.status] || String(group.status || '').replace(/_/g, ' ');

  const handleStart = (order) => {
    const focusOrderId = order?._id || null;
    if (order?.status === 'delivered') return;
    console.log('[GroupDetails] Start -> DeliveryMap', group?._id, group?.status, 'focusOrderId', focusOrderId || null);
    navigation.navigate('DeliveryMap', { group, focusOrderId });
  };

  return (
    <View style={styles.container}>
      {/* App bar */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Group Details</Text>
          <Text style={styles.headerSub}>Group #{String(groupId).slice(-6).toUpperCase()} · {statusLabel}</Text>
        </View>
        <View style={styles.headerIcon}>
          <Ionicons name="layers-outline" size={20} color={colors.primary} />
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {/* Purple summary hero */}
        <LinearGradient colors={[colors.primary, colors.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroKicker}>DELIVERY GROUP</Text>
              <Text style={styles.heroTitle}>#{String(groupId).slice(-6).toUpperCase()}</Text>
              <Text style={styles.heroSub}>{group.businessUnit?.name || 'Curry4U'}</Text>
            </View>
            <View style={styles.heroIconWrap}>
              <Ionicons name="bicycle-outline" size={24} color="#FFFFFF" />
            </View>
          </View>
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatVal}>{orderList.length}</Text>
              <Text style={styles.heroStatLbl}>ORDERS</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatVal}>₹{totalValue}</Text>
              <Text style={styles.heroStatLbl}>TOTAL VALUE</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatVal}>{deliveredCount}/{orderList.length}</Text>
              <Text style={styles.heroStatLbl}>DELIVERED</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Orders section */}
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>ORDERS IN GROUP</Text>
          <View style={styles.sectionCount}>
            <Text style={styles.sectionCountText}>{orderList.length} order{orderList.length === 1 ? '' : 's'}</Text>
          </View>
        </View>

        {orderList.length > 0 ? orderList.map((order, index) => {
          const coords = order?.deliveryLocation?.coordinates;
          const distance = (myLocation && coords?.length >= 2)
            ? calculateDistance(myLocation.latitude, myLocation.longitude, Number(coords[1]), Number(coords[0]))
            : null;
          const distanceLabel = formatDistance(distance);
          const isDelivered = order?.status === 'delivered';
          const isCancelled = order?.status === 'cancelled';
          const isReturned = String(order?.status || '').includes('returned');
          const statusLabel = isDelivered ? 'Completed' : isCancelled ? 'Cancelled' : isReturned ? 'Returned' : 'Pending';
          const statusColor = isDelivered ? colors.success : (isCancelled || isReturned) ? colors.error : colors.warning;
          return (
            <TouchableOpacity
              key={order._id || index}
              style={[styles.orderCard, isDelivered && styles.orderCardDone]}
              activeOpacity={isDelivered ? 1 : 0.88}
              disabled={isDelivered}
              onPress={() => { if (!isDelivered) handleStart(order); }}
            >
              <View style={styles.orderRow}>
                <View style={[styles.stopBadge, isDelivered && { backgroundColor: '#EAF7EC', borderColor: '#CFE8D3' }]}>
                  {isDelivered ? <Ionicons name="checkmark" size={18} color={colors.success} /> : <Text style={styles.stopBadgeText}>{index + 1}</Text>}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.orderKicker}>ORDER</Text>
                  <TouchableOpacity
                    activeOpacity={isDelivered ? 1 : 0.7}
                    disabled={isDelivered}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 10 }}
                    onPress={(e) => { e?.stopPropagation?.(); if (!isDelivered) handleStart(order); }}
                  >
                    <Text style={[styles.orderNumber, isDelivered && { color: colors.textMid }]}>Order #{String(order._id || '').slice(-6).toUpperCase()}</Text>
                  </TouchableOpacity>
                  <View style={styles.statusRow}>
                    <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                    <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
                  </View>
                </View>
                <View style={styles.rightWrap}>
                  {distanceLabel ? (
                    <View style={styles.distancePill}>
                      <Ionicons name="navigate-outline" size={12} color={colors.primary} />
                      <Text style={styles.distanceText}>{distanceLabel}</Text>
                    </View>
                  ) : null}
                  {isDelivered ? (
                    <View style={styles.donePill}><Text style={styles.donePillText}>Taken</Text></View>
                  ) : (
                    <Ionicons name="chevron-forward" size={20} color={colors.primary} />
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }) : (
          <View style={styles.emptyCard}>
            <Ionicons name="receipt-outline" size={30} color={colors.primary} />
            <Text style={styles.emptyText}>No orders in this group</Text>
          </View>
        )}

        <View style={{ height: 8 }} />
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EAEFF7' },
  centerContent: { justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: SIZES.lg, color: colors.textMid, fontWeight: '700' },

  header: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#CFC6E6', ...SHADOWS.sm },
  backBtn: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  headerText: { flex: 1 },
  headerTitle: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  headerSub: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '700', marginTop: 2 },
  headerIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },

  content: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },

  hero: { borderRadius: 20, padding: 18, marginBottom: 18, ...SHADOWS.lg },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 18 },
  heroKicker: { fontSize: 9, fontWeight: '900', color: 'rgba(255,255,255,0.75)', letterSpacing: 1.2, marginBottom: 6 },
  heroTitle: { fontSize: 28, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.6, marginBottom: 4 },
  heroSub: { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  heroIconWrap: { width: 44, height: 44, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  heroStats: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 14, paddingVertical: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  heroStat: { flex: 1, alignItems: 'center' },
  heroStatVal: { fontSize: SIZES.xl, fontWeight: '900', color: '#FFFFFF' },
  heroStatLbl: { fontSize: 9, fontWeight: '800', color: 'rgba(255,255,255,0.78)', letterSpacing: 0.8, marginTop: 3 },
  heroDivider: { width: 1, height: 32, backgroundColor: 'rgba(255,255,255,0.28)' },

  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 2, marginBottom: 12 },
  sectionTitle: { fontSize: 11, fontWeight: '900', color: colors.primary, letterSpacing: 1 },
  sectionCount: { backgroundColor: colors.surface, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4, borderWidth: 1, borderColor: '#CFC6E6' },
  sectionCountText: { fontSize: 10, fontWeight: '800', color: colors.primary },

  orderCard: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.sm },
  orderCardDone: { opacity: 0.92 },
  donePill: { backgroundColor: '#EAF7EC', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: '#CFE8D3' },
  donePillText: { fontSize: 10, fontWeight: '900', color: colors.success },
  orderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rightWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  distancePill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primarySoft, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: '#DCD5EE' },
  distanceText: { fontSize: 10, fontWeight: '900', color: colors.primary },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statusText: { fontSize: 10, fontWeight: '800' },
  stopBadge: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#DCD5EE' },
  stopBadgeText: { fontSize: SIZES.sm, fontWeight: '900', color: colors.primary },
  orderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 12 },
  orderKicker: { fontSize: 9, fontWeight: '900', color: colors.textLight, letterSpacing: 1, marginBottom: 3 },
  orderNumber: { fontSize: SIZES.base, fontWeight: '900', color: colors.text },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusBadgeText: { fontSize: 10, fontWeight: '800' },

  itemsBox: { backgroundColor: '#F4F0FB', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#DCD5EE', marginBottom: 12 },
  itemsBoxLabel: { fontSize: 9, fontWeight: '900', color: colors.primary, letterSpacing: 0.9, marginBottom: 8 },
  itemChip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 8, marginBottom: 6, borderWidth: 1, borderColor: '#E3DCF2' },
  itemQty: { backgroundColor: colors.primary, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  itemQtyText: { fontSize: 10, fontWeight: '900', color: colors.white },
  itemName: { flex: 1, fontSize: SIZES.sm, fontWeight: '800', color: colors.text },
  itemPrice: { fontSize: SIZES.sm, fontWeight: '900', color: colors.success },

  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 7 },
  infoText: { flex: 1, fontSize: SIZES.sm, color: colors.textMid, fontWeight: '600' },
  orderBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 11, marginTop: 4, borderTopWidth: 1, borderTopColor: colors.border },
  orderTotalLabel: { fontSize: 10, fontWeight: '800', color: colors.textLight, textTransform: 'uppercase', letterSpacing: 0.5 },
  orderTotal: { fontSize: SIZES.lg, fontWeight: '900', color: colors.primary },

  emptyCard: { backgroundColor: colors.surface, borderRadius: 18, padding: 30, alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.md },
  emptyText: { fontSize: SIZES.base, fontWeight: '800', color: colors.textMid },
  cardActions: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardActionHint: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardActionHintText: { fontSize: SIZES.xs, color: colors.primary, fontWeight: '800' },

  actionBar: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: '#CFC6E6', ...SHADOWS.sm },
  primaryBtn: { backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 15, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', ...SHADOWS.md },
  primaryBtnText: { color: colors.white, fontWeight: '900', fontSize: SIZES.base },
});
