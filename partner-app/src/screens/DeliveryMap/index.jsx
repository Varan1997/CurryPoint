import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { useDispatch, useSelector } from 'react-redux';
import { groupAPI, partnerAPI, deliveryAPI } from '../../services/api';
import { refreshPartnerProfile } from '../../store/slices/authSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { formatDistance } from '../../utils/route';
import { openOrderInGoogleMaps } from '../../utils/googleMaps';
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
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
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

  const handleDelivered = async (order) => {
    if (!order) return;
    Alert.alert('Mark delivered?', `Order #${String(order._id).slice(-6).toUpperCase()} delivered?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delivered',
        onPress: async () => {
          setActionOrderId(order._id);
          try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') throw new Error('Location permission required');
            const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
            const formData = new FormData();
            // backend expects photo file; create tiny placeholder marker file not available here.
            // Use image picker flow in OrderDetails for photo proof. Here we guide partner.
            navigation.navigate('OrderDetails', { order, group });
          } catch (e) {
            Alert.alert('Need photo proof', 'Delivered mark cheyyadaniki photo proof kavali. Order details open chestunna.', [
              { text: 'OK', onPress: () => navigation.navigate('OrderDetails', { order, group }) }
            ]);
          }
          setActionOrderId(null);
        },
      },
    ]);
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
        <Ionicons name="map-outline" size={56} color={colors.border} />
        <Text style={styles.noGroupText}>No Active Group</Text>
        <Text style={styles.noGroupSub}>Claim a group from the Groups tab to start delivering.</Text>
        <TouchableOpacity style={styles.claimBtn} onPress={() => navigation.navigate('Groups')}>
          <Text style={styles.claimBtnText}>View Available Groups</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const allDone = pendingOrders.length === 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Background - gradient with delivery icon */}
      <LinearGradient
        colors={['#1a1a2e', '#16213e', '#0f3460']}
        style={styles.mapArea}
      >
        <View style={styles.bgContent}>
          <Text style={styles.bgIcon}>??</Text>
          <Text style={styles.bgText}>Delivery in Progress</Text>
        </View>
      </LinearGradient>

      <View style={[styles.topBar, { top: insets.top + 8 }]}>
        <View style={styles.topInfo}>
          <Text style={styles.topGroupId}>Group #{String(group._id || '').slice(-6).toUpperCase()}</Text>
          <Text style={styles.topCount}>
            {allDone ? 'All delivered ?' : `Next: Stop ${deliveredOrders.length + 1} of ${sortedOrders.length} · ${pendingOrders.length} left`}
          </Text>
        </View>
      </View>

      <View style={[styles.listPanel, { maxHeight: 360, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>Deliveries</Text>
          <Text style={styles.listCount}>{pendingOrders.length} left</Text>
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        <FlatList
          data={sortedOrders}
          keyExtractor={(o, i) => o._id || String(i)}
          renderItem={({ item, index }) => {
            const coords = item?.deliveryLocation?.coordinates;
            const distance = myLocation && coords?.length >= 2
              ? calculateDistance(myLocation.latitude, myLocation.longitude, coords[1], coords[0])
              : null;
            const isDelivered = item.status === 'delivered';
                            const isActive = activeOrder?._id === item._id;

                return (
              <View style={[styles.listRow, isDelivered && styles.listRowDelivered, isActive && styles.listRowActive]}>
                <View style={[styles.listNum, { backgroundColor: isDelivered ? `${colors.success}20` : isActive ? `${colors.primary}20` : `${colors.textMuted}20` }]}>
                  <Text style={[styles.listNumText, { color: isDelivered ? colors.success : colors.primary }]}>
                    {isDelivered ? '?' : index + 1}
                  </Text>
                </View>

                <View style={styles.listInfo}>
                  <Text style={styles.listCustomer} numberOfLines={1}>{item.customerId?.name || 'Customer'}</Text>
                  <Text style={styles.listOrderId} numberOfLines={1}>#{String(item._id || '').slice(-6).toUpperCase()} · {item.deliveryLocation?.addressLabel || 'Delivery point'}</Text>
                  {distance !== null && !isDelivered && (
                    <Text style={styles.distanceValue}>{formatDistance(distance)} from you</Text>
                  )}
                  <Text style={[styles.statusText, { color: isDelivered ? colors.success : colors.primary }]}>
                    {isDelivered ? 'Delivered / Completed' : 'Ready to start'}
                  </Text>
                </View>

                <View style={styles.listRight}>
                  {isDelivered ? (
                    <View style={styles.doneBadge}><Text style={styles.doneBadgeText}>Done</Text></View>
                  ) : (
                    <View style={{ gap: 8 }}>
                      <TouchableOpacity style={[styles.startBtn, actionOrderId === item._id && { opacity: 0.6 }]} disabled={actionOrderId === item._id} onPress={() => handleStart(item)}>
                        <Ionicons name="navigate" size={14} color={colors.white} />
                        <Text style={styles.startBtnText}>Start</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.deliverBtn} onPress={() => navigation.navigate('OrderDetails', { order: item, group })}>
                        <Text style={styles.deliverBtnText}>Open</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </View>
            );
          }}
        />
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  mapArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bgContent: { alignItems: 'center', gap: 12 },
  bgIcon: { fontSize: 72 },
  bgText: { fontSize: SIZES.lg, fontWeight: '800', color: 'rgba(255,255,255,0.6)', letterSpacing: 1 },
  loadingText: { fontSize: SIZES.base, color: colors.textMid, fontWeight: '600', marginTop: 12 },
  noGroupText: { fontSize: SIZES.xl, fontWeight: '800', color: colors.text, marginBottom: 8 },
  noGroupSub: { fontSize: SIZES.base, color: colors.textMid, textAlign: 'center', marginBottom: 24 },
  claimBtn: { backgroundColor: colors.primary, borderRadius: RADIUS.xl, paddingHorizontal: 24, paddingVertical: 14 },
  claimBtnText: { color: colors.white, fontWeight: '700', fontSize: SIZES.base },
  markerIcon: { width: 44, height: 44, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.white, ...SHADOWS.md },
  markerText: { color: colors.white, fontWeight: '800', fontSize: 16 },
  topBar: { position: 'absolute', left: 16, right: 16, backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 16, ...SHADOWS.md },
  topInfo: { flex: 1 },
  topGroupId: { fontSize: SIZES.lg, fontWeight: '800', color: colors.text, marginBottom: 4 },
  topCount: { fontSize: SIZES.sm, color: colors.textMid },
  listPanel: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.surface, borderTopLeftRadius: RADIUS.xxl, borderTopRightRadius: RADIUS.xxl, padding: 16, ...SHADOWS.lg },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  listTitle: { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  listCount: { fontSize: SIZES.sm, fontWeight: '700', color: colors.primary, backgroundColor: `${colors.primary}20`, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.full },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12, backgroundColor: colors.background, borderRadius: RADIUS.lg, marginBottom: 8 },
  listRowDelivered: { opacity: 0.72 },
  listRowActive: { borderWidth: 1.5, borderColor: colors.primary },
  listNum: { width: 36, height: 36, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center' },
  listNumText: { fontWeight: '800', fontSize: SIZES.base },
  listInfo: { flex: 1 },
  listCustomer: { fontSize: SIZES.sm, fontWeight: '800', color: colors.text, marginBottom: 2 },
  listOrderId: { fontSize: SIZES.xs, color: colors.textMid, marginBottom: 2 },
  distanceValue: { fontSize: SIZES.xs, color: colors.warning, fontWeight: '700', marginBottom: 2 },
  statusText: { fontSize: SIZES.xs, fontWeight: '700' },
  listRight: { alignItems: 'flex-end' },
  startBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.lg },
  startBtnText: { color: colors.white, fontWeight: '800', fontSize: SIZES.xs },
  deliverBtn: { backgroundColor: colors.successSoft, paddingHorizontal: 10, paddingVertical: 8, borderRadius: RADIUS.lg },
  deliverBtnText: { color: colors.success, fontWeight: '800', fontSize: SIZES.xs },
  doneBadge: { backgroundColor: `${colors.success}20`, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full },
  doneBadgeText: { color: colors.success, fontWeight: '800', fontSize: SIZES.xs },
  lockBadge: { backgroundColor: `${colors.textMuted}20`, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full },
  lockBadgeText: { color: colors.textMuted, fontWeight: '800', fontSize: SIZES.xs },
  errorText: { color: colors.error, fontSize: SIZES.xs, marginBottom: 8 },
});




