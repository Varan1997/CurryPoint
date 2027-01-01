import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator, Modal, Linking } from 'react-native';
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
import { usePartnerLocationPublisher } from '../../services/usePartnerLocationPublisher';
import { showPopup } from '../../components/common/Popup';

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
    .me-pin{display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 2px 4px rgba(37,37,42,.35))}
    .me-dot{width:20px;height:20px;border-radius:10px;background:#5F3CAD;border:3px solid #fff;box-shadow:0 0 0 8px rgba(95,60,173,.16)}
    .me-tip{width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:10px solid #5F3CAD;margin-top:-2px}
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
    let pendingRoute = Array.isArray(routeLine) ? routeLine : [];
    let pendingPartner = partner || null;

    map.on('dragstart', () => { follow = false; });
    map.on('rotatestart', () => { follow = false; });
    map.on('zoomstart', (e) => { if (e.originalEvent) follow = false; });

    function fitClose() {
      const pts = [];
      if (meMarker) { const p = meMarker.getLngLat(); pts.push([p.lng, p.lat]); }
      if (destMarker) { const p = destMarker.getLngLat(); pts.push([p.lng, p.lat]); }
      if (!pts.length && pendingPartner && Number.isFinite(pendingPartner.lng) && Number.isFinite(pendingPartner.lat)) pts.push([pendingPartner.lng, pendingPartner.lat]);
      if (pts.length < 2 && destination && destination.coordinates && destination.coordinates.length >= 2) pts.push([Number(destination.coordinates[0]), Number(destination.coordinates[1])]);
      const unique = [];
      pts.forEach(p => { if (!unique.find(u => u[0]===p[0] && u[1]===p[1])) unique.push(p); });
      if (unique.length >= 2) {
        const b = new maplibregl.LngLatBounds(unique[0], unique[0]);
        unique.forEach(p => b.extend(p));
        map.fitBounds(b, { padding: 70, maxZoom: 17, duration: 500 });
      } else if (unique.length === 1) {
        map.easeTo({ center: unique[0], zoom: 16, duration: 400 });
      }
    }

    function ensureRouteSource() {
      if (!map.isStyleLoaded()) return false;
      if (!map.getSource('route')) {
        map.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } } });
        map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 9, 'line-opacity': 1 } });
        map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#5F3CAD', 'line-width': 5, 'line-opacity': 1 } });
      }
      return true;
    }

    function drawRoute(line) {
      pendingRoute = Array.isArray(line) ? line : [];
      if (!ensureRouteSource()) return;
      const src = map.getSource('route');
      if (!src) return;
      const coords = (pendingRoute.length > 1) ? pendingRoute : [];
      src.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
    }

    function setPartner(p, shouldFit) {
      if (!p || !Number.isFinite(p.lng) || !Number.isFinite(p.lat)) return;
      pendingPartner = p;
      const lngLat = [p.lng, p.lat];
      if (!meMarker) {
        const el = document.createElement('div'); el.className = 'me-pin';
        el.innerHTML = '<div class="me-dot"></div><div class="me-tip"></div>';
        meMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(lngLat).addTo(map);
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
        const el = document.createElement('div'); el.className = 'dest-pin'; el.textContent = 'C';
        destMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(lngLat).addTo(map);
      } else {
        destMarker.setLngLat(lngLat);
      }
    }

    function flushPending() {
      if (!map.isStyleLoaded()) return;
      ensureRouteSource();
      if (pendingPartner) setPartner(pendingPartner, false);
      if (pendingRoute && pendingRoute.length > 1) drawRoute(pendingRoute);
      fitClose();
    }

    map.on('load', function() {
      ensureRouteSource();
      setDestination(destination);
      if (pendingPartner) setPartner(pendingPartner, false);
      drawRoute(pendingRoute.length > 1 ? pendingRoute : routeLine);
      fitClose();
    });
    map.on('style.load', function() { flushPending(); });

    function handleMessage(event) {
      try {
        var raw = (event && event.data) ? event.data : event;
        var msg = (typeof raw === 'string') ? JSON.parse(raw) : raw;
        if (!msg) return;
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

  const allOrders = Array.isArray(group?.orderIds) ? group.orderIds : (Array.isArray(group?.orders) ? group.orders : []);
  const focusedOrder = focusOrderId
    ? (sortedOrders.find((o) => String(o?._id) === String(focusOrderId))
      || allOrders.find((o) => String(o?._id) === String(focusOrderId))
      || null)
    : null;
  const destinationOrder = focusedOrder || activeOrder || pendingOrders[0] || sortedOrders[0] || allOrders.find((o) => o?.deliveryLocation?.coordinates?.length >= 2) || null;

  useEffect(() => {
    if (!focusOrderId || loading) return;
    if (focusedOrder && focusedOrder.status === 'delivered') {
      showPopup('Already delivered', 'Customer already marked this order as Taken. This order is closed.', [{ text: 'OK', onPress: () => navigation.goBack() }], { tone: 'success', icon: 'checkmark-circle-outline' });
    }
  }, [focusOrderId, focusedOrder?.status, loading]);
  const visibleOrders = focusOrderId ? (focusedOrder ? [focusedOrder] : []) : sortedOrders;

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

  // Bake latest route into HTML so the line shows even if postMessage/inject timing misses.
  // Live partner/route updates are also pushed via postMessage/injectJavaScript.
  const bakedRoute = (Array.isArray(routeLine) && routeLine.length > 1) ? routeLine : [];
  const bakedRouteKey = bakedRoute.length > 1
    ? `${bakedRoute.length}-${bakedRoute[0][0].toFixed(4)}-${bakedRoute[0][1].toFixed(4)}-${bakedRoute[bakedRoute.length - 1][0].toFixed(4)}-${bakedRoute[bakedRoute.length - 1][1].toFixed(4)}`
    : 'none';
  const mapHtml = useMemo(() => buildMapHtml({
    partner: latestPartnerRef.current || partnerMarker,
    destination,
    routeLine: bakedRoute,
  }), [destination?.coordinates?.[0], destination?.coordinates?.[1], destination?.label, bakedRouteKey]);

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

  // When full-screen modal opens, resync latest partner + route into it
  useEffect(() => {
    if (!mapExpanded) return;
    const t = setTimeout(() => {
      if (latestPartnerRef.current) pushToMap(fullWebRef, { type: 'partner', payload: latestPartnerRef.current });
      if (latestRouteRef.current?.length > 1) pushToMap(fullWebRef, { type: 'route', payload: latestRouteRef.current });
    }, 250);
    return () => clearTimeout(t);
  }, [mapExpanded]);

  // Fetch bike road route: partner current location -> active customer only (fast, with fallback)
  useEffect(() => {
    if (!partnerMarker || !destination?.coordinates?.length) { setRouteLine([]); return; }
    const origin = [partnerMarker.lng, partnerMarker.lat];
    const dest = destination.coordinates;
    const key = `${origin[0].toFixed(4)},${origin[1].toFixed(4)}|${dest[0].toFixed(5)},${dest[1].toFixed(5)}`;
    const keyChanged = key !== lastRouteKeyRef.current;
    const hasRoute = Array.isArray(latestRouteRef.current) && latestRouteRef.current.length > 1;

    // Immediate feedback on first load / meaningful movement: show straight line while road route loads.
    if (!hasRoute || keyChanged) {
      const straight = [origin, dest];
      setRouteLine(straight);
      const quick = { type: 'route', payload: straight };
      pushToMap(webRef, quick);
      pushToMap(fullWebRef, quick);
    }

    if (!keyChanged) return;
    lastRouteKeyRef.current = key;

    let cancelled = false;
    (async () => {
      try {
        const coordStr = `${origin[0]},${origin[1]};${dest[0]},${dest[1]}`;
        const url = `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        const json = await res.json();
        const line = json?.routes?.[0]?.geometry?.coordinates;
        if (!cancelled && Array.isArray(line) && line.length > 1) {
          setRouteLine(line);
          const payload = { type: 'route', payload: line };
          pushToMap(webRef, payload);
          pushToMap(fullWebRef, payload);
        }
      } catch (e) {
        // keep straight line fallback; allow retry on next movement
        if (lastRouteKeyRef.current === key) lastRouteKeyRef.current = '';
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
          { accuracy: Location.Accuracy.High, timeInterval: 3000, distanceInterval: 5 },
          (loc) => { if (mounted) setMyLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude }); }
        );
      } catch (err) {
        console.warn('Delivery map location unavailable:', err?.message || err);
        if (mounted) setError('Current location unavailable. Route still works.');
      }
    })();
    return () => { mounted = false; sub?.remove?.(); };
  }, []);



  if (loading) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading map...</Text>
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
  const selected = focusedOrder || null;
  const handleCall = async (order) => {
    const raw = order?.customerId?.mobile || order?.customerId?.phone || order?.customerPhone;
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
      console.warn('Call failed:', err?.message || err);
      showPopup('Could not open dialer', 'Please try again.', null, { tone: 'danger' });
    }
  };

  const statusFor = (o) => {
    if (!o) return { label: 'Pending', color: colors.warning };
    if (o.status === 'delivered') return { label: 'Delivered', color: colors.success };
    if (o.status === 'cancelled') return { label: 'Cancelled', color: colors.error };
    if (String(o.status || '').includes('returned')) return { label: 'Returned', color: colors.error };
    return { label: 'Pending', color: colors.warning };
  };

  const renderOrderCard = (item, index, compact) => {
    const coords = item?.deliveryLocation?.coordinates;
    const distance = myLocation && coords?.length >= 2
      ? calculateDistance(myLocation.latitude, myLocation.longitude, coords[1], coords[0])
      : null;
    const isDelivered = item.status === 'delivered';
    const isActive = activeOrder?._id === item._id;
    const st = statusFor(item);
    return (
      <View key={item._id || index} style={[styles.orderCard, isActive && !selected && styles.orderCardActive]}>
        <View style={styles.orderCardTop}>
          <View style={[styles.orderBadge, { backgroundColor: isDelivered ? colors.success : colors.primary }]}>
            <Text style={styles.orderBadgeText}>{selected ? '#' : index + 1}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.orderKicker}>{selected ? 'SELECTED ORDER' : `STOP ${index + 1}`}</Text>
            <Text style={styles.orderTitle} numberOfLines={1}>{item.customerId?.name || 'Customer'}</Text>
            {!selected && <Text style={styles.orderCustomer} numberOfLines={1}>Order #{String(item._id || '').slice(-6).toUpperCase()}</Text>}
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            <View style={[styles.statusPill, { backgroundColor: st.color + '1A', borderColor: st.color + '55' }]}>
              <View style={[styles.statusDot, { backgroundColor: st.color }]} />
              <Text style={[styles.statusPillText, { color: st.color }]}>{st.label}</Text>
            </View>
            {distance != null && !isDelivered && (
              <View style={styles.distanceChip}>
                <Ionicons name="navigate-outline" size={12} color={colors.primary} />
                <Text style={styles.distanceChipText}>{formatDistance(distance)}</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.addressBox}>
          <View style={styles.addressIcon}><Ionicons name="location" size={14} color={colors.primary} /></View>
          <Text style={styles.addressText} numberOfLines={selected ? 4 : 2}>{item.deliveryLocation?.addressLabel || 'Delivery point'}</Text>
        </View>

        {item.items?.length > 0 && (
          <View style={styles.itemsBox}>
            <Text style={styles.itemsLabel}>ITEMS</Text>
            {(item.items || []).map((it, idx) => (
              <View key={idx} style={styles.itemRow}>
                <View style={styles.itemQty}><Text style={styles.itemQtyText}>{it.quantity || 1}</Text></View>
                <Text style={styles.itemName} numberOfLines={2}>{it.name || 'Item'}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.cardActions}>
          <Text style={styles.orderMeta}>{isDelivered ? 'Completed delivery' : isActive ? 'Next stop' : 'Ready for delivery'}</Text>
          <TouchableOpacity style={styles.callBtn} onPress={() => handleCall(item)}>
            <Ionicons name="call" size={14} color={colors.white} />
            <Text style={styles.callBtnText}>Call customer</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>{selected ? `ORDER #${String(selected._id || '').slice(-6).toUpperCase()}` : 'DELIVERY MAP'}</Text>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {selected ? (selected.customerId?.name || 'Customer location') : `Group #${String(group._id || '').slice(-6).toUpperCase()}`}
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {selected
                ? (selected.customerId?.name || selected.deliveryLocation?.addressLabel || 'Selected customer')
                : (allDone ? 'All delivered' : `${pendingOrders.length} pending · ${deliveredOrders.length} done`)}
            </Text>
          </View>
          <TouchableOpacity style={styles.refreshBtn} onPress={fetchActiveGroup}>
            <Ionicons name="refresh" size={18} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.mapWrap}>
        <WebView
          ref={webRef}
          originWhitelist={['*']}
          source={{ html: mapHtml }}
          style={styles.map}
          javaScriptEnabled
          domStorageEnabled
          onLoadEnd={() => syncMap(webRef)}
        />
        <View style={styles.mapOverlayTop}>
          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.livePillText}>{myLocation ? 'Live' : 'GPS...'}</Text>
          </View>
          <TouchableOpacity style={styles.fullBtn} onPress={() => setMapExpanded(true)}>
            <Ionicons name="expand-outline" size={16} color={colors.primary} />
          </TouchableOpacity>
        </View>
        <View style={styles.mapOverlayBottom}>
          <View style={styles.distancePillMap}>
            <Ionicons name="navigate" size={13} color={colors.white} />
            <Text style={styles.distancePillMapText}>
              {activeDistance != null ? formatDistance(activeDistance) : (destination ? 'Calculating...' : 'No location')}
            </Text>
          </View>
          {destination && (
            <View style={styles.destBanner}>
              <Ionicons name="location" size={12} color={colors.primary} />
              <Text style={styles.destBannerText} numberOfLines={1}>{destination.label}</Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.sheet}>
        <View style={styles.sheetHandle} />
        <View style={styles.sheetHeader}>
          <View>
            <Text style={styles.sheetTitle}>{selected ? 'Order details' : 'Delivery stops'}</Text>
            <Text style={styles.sheetSub}>{selected ? 'Selected order only' : 'Next customers in route order'}</Text>
          </View>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{selected ? '1' : pendingOrders.length}</Text>
          </View>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <FlatList
          data={visibleOrders}
          keyExtractor={(o, i) => o._id || String(i)}
          contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: insets.bottom + 16, paddingTop: 4 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => renderOrderCard(item, index, !!selected)}
          ListEmptyComponent={
            <View style={styles.emptyList}><Text style={styles.emptyListText}>No order to show.</Text></View>
          }
        />
      </View>

      <Modal visible={mapExpanded} animationType="slide" onRequestClose={() => setMapExpanded(false)}>
        <View style={[styles.modalWrap, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>{selected ? (selected.customerId?.name || 'Delivery route') : 'Delivery route'}</Text>
              <Text style={styles.modalSub} numberOfLines={1}>{destination?.label || 'Live route to customer'}</Text>
            </View>
            <TouchableOpacity style={styles.modalClose} onPress={() => setMapExpanded(false)}>
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
          <WebView ref={fullWebRef} originWhitelist={['*']} source={{ html: mapHtml }} style={styles.modalMap} javaScriptEnabled domStorageEnabled onLoadEnd={() => { syncMap(fullWebRef); if (latestPartnerRef.current) pushToMap(fullWebRef, { type: 'partner', payload: latestPartnerRef.current }); if (latestRouteRef.current?.length > 1) pushToMap(fullWebRef, { type: 'route', payload: latestRouteRef.current }); }} />
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF2F8' },
  center: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  loadingText: { fontSize: SIZES.base, color: colors.textMid, fontWeight: '600', marginTop: 12 },
  emptyIconWrap: { width: 74, height: 74, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: '#D7D0E8', alignItems: 'center', justifyContent: 'center', ...SHADOWS.md, marginBottom: 16 },
  noGroupText: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text, marginBottom: 8 },
  noGroupSub: { fontSize: SIZES.base, color: colors.textMid, textAlign: 'center', marginBottom: 24 },
  claimBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: RADIUS.xl, paddingHorizontal: 24, paddingVertical: 14, ...SHADOWS.md },
  claimBtnText: { color: colors.white, fontWeight: '900', fontSize: SIZES.base },

  header: { paddingHorizontal: 14, paddingBottom: 10, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: '#DDD6EA' },
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#F4F1FA', borderWidth: 1, borderColor: '#DDD6EA', alignItems: 'center', justifyContent: 'center' },
  kicker: { fontSize: 10, fontWeight: '900', color: colors.primary, letterSpacing: 1.1, marginBottom: 2 },
  headerTitle: { fontSize: 18, fontWeight: '900', color: colors.text },
  headerSub: { fontSize: 12, color: colors.textMid, fontWeight: '600', marginTop: 2 },
  refreshBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#DDD6EA' },

  mapWrap: { margin: 12, marginBottom: 0, height: 290, borderRadius: 22, overflow: 'hidden', backgroundColor: '#DDE6F2', borderWidth: 1, borderColor: '#D3DAE8', ...SHADOWS.md },
  map: { flex: 1 },
  mapOverlayTop: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: '#DDD6EA' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success },
  livePillText: { fontSize: 10, fontWeight: '800', color: colors.textMid },
  fullBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.96)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#DDD6EA' },
  mapOverlayBottom: { position: 'absolute', left: 12, right: 12, bottom: 12, gap: 8 },
  distancePillMap: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  distancePillMapText: { fontSize: 12, fontWeight: '800', color: colors.white },
  destBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, borderWidth: 1, borderColor: '#DDD6EA' },
  destBannerText: { flex: 1, fontSize: 11, fontWeight: '700', color: colors.text },

  sheet: { flex: 1, marginTop: 12, backgroundColor: colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, borderColor: '#DDD6EA', ...SHADOWS.md },
  sheetHandle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: '#D8D2E6', marginTop: 10, marginBottom: 6 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  sheetTitle: { fontSize: 16, fontWeight: '900', color: colors.text },
  sheetSub: { fontSize: 11, color: colors.textLight, fontWeight: '600', marginTop: 2 },
  countPill: { minWidth: 34, height: 34, paddingHorizontal: 10, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#DDD6EA' },
  countPillText: { fontSize: 13, fontWeight: '900', color: colors.primary },
  errorText: { marginHorizontal: 14, marginBottom: 8, fontSize: 12, color: colors.error, fontWeight: '700' },
  emptyList: { padding: 24, alignItems: 'center' },
  emptyListText: { fontSize: 13, color: colors.textLight, fontWeight: '600' },

  orderCard: { backgroundColor: '#FBFAFE', borderRadius: 20, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#DDD6EA' },
  orderCardActive: { borderColor: colors.primary, backgroundColor: '#F6F2FC' },
  orderCardTop: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  orderBadge: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  orderBadgeText: { color: colors.white, fontWeight: '900', fontSize: 13 },
  orderKicker: { fontSize: 9, fontWeight: '900', color: colors.primary, letterSpacing: 0.8, marginBottom: 2 },
  orderTitle: { fontSize: 16, fontWeight: '900', color: colors.text },
  orderCustomer: { fontSize: 12, color: colors.textMid, fontWeight: '600', marginTop: 2 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusPillText: { fontSize: 10, fontWeight: '800' },
  distanceChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primarySoft, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: '#DDD6EA' },
  distanceChipText: { fontSize: 10, fontWeight: '800', color: colors.primary },

  addressBox: { flexDirection: 'row', gap: 10, marginTop: 12, padding: 12, backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: '#E7E2F1' },
  addressIcon: { width: 28, height: 28, borderRadius: 9, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  addressText: { flex: 1, fontSize: 12, color: colors.textMid, fontWeight: '600', lineHeight: 18 },

  itemsBox: { marginTop: 12, padding: 14, backgroundColor: '#F7F4FC', borderRadius: 14, borderWidth: 1, borderColor: '#D9CEEC' },
  itemsLabel: { fontSize: 10, fontWeight: '900', color: colors.primary, letterSpacing: 0.9, marginBottom: 10 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12, marginBottom: 8, borderRadius: 12, backgroundColor: '#EDE6F8', borderWidth: 1, borderColor: '#D6C9EA' },
  itemQty: { minWidth: 40, paddingHorizontal: 8, paddingVertical: 7, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center' },
  itemQtyText: { fontSize: 13, fontWeight: '900', color: colors.white },
  itemName: { flex: 1, fontSize: 17, fontWeight: '800', color: '#2D1F52', lineHeight: 22 },

  cardActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  orderMeta: { fontSize: 11, fontWeight: '700', color: colors.textLight },
  callBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: colors.primary },
  callBtnText: { fontSize: 12, fontWeight: '800', color: colors.white },

  modalWrap: { flex: 1, backgroundColor: colors.surface },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#DDD6EA', gap: 12 },
  modalTitle: { fontSize: 17, fontWeight: '900', color: colors.text },
  modalSub: { fontSize: 11, color: colors.textLight, fontWeight: '600', marginTop: 2 },
  modalClose: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#F4F1FA', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#DDD6EA' },
  modalMap: { flex: 1 },
});
