import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { groupAPI, partnerAPI } from '../../services/api';
import { refreshPartnerProfile } from '../../store/slices/authSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { formatDistance } from '../../utils/route';
import { openOrderInGoogleMaps } from '../../utils/googleMaps';
import { usePartnerLocationPublisher } from '../../services/usePartnerLocationPublisher';

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180))
    * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const buildMapHtml = ({ partner, destination, routeLine }) => {
  const partnerJson = JSON.stringify(partner || null);
  const destinationJson = JSON.stringify(destination || null);
  const routeLineJson = JSON.stringify(routeLine || []);
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <style>
    html,body,#map{margin:0;padding:0;width:100%;height:100%;background:#EAEFF7;overflow:hidden}
    .me-pin{width:18px;height:18px;border-radius:9px;background:#5F3CAD;border:3px solid #fff;box-shadow:0 0 0 10px rgba(95,60,173,.18)}
    .dest-pin{width:34px;height:34px;border-radius:17px;background:#25252A;color:#fff;border:3px solid #fff;box-shadow:0 4px 10px rgba(37,37,42,.28);display:flex;align-items:center;justify-content:center;font:900 14px Arial,sans-serif}
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const partner = ${partnerJson};
    const destination = ${destinationJson};
    const routeLine = ${routeLineJson};
    const map = new maplibregl.Map({
      container: 'map',
      style: {
        version: 8,
        sources: {
          osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap' }
        },
        layers: [{ id: 'osm', type: 'raster', source: 'osm' }]
      },
      center: [78.4867, 17.385],
      zoom: 14,
      attributionControl: false
    });
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
    // Hand gestures: drag pan + pinch zoom + two-finger rotate (built-in, correct direction)
    map.dragRotate.enable();
    map.touchZoomRotate.enable();
    map.touchZoomRotate.enableRotation();

    let meMarker = null;
    let destMarker = null;
    let follow = true;

    map.on('dragstart', () => { follow = false; });
    map.on('rotatestart', () => { follow = false; });
    map.on('zoomstart', (e) => { if (e.originalEvent) follow = false; });

    function fitClose() {
      const pts = [];
      if (partner && Number.isFinite(partner.lng) && Number.isFinite(partner.lat)) pts.push([partner.lng, partner.lat]);
      if (destination && destination.coordinates && destination.coordinates.length >= 2) pts.push([destination.coordinates[0], destination.coordinates[1]]);
      // prefer actual marker positions if present
      const boundsPts = [];
      if (meMarker) { const p = meMarker.getLngLat(); boundsPts.push([p.lng, p.lat]); }
      if (destMarker) { const p = destMarker.getLngLat(); boundsPts.push([p.lng, p.lat]); }
      const use = boundsPts.length ? boundsPts : pts;
      if (use.length >= 2) {
        const b = new maplibregl.LngLatBounds(use[0], use[0]);
        use.forEach(p => b.extend(p));
        map.fitBounds(b, { padding: 60, maxZoom: 17, duration: 500 });
      } else if (use.length === 1) {
        map.easeTo({ center: use[0], zoom: 16, duration: 400 });
      }
    }

    function ensureRouteSource() {
      if (!map.getSource('route')) {
        map.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } } });
        map.addLayer({ id: 'route-casing', type: 'line', source: 'route', paint: { 'line-color': '#D7D0E8', 'line-width': 8, 'line-opacity': 0.95 } });
        map.addLayer({ id: 'route-line', type: 'line', source: 'route', paint: { 'line-color': '#111827', 'line-width': 5, 'line-opacity': 1 } });
      }
    }

    function drawRoute(line) {
      ensureRouteSource();
      const coords = Array.isArray(line) && line.length > 1 ? line : [];
      map.getSource('route').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords } });
    }

    function setPartner(p, shouldFit) {
      if (!p || !Number.isFinite(p.lng) || !Number.isFinite(p.lat)) return;
      const lngLat = [p.lng, p.lat];
      if (!meMarker) {
        const el = document.createElement('div'); el.className = 'me-pin';
        meMarker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(lngLat).addTo(map);
      } else {
        meMarker.setLngLat(lngLat);
      }
      if (shouldFit && follow) fitClose();
    }

    function setDestination(d) {
      if (!d || !d.coordinates || d.coordinates.length < 2) return;
      const lngLat = [Number(d.coordinates[0]), Number(d.coordinates[1])];
      if (!Number.isFinite(lngLat[0]) || !Number.isFinite(lngLat[1])) return;
      if (!destMarker) {
        const el = document.createElement('div'); el.className = 'dest-pin'; el.textContent = '📍';
        destMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(lngLat).addTo(map);
      } else {
        destMarker.setLngLat(lngLat);
      }
    }

    map.on('load', function() {
      ensureRouteSource();
      setDestination(destination);
      setPartner(partner, true);
      drawRoute(routeLine);
      fitClose();
    });

    function handleMessage(event) {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'partner' && msg.payload) setPartner(msg.payload, true);
        if (msg.type === 'route' && Array.isArray(msg.payload)) {
          drawRoute(msg.payload);
          if (follow) fitClose();
        }
      } catch (e) {}
    }
    document.addEventListener('message', handleMessage);
    window.addEventListener('message', handleMessage);
  </script>
</body>
</html>`;
};

export default function DeliveryMapScreen({ route, navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const dispatch = useDispatch();
  const { partner } = useSelector((s) => s.auth);
  const paramGroup = route.params?.group;
  const focusOrderId = route.params?.focusOrderId || null;

  const [group, setGroup] = useState(paramGroup || null);
  const [loading, setLoading] = useState(!paramGroup);
  const [myLocation, setMyLocation] = useState(null);
  const [actionOrderId, setActionOrderId] = useState(null);
  const [error, setError] = useState('');
  const [routeLine, setRouteLine] = useState([]);
  const [mapExpanded, setMapExpanded] = useState(false);
  const insets = useSafeAreaInsets();
  const webRef = useRef(null);
  const fullWebRef = useRef(null);
  const lastRouteKeyRef = useRef('');
  const latestPartnerRef = useRef(null);
  const latestRouteRef = useRef([]);

  usePartnerLocationPublisher(group?._id);

  const fetchActiveGroup = async () => {
    try {
      setLoading(true);
      setError('');
      const r = await groupAPI.getActiveGroup();
      setGroup(r.data?.data || null);
      dispatch(refreshPartnerProfile());
    } catch (err) {
      console.warn('Failed to load active group:', err?.message || err);
      setError('Could not load the active group. Pull-to-refresh or try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (!paramGroup) fetchActiveGroup(); }, []);

  const sortedOrders = useMemo(() => {
    const source = Array.isArray(group?.orderIds) ? group.orderIds : (Array.isArray(group?.orders) ? group.orders : []);
    const orders = source
      .filter((o) => o && typeof o === 'object')
      .filter((o) => o?.deliveryLocation?.coordinates?.length >= 2);
    if (!myLocation) return orders;
    return orders.sort((a, b) => {
      const aC = a.deliveryLocation.coordinates;
      const bC = b.deliveryLocation.coordinates;
      return calculateDistance(myLocation.latitude, myLocation.longitude, aC[1], aC[0])
        - calculateDistance(myLocation.latitude, myLocation.longitude, bC[1], bC[0]);
    });
  }, [group?.orderIds, group?.orders, myLocation?.latitude, myLocation?.longitude]);

  const pendingOrders = sortedOrders.filter((o) => o.status !== 'delivered');
  const deliveredOrders = sortedOrders.filter((o) => o.status === 'delivered');
  const activeOrder = pendingOrders[0] || null;

  const partnerMarker = myLocation ? { lat: myLocation.latitude, lng: myLocation.longitude } : null;

  const focusedOrder = focusOrderId
    ? sortedOrders.find((o) => String(o?._id) === String(focusOrderId)) || (Array.isArray(group?.orderIds) ? group.orderIds : []).find((o) => String(o?._id) === String(focusOrderId))
    : null;
  const destinationOrder = focusedOrder || activeOrder || pendingOrders[0] || sortedOrders[0] || (group?.orders || []).find((o) => o?.deliveryLocation?.coordinates?.length >= 2) || null;

  const destination = useMemo(() => {
    const c = destinationOrder?.deliveryLocation?.coordinates;
    if (!c || c.length < 2) return null;
    return {
      coordinates: [Number(c[0]), Number(c[1])],
      label: destinationOrder?.deliveryLocation?.addressLabel || destinationOrder?.customerId?.name || 'Customer location',
      name: destinationOrder?.customerId?.name || 'Customer',
    };
  }, [destinationOrder?._id, destinationOrder?.deliveryLocation?.coordinates, destinationOrder?.deliveryLocation?.addressLabel, destinationOrder?.customerId?.name]);

  const activeDistance = useMemo(() => {
    if (!partnerMarker || !destination?.coordinates || destination.coordinates.length < 2) return null;
    return calculateDistance(partnerMarker.lat, partnerMarker.lng, Number(destination.coordinates[1]), Number(destination.coordinates[0]));
  }, [partnerMarker?.lat, partnerMarker?.lng, destination?.coordinates?.[0], destination?.coordinates?.[1]]);

  // Keep map HTML stable (destination only). Live partner/route are pushed via postMessage.
  const mapHtml = useMemo(() => buildMapHtml({
    partner: partnerMarker,
    destination,
    routeLine: [],
  }), [destination?.coordinates?.[0], destination?.coordinates?.[1], destination?.label]);

  useEffect(() => { latestPartnerRef.current = partnerMarker; }, [partnerMarker?.lat, partnerMarker?.lng]);
  useEffect(() => { latestRouteRef.current = routeLine; }, [routeLine]);

  const pushToMap = (ref, payload) => {
    const msg = JSON.stringify(payload);
    ref?.current?.postMessage(msg);
  };
  const syncMap = (ref) => {
    if (latestPartnerRef.current) pushToMap(ref, { type: 'partner', payload: latestPartnerRef.current });
    if (latestRouteRef.current?.length > 1) pushToMap(ref, { type: 'route', payload: latestRouteRef.current });
  };

  // Push live partner location to both WebViews (automatic movement)
  useEffect(() => {
    if (!partnerMarker) return;
    const payload = { type: 'partner', payload: partnerMarker };
    pushToMap(webRef, payload);
    pushToMap(fullWebRef, payload);
  }, [partnerMarker?.lat, partnerMarker?.lng]);

  // Fetch OSRM road route: partner current location -> active customer only
  useEffect(() => {
    if (!partnerMarker || !destination?.coordinates?.length) { setRouteLine([]); return; }
    const origin = [partnerMarker.lng, partnerMarker.lat];
    const dest = destination.coordinates;
    const key = `${origin[0].toFixed(5)},${origin[1].toFixed(5)}|${dest[0].toFixed(5)},${dest[1].toFixed(5)}`;
    if (key === lastRouteKeyRef.current) return;
    lastRouteKeyRef.current = key;

    let cancelled = false;
    (async () => {
      try {
        const coordStr = `${origin[0]},${origin[1]};${dest[0]},${dest[1]}`;
        const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`);
        const json = await res.json();
        const line = json?.routes?.[0]?.geometry?.coordinates;
        if (!cancelled && Array.isArray(line) && line.length > 1) {
          setRouteLine(line);
          const payload = { type: 'route', payload: line };
          pushToMap(webRef, payload);
          pushToMap(fullWebRef, payload);
        }
      } catch (e) {
        // keep previous line silently
      }
    })();
    return () => { cancelled = true; };
  }, [partnerMarker?.lat, partnerMarker?.lng, destination?.coordinates?.[0], destination?.coordinates?.[1]]);

  useEffect(() => {
    let mounted = true;
    let sub = null;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (mounted) setError('Location permission is needed to show your live position.');
          return;
        }
        const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (mounted) setMyLocation({ latitude: current.coords.latitude, longitude: current.coords.longitude });
        sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, timeInterval: 5000, distanceInterval: 10 },
          (loc) => { if (mounted) setMyLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude }); }
        );
      } catch (err) {
        console.warn('Delivery map location unavailable:', err?.message || err);
        if (mounted) setError('Current location unavailable. Route still works.');
      }
    })();
    return () => { mounted = false; sub?.remove?.(); };
  }, []);

  const handleStart = async (order) => {
    if (!order?.deliveryLocation?.coordinates) return;
    setActionOrderId(order._id);
    try {
      const isAvailable = await partnerAPI.getMe().then((r) => r.data.data?.availability === 'available').catch(() => false);
      if (!isAvailable) setError('You are marked unavailable. Turn on availability to start navigation.');
      await openOrderInGoogleMaps({ order, group, partner });
    } catch (err) {
      console.warn('Navigation open failed:', err?.message || err);
      setError('Could not open Google Maps. Please try again.');
    } finally {
      setActionOrderId(null);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading your deliveries...</Text>
      </View>
    );
  }

  if (!group) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <View style={styles.emptyIconWrap}><Ionicons name="map-outline" size={40} color={colors.primary} /></View>
        <Text style={styles.noGroupText}>No active group</Text>
        <Text style={styles.noGroupSub}>Claim a group from the Groups tab to start delivering.</Text>
        <TouchableOpacity style={styles.claimBtn} onPress={() => navigation.navigate('Groups')}>
          <Ionicons name="layers-outline" size={16} color={colors.white} />
          <Text style={styles.claimBtnText}>  Go to Groups</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const allDone = pendingOrders.length === 0;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>DELIVERY MAP</Text>
            <Text style={styles.headerTitle}>Group #{String(group._id || '').slice(-6).toUpperCase()}</Text>
            <Text style={styles.headerSub}>
              {allDone ? 'All delivered.' : `Next: Stop ${deliveredOrders.length + 1} of ${sortedOrders.length} • ${pendingOrders.length} left`}
            </Text>
            {activeDistance != null && !allDone && (
              <Text style={styles.distanceText}>Distance to customer: {formatDistance(activeDistance)}</Text>
            )}
          </View>
          <TouchableOpacity style={styles.refreshBtn} onPress={fetchActiveGroup}>
            <Ionicons name="refresh" size={18} color={colors.primary} />
          </TouchableOpacity>
        </View>
        <Text style={styles.headerHint}>Only you and the current customer are shown. The line updates as you move.</Text>
      </View>

      <View style={styles.mapModeRow}>
        <TouchableOpacity style={[styles.modeBtn, styles.modeBtnPrimary]} onPress={() => setMapExpanded(true)}>
          <Ionicons name="map-outline" size={16} color={colors.white} />
          <Text style={styles.modeBtnPrimaryText}>App Map</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeBtn, styles.modeBtnSecondary, (!activeOrder || !!actionOrderId) && { opacity: 0.55 }]}
          onPress={() => activeOrder && handleStart(activeOrder)}
          disabled={!activeOrder || !!actionOrderId}
        >
          <Ionicons name="navigate-outline" size={16} color={colors.primary} />
          <Text style={styles.modeBtnSecondaryText}>Google Map</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.mapCard}>
        <WebView
          ref={webRef}
          originWhitelist={['*']}
          source={{ html: mapHtml }}
          style={styles.map}
          javaScriptEnabled
          domStorageEnabled
          onLoadEnd={() => syncMap(webRef)}
        />
        <TouchableOpacity style={styles.fullBtn} onPress={() => setMapExpanded(true)}>
          <Ionicons name="expand-outline" size={16} color={colors.primary} />
          <Text style={styles.fullBtnText}>Full screen</Text>
        </TouchableOpacity>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.livePillText}>{myLocation ? 'Live location on' : 'Waiting for GPS...'}</Text>
        </View>
        <View style={styles.distancePillMap}>
          <Ionicons name="navigate" size={12} color={colors.primary} />
          <Text style={styles.distancePillMapText}>
            {activeDistance != null ? formatDistance(activeDistance) : destination ? 'Calculating...' : 'No customer point'}
          </Text>
        </View>
        {destination && (
          <View style={styles.destBanner}>
            <Ionicons name="location" size={13} color={colors.primary} />
            <Text style={styles.destBannerText} numberOfLines={1}>
              {destination.name} • {destination.label}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.listPanel}>
        <View style={styles.listHeader}>
          <View>
            <Text style={styles.listTitle}>Delivery Stops</Text>
            <Text style={styles.listSub}>In-app route + Google Maps navigation</Text>
          </View>
          <View style={styles.listCount}><Text style={styles.listCountText}>{pendingOrders.length} left</Text></View>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <FlatList
          data={sortedOrders}
          keyExtractor={(o, i) => o._id || String(i)}
          contentContainerStyle={{ padding: 14, paddingTop: 12, paddingBottom: insets.bottom + 16 }}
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
                  <View style={[styles.listNum, { backgroundColor: isDelivered ? colors.success : isActive ? colors.primary : colors.primarySoft }]}>
                    <Text style={[styles.listNumText, { color: isDelivered || isActive ? colors.white : colors.primary }]}>{isDelivered ? '✓' : index + 1}</Text>
                  </View>
                  <View style={styles.listInfo}>
                    <Text style={styles.rowKicker}>STOP {index + 1} • #{String(item._id || '').slice(-6).toUpperCase()}</Text>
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

                {item.items?.length > 0 && (
                  <View style={styles.itemsBox}>
                    {(item.items || []).slice(0, 3).map((it, idx) => (
                      <View key={idx} style={styles.itemChip}>
                        <View style={styles.itemQty}><Text style={styles.itemQtyText}>x{it.quantity || 1}</Text></View>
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
                          <Text style={styles.startBtnText}>Navigate</Text>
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

      <Modal visible={mapExpanded} animationType="slide" onRequestClose={() => setMapExpanded(false)}>
        <View style={[styles.modalWrap, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Delivery route</Text>
              <Text style={styles.modalSub}>Your position updates automatically</Text>
            </View>
            <TouchableOpacity style={styles.modalClose} onPress={() => setMapExpanded(false)}>
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
          <WebView ref={fullWebRef} originWhitelist={['*']} source={{ html: mapHtml }} style={styles.modalMap} javaScriptEnabled domStorageEnabled onLoadEnd={() => syncMap(fullWebRef)} />
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EAEFF7' },
  center: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  loadingText: { fontSize: SIZES.base, color: colors.textMid, fontWeight: '600', marginTop: 12 },
  emptyIconWrap: { width: 74, height: 74, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: '#CFC6E6', alignItems: 'center', justifyContent: 'center', ...SHADOWS.md, marginBottom: 16 },
  noGroupText: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text, marginBottom: 8 },
  noGroupSub: { fontSize: SIZES.base, color: colors.textMid, textAlign: 'center', marginBottom: 24 },
  claimBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: RADIUS.xl, paddingHorizontal: 24, paddingVertical: 14, ...SHADOWS.md },
  claimBtnText: { color: colors.white, fontWeight: '900', fontSize: SIZES.base },
  header: { paddingHorizontal: 16, paddingBottom: 10, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: '#CFC6E6' },
  headerTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  kicker: { fontSize: 10, fontWeight: '900', color: colors.primary, letterSpacing: 1.1, marginBottom: 4 },
  headerTitle: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text },
  headerSub: { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '700', marginTop: 4 },
  headerHint: { fontSize: 11, color: colors.textLight, fontWeight: '600', marginTop: 8 },
  refreshBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#DCD5EE' },
  mapModeRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 12, paddingTop: 12 },
  modeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: RADIUS.lg, borderWidth: 1.5 },
  modeBtnPrimary: { backgroundColor: colors.primary, borderColor: colors.primary, ...SHADOWS.sm },
  modeBtnSecondary: { backgroundColor: colors.surface, borderColor: '#DCD5EE' },
  modeBtnPrimaryText: { color: colors.white, fontSize: SIZES.sm, fontWeight: '900' },
  modeBtnSecondaryText: { color: colors.primary, fontSize: SIZES.sm, fontWeight: '900' },
  mapCard: { height: 260, margin: 12, marginBottom: 0, borderRadius: RADIUS.xl, overflow: 'hidden', borderWidth: 1.5, borderColor: '#CFC6E6', backgroundColor: '#EAEFF7', ...SHADOWS.md },
  map: { flex: 1, backgroundColor: '#EAEFF7' },
  fullBtn: { position: 'absolute', right: 10, top: 52, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 10, paddingVertical: 8, borderRadius: RADIUS.full, borderWidth: 1, borderColor: '#DCD5EE', ...SHADOWS.sm },
  fullBtnText: { fontSize: 10, fontWeight: '900', color: colors.primary },
  livePill: { position: 'absolute', left: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#3FA046' },
  livePillText: { fontSize: 10, fontWeight: '800', color: colors.textMid },
  distancePillMap: { position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full },
  distancePillMapText: { fontSize: 10, fontWeight: '900', color: colors.primary },
  destBanner: { position: 'absolute', left: 10, right: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 10, paddingVertical: 8, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: '#E3DCF2' },
  destBannerText: { flex: 1, fontSize: 10, fontWeight: '800', color: colors.text },
  listPanel: { flex: 1, marginTop: 12 },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surface, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#CFC6E6' },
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
  deliverBtn: { backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: '#DCD5EE' },
  deliverBtnText: { color: colors.primary, fontWeight: '900', fontSize: SIZES.xs },
  doneBadge: { backgroundColor: colors.successSoft, paddingHorizontal: 11, paddingVertical: 6, borderRadius: RADIUS.full, borderWidth: 1, borderColor: '#C9E5CC' },
  doneBadgeText: { color: colors.success, fontWeight: '900', fontSize: SIZES.xs },
  modalWrap: { flex: 1, backgroundColor: '#EAEFF7' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: '#CFC6E6' },
  modalTitle: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text },
  modalSub: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2, fontWeight: '600' },
  modalClose: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  modalMap: { flex: 1 },
});
