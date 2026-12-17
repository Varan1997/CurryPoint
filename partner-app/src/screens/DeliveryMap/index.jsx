import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator, Linking, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline } from 'react-native-maps';
import * as Location from 'expo-location';
import { useDispatch, useSelector } from 'react-redux';
import { groupAPI, partnerAPI } from '../../services/api';
import { refreshPartnerProfile } from '../../store/slices/authSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { fetchRoute, formatDistance, formatDuration } from '../../utils/route';
import { Ionicons } from '@expo/vector-icons';

// Calculate distance between two coordinates (Haversine formula)
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export default function DeliveryMapScreen({ navigation, route }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { partner } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const [group, setGroup] = useState(route.params?.group || null);
  const [pickup, setPickup] = useState(null); // {latitude, longitude, label}
  const [myLocation, setMyLoc] = useState(null);
  const [showList, setShowList] = useState(false);
  const [loading, setLoading] = useState(true);
  const [routeData, setRouteData] = useState(null);
  const [error, setError] = useState(null);
  const [sortByDistance, setSortByDistance] = useState(true);
  const mapRef = useRef(null);
  const insets = useSafeAreaInsets();

  const orders = group?.orderIds || [];

  // Sort orders by distance
  const sortedOrders = useMemo(() => {
    if (!myLocation || !sortByDistance) return orders;
    
    return [...orders].sort((a, b) => {
      const aCoords = a?.deliveryLocation?.coordinates;
      const bCoords = b?.deliveryLocation?.coordinates;
      if (!aCoords?.length || !bCoords?.length) return 0;
      
      const distA = calculateDistance(myLocation.latitude, myLocation.longitude, aCoords[1], aCoords[0]);
      const distB = calculateDistance(myLocation.latitude, myLocation.longitude, bCoords[1], bCoords[0]);
      return distA - distB;
    });
  }, [orders, myLocation, sortByDistance]);

  const coordinates = useMemo(() => {
    const points = [];
    const fp = group?.foodPoint?.location?.coordinates;
    if (fp?.length >= 2) {
      points.push({ latitude: fp[1], longitude: fp[0] });
    } else if (pickup) {
      points.push({ latitude: pickup.latitude, longitude: pickup.longitude });
    }
    sortedOrders.forEach((order) => {
      const c = order?.deliveryLocation?.coordinates;
      if (c?.length >= 2) {
        points.push({ latitude: c[1], longitude: c[0] });
      }
    });
    return points;
  }, [group, pickup, sortedOrders]);

  const mapCoordinates = useMemo(() => {
    const points = [...coordinates];
    if (myLocation) {
      points.push({ latitude: myLocation.latitude, longitude: myLocation.longitude });
    }
    return points;
  }, [coordinates, myLocation]);

  useEffect(() => {
    let cancelled = false;
    if (coordinates.length < 2) {
      setRouteData(null);
      return;
    }
    fetchRoute(coordinates).then((r) => { console.log('[Map] route', r?.distance, r?.coordinates?.length, r?.fallback); if (!cancelled) setRouteData(r); });
    return () => { cancelled = true; };
  }, [coordinates]);

  useEffect(() => {
    let cancelled = false;
    let watchSub = null;

    const loadGroup = async () => {
      setLoading(true);
      setError(null);
      try {
        const me = await partnerAPI.getMe();
        const fresh = me.data.data || {};
        const activeGroupId = fresh.activeGroupId;
        if (activeGroupId !== partner?.activeGroupId) dispatch(refreshPartnerProfile());

        // Pickup fallback: group foodPoint -> partner businessUnit coords.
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
      if (!cancelled) setLoading(false);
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

    return () => {
      cancelled = true;
      watchSub?.remove?.();
    };
  }, [dispatch, partner?.activeGroupId]);

  useEffect(() => {
    if (!group || mapCoordinates.length === 0) return;
    const timer = setTimeout(() => {
      if (mapCoordinates.length === 1) {
        mapRef.current?.animateToRegion(
          { ...mapCoordinates[0], latitudeDelta: 0.02, longitudeDelta: 0.02 },
          600
        );
      } else {
        mapRef.current?.fitToCoordinates(mapCoordinates, {
          edgePadding: { top: 100, right: 50, bottom: 260, left: 50 },
          animated: true,
        });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [group, mapCoordinates]);

  if (loading && !group) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading your deliveries…</Text>
      </View>
    );
  }

  if (!group) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.noGroupEmoji}>🗺️</Text>
        <Text style={styles.noGroupText}>No Active Group</Text>
        <Text style={styles.noGroupSub}>{error || 'Claim a delivery group first to see your map.'}</Text>
        <TouchableOpacity style={styles.claimBtn} onPress={() => navigation.navigate('Groups')}>
          <Text style={styles.claimBtnText}>View Available Groups</Text>
        </TouchableOpacity>
      </View>
    );
  }
  const pendingOrders = sortedOrders.filter((o) => o.status === 'out_for_delivery');

  const initialRegion = coordinates.length
    ? { latitude: coordinates[0].latitude, longitude: coordinates[0].longitude, latitudeDelta: 0.04, longitudeDelta: 0.04 }
    : myLocation
      ? { latitude: myLocation.latitude, longitude: myLocation.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }
      : { latitude: 17.4947, longitude: 78.3996, latitudeDelta: 0.05, longitudeDelta: 0.05 };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {routeData && (
          <Polyline
            coordinates={routeData.coordinates}
            strokeColor={colors.primary}
            strokeWidth={5}
            lineCap="round"
            lineJoin="round"
          />
        )}

        {coordinates.length > 0 && (
          <Marker
            coordinate={coordinates[0]}
            title={group.foodPoint?.name || pickup?.label || partner?.businessUnit?.name || 'Pickup'}
            pinColor={colors.primary}
          >
            <View style={[styles.markerIcon, { backgroundColor: colors.primary }]}>
              <Ionicons name="restaurant" size={16} color={colors.white} />
            </View>
          </Marker>
        )}

        {sortedOrders.map((order, i) => {
          const coords = order?.deliveryLocation?.coordinates;
          if (!coords?.length || coords.length < 2) return null;
          const isDelivered = order.status === 'delivered';
          
          return (
            <Marker
              key={order._id || i}
              coordinate={{ latitude: coords[1], longitude: coords[0] }}
              title={`Order #${(order._id || '').slice(-6).toUpperCase()}`}
              pinColor={isDelivered ? colors.success : colors.info}
              onPress={() => navigation.navigate('OrderDetails', { order, group })}
            >
              <View style={[styles.markerIcon, { backgroundColor: isDelivered ? colors.success : colors.info }]}>
                <Text style={styles.markerText}>{i + 1}</Text>
              </View>
            </Marker>
          );
        })}
      </MapView>

      <View style={[styles.topBar, { top: insets.top + 8 }]}>
        <View style={styles.topInfo}>
          <Text style={styles.topGroupId}>Group #{String(group._id || '').slice(-6).toUpperCase()}</Text>
          <Text style={styles.topCount}>📦 {pendingOrders.length} / {sortedOrders.length} left</Text>
          {routeData && (
            <Text style={styles.routeText}>{`🚗 ${formatDistance(routeData.distance)}`}{routeData.duration ? ` · ${formatDuration(routeData.duration)}` : ''}{routeData.fallback ? ' · offline' : ''}</Text>
          )}
        </View>
        <View style={styles.topRight}>
          <TouchableOpacity style={styles.listToggle} onPress={() => setShowList(!showList)}>
            <Ionicons name={showList ? 'map-outline' : 'list-outline'} size={22} color={colors.white} />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity 
        style={[styles.sortBtn, { right: 16, top: insets.top + 100 }]}
        onPress={() => setSortByDistance(!sortByDistance)}
      >
        <Ionicons name={sortByDistance ? 'swap-vertical' : 'swap-horizontal'} size={16} color={colors.text} />
        <Text style={styles.sortBtnText}>{sortByDistance ? 'By Distance' : 'By Order'}</Text>
      </TouchableOpacity>


      {showList && (
        <View style={[styles.listPanel, { maxHeight: 350, paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.listHeader}>
            <Text style={styles.listTitle}>Delivery List</Text>
            <Text style={styles.listCount}>{pendingOrders.length} left</Text>
          </View>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          <FlatList
            data={sortedOrders}
            keyExtractor={(o, i) => o._id || String(i)}
            scrollEnabled
            renderItem={({ item, index }) => {
              const coords = item?.deliveryLocation?.coordinates;
              const distance = myLocation && coords?.length >= 2
                ? calculateDistance(myLocation.latitude, myLocation.longitude, coords[1], coords[0])
                : null;
              const isDelivered = item.status === 'delivered';
              const openNavigation = () => {
                if (!coords?.length) return;
                const lat = coords[1];
                const lng = coords[0];
                const url = Platform.select({
                  ios: `maps:0,0?q=${lat},${lng}`,
                  android: `geo:0,0?q=${lat},${lng}(Delivery)`,
                  default: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
                });
                Linking.openURL(url).catch(() => {
                  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
                });
              };

              return (
                <TouchableOpacity
                  style={[styles.listRow, isDelivered && styles.listRowDelivered]}
                  onPress={() => navigation.navigate('OrderDetails', { order: item, group })}
                  activeOpacity={0.7}
                >
                  <View style={[styles.listNum, { backgroundColor: isDelivered ? `${colors.success}20` : `${colors.primary}20` }]}>
                    <Text style={[styles.listNumText, { color: isDelivered ? colors.success : colors.primary }]}>{index + 1}</Text>
                  </View>

                  <View style={styles.listInfo}>
                    <Text style={styles.listOrderId}>Order #{(item._id || '').slice(-6).toUpperCase()}</Text>
                    <Text style={styles.listCustomer}>{item.customerId?.name || 'Customer'}</Text>
                    {distance != null && (
                      <View style={styles.distanceRow}>
                        <Ionicons name="location-outline" size={12} color={colors.textMid} />
                        <Text style={styles.distanceValue}>{distance.toFixed(1)} km</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.listRight}>
                    <Text style={styles.listAmount}>₹{item.totalAmount}</Text>
                    {isDelivered ? (
                      <Text style={styles.deliveredBadge}>✓</Text>
                    ) : (
                      <TouchableOpacity style={styles.navBtn} onPress={openNavigation}>
                        <Ionicons name="navigate" size={14} color={colors.info} />
                      </TouchableOpacity>
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  map: { flex: 1 },
  noGroupEmoji: { fontSize: 56, marginBottom: 16 },
  noGroupText: { fontSize: SIZES.xl, fontWeight: '800', color: colors.text, marginBottom: 8 },
  noGroupSub: { fontSize: SIZES.base, color: colors.textMid, textAlign: 'center', marginBottom: 24 },
  loadingText: { fontSize: SIZES.base, color: colors.textMid, fontWeight: '600', marginTop: 12 },
  claimBtn: { backgroundColor: colors.primary, borderRadius: RADIUS.xl, paddingHorizontal: 24, paddingVertical: 14 },
  claimBtnText: { color: colors.white, fontWeight: '700', fontSize: SIZES.base },
  markerIcon: { width: 36, height: 36, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.white, ...SHADOWS.md },
  markerText: { color: colors.white, fontWeight: '800', fontSize: SIZES.sm },
  topBar: { position: 'absolute', left: 16, right: 16, backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', ...SHADOWS.md },
  topInfo: { flex: 1, paddingRight: 12 },
  topGroupId: { fontSize: SIZES.lg, fontWeight: '800', color: colors.text, marginBottom: 4 },
  topCount: { fontSize: SIZES.sm, color: colors.textMid, marginBottom: 6 },
  routeText: { fontSize: SIZES.xs, color: colors.primary, fontWeight: '700' },
  listToggle: { width: 40, height: 40, borderRadius: RADIUS.full, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...SHADOWS.sm },
  sortBtn: { position: 'absolute', backgroundColor: colors.surface, borderRadius: RADIUS.lg, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6, ...SHADOWS.md },
  sortBtnText: { fontSize: SIZES.xs, fontWeight: '700', color: colors.text },
  listPanel: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.surface, borderTopLeftRadius: RADIUS.xxl, borderTopRightRadius: RADIUS.xxl, padding: 16, ...SHADOWS.lg },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  listTitle: { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  listCount: { fontSize: SIZES.sm, fontWeight: '700', color: colors.primary, backgroundColor: `${colors.primary}20`, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.full },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12, backgroundColor: colors.background, borderRadius: RADIUS.lg, marginBottom: 8 },
  listRowDelivered: { opacity: 0.6 },
  listNum: { width: 36, height: 36, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center' },
  listNumText: { fontWeight: '800', fontSize: SIZES.base },
  listInfo: { flex: 1 },
  listOrderId: { fontSize: SIZES.sm, fontWeight: '800', color: colors.text, marginBottom: 2 },
  listCustomer: { fontSize: SIZES.xs, color: colors.textMid, marginBottom: 4 },
  distanceRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  distanceValue: { fontSize: SIZES.xs, color: colors.warning, fontWeight: '600' },
  listRight: { alignItems: 'flex-end', gap: 6 },
  listAmount: { fontSize: SIZES.base, fontWeight: '800', color: colors.primary },
  deliveredBadge: { fontSize: SIZES.xs, fontWeight: '700', color: colors.success, backgroundColor: `${colors.success}20`, paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.md },
  navBtn: { width: 28, height: 28, borderRadius: RADIUS.full, backgroundColor: colors.infoSoft, alignItems: 'center', justifyContent: 'center' },
  errorText: { color: colors.error, fontSize: SIZES.xs, marginBottom: 8 },
});
