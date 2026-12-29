import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { useDispatch, useSelector } from 'react-redux';
import { groupAPI, partnerAPI } from '../../services/api';
import { refreshPartnerProfile } from '../../store/slices/authSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { formatDistance } from '../../utils/route';
import { openOrderInGoogleMaps } from '../../utils/googleMaps';
import { usePartnerLocationPublisher } from '../../services/usePartnerLocationPublisher';
import { Ionicons } from '@expo/vector-icons';

// Calculate distance between two coordinates (Haversine formula) -> meters
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // meters
};

export default function DeliveryMapScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { partner } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const [group, setGroup] = useState(route.params?.group || null);
  const [pickup, setPickup] = useState(null);
  const [myLocation, setMyLoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionOrderId, setActionOrderId] = useState(null);
  const insets = useSafeAreaInsets();

  const orders = group?.orderIds || [];

  const sortedOrders = useMemo(() => {
    const list = [...orders].filter((o) => o?.deliveryLocation?.coordinates?.length >= 2);
    if (!myLocation) return list;
    return list.sort((a, b) => {
      const aC = a.deliveryLocation.coordinates;
      const bC = b.deliveryLocation.coordinates;
      return calculateDistance(myLocation.latitude, myLocation.longitude, aC[1], aC[0])
        - calculateDistance(myLocation.latitude, myLocation.longitude, bC[1], bC[0]);
    });
  }, [orders, myLocation]);

  const pendingOrders = sortedOrders.filter((o) => o.status !== 'delivered');
  const deliveredOrders = sortedOrders.filter((o) => o.status === 'delivered');
  const activeOrder = pendingOrders[0] || null;

  // Publish partner live GPS so customers can see location + ETA
  usePartnerLocationPublisher(group?._id, !!group && pendingOrders.length > 0);

  useEffect(() => {
    let cancelled = false;
    let watchSub = null;

    const loadGroup = async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const me = await partnerAPI.getMe();
        const fresh = me.data.data || {};
        const activeGroupId = fresh.activeGroupId;
        if (activeGroupId !== partner?.activeGroupId) dispatch(refreshPartnerProfile());
        const bu = fresh.businessUnit;
        const pickupPoint = bu?.lat != null && bu?.lng != null
          ? { latitude: bu.lat, longitude: bu.lng, label: bu.name || 'Pickup Point' }
          : null;
        if (!cancelled) setPickup(pickupPoint);

        if (!activeGroupId) {
          if (!cancelled) setGroup(null);
        } else {
          const r = await groupAPI.get(activeGroupId);
          if (!cancelled) setGroup(r.data.data);
        }
      } catch (e) {
        if (!cancelled) {
          setGroup(null);
          setError(e?.message || 'Could not load map');
        }
      }
      if (!cancelled && !silent) setLoading(false);
    };

    const watchLocation = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted' || cancelled) return;
      watchSub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 },
        (loc) => { if (!cancelled) setMyLoc(loc.coords); }
      );
    };

    loadGroup();
    watchLocation();
    return () => { cancelled = true; watchSub?.remove?.(); };
  }, [dispatch, partner?.activeGroupId]);

  // refresh when coming back from OrderDetails
  useEffect(() => {
    const unsub = navigation.addListener('focus', async () => {
      if (!group?._id) return;
      try {
        const r = await groupAPI.get(group._id);
        setGroup(r.data.data);
      } catch {}
    });
    return unsub;
  }, [navigation, group?._id]);

  const handleStart = async (order) => {
    if (!order) return;
    setActionOrderId(order._id);
    console.log('[DeliveryMap] Start single order -> Google Maps', order._id);
    await openOrderInGoogleMaps(order);
    setActionOrderId(null);
  };

  if (loading && !group) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading your map...</Text>
      </View>
    );
  }

  if (!group) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <View style={styles.emptyIconWrap}>
          <Ionicons name="map-outline" size={36} color={colors.primary} />
        </View>
        <Text style={styles.noGroupText}>No Active Group</Text>
        <Text style={styles.noGroupSub}>Claim a group from the Groups tab to start delivering.</Text>
        <TouchableOpacity style={styles.claimBtn} onPress={() => navigation.navigate('Groups')}>
          <Ionicons name="list-outline" size={18} color={colors.white} style={{ marginRight: 8 }} />
          <Text style={styles.claimBtnText}>View Available Groups</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const allDone = pendingOrders.length === 0;

  return (
    <View style={styles.container}>
      {/* Purple delivery canvas */}
      <LinearGradient
        colors={[colors.primary, colors.primaryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.mapArea}
      >
        <View style={styles.bgContent}>
          <View style={styles.bgIconWrap}>
            <Ionicons name="bicycle-outline" size={46} color="#FFFFFF" />
          </View>
          <Text style={styles.bgText}>Delivery in Progress</Text>
          <Text style={styles.bgSub}>{pickup?.label || 'Curry4U'} · Follow the stops below</Text>
        </View>
      </LinearGradient>

      <View style={[styles.topBar, { top: insets.top + 8 }]}>
        <View style={styles.topIcon}>
          <Ionicons name="navigate" size={18} color={colors.white} />
        </View>
        <View style={styles.topInfo}>
          <Text style={styles.topKicker}>ACTIVE DELIVERY</Text>
          <Text style={styles.topGroupId}>Group #{String(group._id || '').slice(-6).toUpperCase()}</Text>
          <Text style={styles.topCount}>
            {allDone ? 'All delivered ✅' : `Next: Stop ${deliveredOrders.length + 1} of ${sortedOrders.length} · ${pendingOrders.length} left`}
          </Text>
        </View>
      </View>

      <View style={[styles.listPanel, { maxHeight: 400, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.listHeader}>
          <View>
            <Text style={styles.listTitle}>Delivery Stops</Text>
            <Text style={styles.listSub}>Tap Start for turn-by-turn directions</Text>
          </View>
          <View style={styles.listCount}>
            <Text style={styles.listCountText}>{pendingOrders.length} left</Text>
          </View>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <FlatList
          data={sortedOrders}
          keyExtractor={(o, i) => o._id || String(i)}
          contentContainerStyle={{ padding: 14, paddingTop: 12 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => {
            const coords = item?.deliveryLocation?.coordinates;
            const distance = myLocation && coords?.length >= 2
              ? calculateDistance(myLocation.latitude, myLocation.longitude, coords[1], coords[0])
              : null;
            const isDelivered = item.status === 'delivered';
            const isActive = activeOrder?._id === item._id;

            return (
              <View style={[styles.listRow, isDelivered && styles.listRowDelivered, isActive && styles.listRowActive]}>
                <View style={styles.rowTop}>
                  <View style={[styles.listNum, { backgroundColor: isDelivered ? colors.successSoft : isActive ? colors.primary : colors.primarySoft }]}>
                    <Text style={[styles.listNumText, { color: isDelivered ? colors.success : colors.white }]}>
                      {isDelivered ? '✓' : index + 1}
                    </Text>
                  </View>
                  <View style={styles.listInfo}>
                    <Text style={styles.rowKicker}>STOP {index + 1} · #{String(item._id || '').slice(-6).toUpperCase()}</Text>
                    <Text style={styles.listCustomer} numberOfLines={1}>{item.customerId?.name || 'Customer'}</Text>
                  </View>
                  {distance !== null && !isDelivered && (
                    <View style={styles.distancePill}>
                      <Ionicons name="navigate-outline" size={11} color={colors.primary} />
                      <Text style={styles.distanceValue}>{formatDistance(distance)}</Text>
                    </View>
                  )}
                </View>

                <View style={styles.addressRow}>
                  <Ionicons name="location-outline" size={13} color={colors.primary} />
                  <Text style={styles.listOrderId} numberOfLines={2}>{item.deliveryLocation?.addressLabel || 'Delivery point'}</Text>
                </View>

                {/* Highlighted items */}
                {item.items?.length > 0 && (
                  <View style={styles.itemsBox}>
                    {(item.items || []).slice(0, 3).map((it, idx) => (
                      <View key={idx} style={styles.itemChip}>
                        <View style={styles.itemQty}><Text style={styles.itemQtyText}>×{it.quantity || 1}</Text></View>
                        <Text style={styles.itemName} numberOfLines={1}>{it.name || 'Item'}</Text>
                        <Text style={styles.itemPrice}>₹{Number(it.price || 0) * Number(it.quantity || 1)}</Text>
                      </View>
                    ))}
                    {item.items.length > 3 && <Text style={styles.moreText}>+{item.items.length - 3} more items</Text>}
                  </View>
                )}

                <View style={styles.rowBottom}>
                  <Text style={[styles.statusText, { color: isDelivered ? colors.success : colors.primary }]}>
                    {isDelivered ? 'Delivered / Completed' : isActive ? 'NEXT STOP' : 'Ready to start'}
                  </Text>
                  <View style={styles.rowActions}>
                    {isDelivered ? (
                      <View style={styles.doneBadge}><Text style={styles.doneBadgeText}>Done</Text></View>
                    ) : (
                      <>
                        <TouchableOpacity style={styles.deliverBtn} onPress={() => navigation.navigate('OrderDetails', { order: item, group })}>
                          <Text style={styles.deliverBtnText}>Open</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.startBtn, actionOrderId === item._id && { opacity: 0.6 }]} disabled={actionOrderId === item._id} onPress={() => handleStart(item)}>
                          <Ionicons name="navigate" size={14} color={colors.white} />
                          <Text style={styles.startBtnText}>Start</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </View>
              </View>
            );
          }}
        />
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EAEFF7' },
  center: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  mapArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bgContent: { alignItems: 'center', gap: 10, marginTop: -110 },
  bgIconWrap: { width: 92, height: 92, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  bgText: { fontSize: SIZES.xl, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.2 },
  bgSub: { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.82)', fontWeight: '600' },
  loadingText: { fontSize: SIZES.base, color: colors.textMid, fontWeight: '600', marginTop: 12 },
  emptyIconWrap: { width: 74, height: 74, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: '#CFC6E6', alignItems: 'center', justifyContent: 'center', ...SHADOWS.md, marginBottom: 16 },
  noGroupText: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text, marginBottom: 8 },
  noGroupSub: { fontSize: SIZES.base, color: colors.textMid, textAlign: 'center', marginBottom: 24 },
  claimBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: RADIUS.xl, paddingHorizontal: 24, paddingVertical: 14, ...SHADOWS.md },
  claimBtnText: { color: colors.white, fontWeight: '900', fontSize: SIZES.base },

  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 14, borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.lg },
  topIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  topInfo: { flex: 1 },
  topKicker: { fontSize: 9, fontWeight: '900', color: colors.primary, letterSpacing: 1, marginBottom: 2 },
  topGroupId: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, marginBottom: 2 },
  topCount: { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '700' },

  listPanel: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#EAEFF7', borderTopLeftRadius: RADIUS.xxl, borderTopRightRadius: RADIUS.xxl, borderTopWidth: 1, borderTopColor: '#CFC6E6', ...SHADOWS.lg },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surface, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#CFC6E6', borderTopLeftRadius: RADIUS.xxl, borderTopRightRadius: RADIUS.xxl },
  listTitle: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text },
  listSub: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600', marginTop: 2 },
  listCount: { backgroundColor: colors.primarySoft, paddingHorizontal: 11, paddingVertical: 6, borderRadius: RADIUS.full, borderWidth: 1, borderColor: '#DCD5EE' },
  listCountText: { fontSize: SIZES.xs, fontWeight: '900', color: colors.primary },
  errorText: { color: colors.error, fontSize: SIZES.xs, marginHorizontal: 14, marginTop: 8, fontWeight: '700' },
  listRow: { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 13, marginBottom: 12, borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.md },
  listRowDelivered: { opacity: 0.8 },
  listRowActive: { borderColor: colors.primary, borderWidth: 2 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  listNum: { width: 34, height: 34, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center' },
  listNumText: { fontWeight: '900', fontSize: SIZES.base },
  listInfo: { flex: 1 },
  rowKicker: { fontSize: 9, fontWeight: '900', color: colors.textLight, letterSpacing: 0.8, marginBottom: 2 },
  listCustomer: { fontSize: SIZES.base, fontWeight: '900', color: colors.text },
  distancePill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primarySoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, borderWidth: 1, borderColor: '#DCD5EE' },
  distanceValue: { fontSize: 10, fontWeight: '900', color: colors.primary },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 9 },
  listOrderId: { flex: 1, fontSize: SIZES.xs, color: colors.textMid, fontWeight: '600' },

  itemsBox: { backgroundColor: '#F4F0FB', borderRadius: 12, padding: 8, marginTop: 10, borderWidth: 1, borderColor: '#DCD5EE' },
  itemChip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 6, marginBottom: 5, borderWidth: 1, borderColor: '#E3DCF2' },
  itemQty: { backgroundColor: colors.primary, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  itemQtyText: { fontSize: 10, fontWeight: '900', color: colors.white },
  itemName: { flex: 1, fontSize: SIZES.xs, fontWeight: '800', color: colors.text },
  itemPrice: { fontSize: SIZES.xs, fontWeight: '900', color: colors.success },
  moreText: { fontSize: 10, fontWeight: '800', color: colors.primary, textAlign: 'center', marginTop: 2 },

  rowBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  statusText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  startBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.primary, paddingHorizontal: 13, paddingVertical: 8, borderRadius: RADIUS.lg, ...SHADOWS.sm },
  startBtnText: { color: colors.white, fontWeight: '900', fontSize: SIZES.xs },
  deliverBtn: { backgroundColor: colors.successSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: '#C9E5CC' },
  deliverBtnText: { color: colors.success, fontWeight: '900', fontSize: SIZES.xs },
  doneBadge: { backgroundColor: colors.successSoft, paddingHorizontal: 11, paddingVertical: 6, borderRadius: RADIUS.full, borderWidth: 1, borderColor: '#C9E5CC' },
  doneBadgeText: { color: colors.success, fontWeight: '900', fontSize: SIZES.xs },
});
