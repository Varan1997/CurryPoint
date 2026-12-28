import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList } from 'react-native';
import { unstable_createElement as createHostElement } from 'react-native-web';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { groupAPI, partnerAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { fetchRoute, formatDistance } from '../../utils/route';
import { openOrderInGoogleMaps } from '../../utils/googleMaps';
import { Ionicons } from '@expo/vector-icons';

const toRad = (v) => (v * Math.PI) / 180;
const distanceMeters = (a, b) => {
  const R = 6371000;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

function buildMapHtml(points, route, colors, orders = [], activeOrderId) {
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const routeCoords = route?.coordinates?.length ? route.coordinates.map((p) => [p.latitude, p.longitude]) : [];
  const markers = points.map((p) => [p.lat, p.lng, p.label, p.color, p.subtitle]);
  return `<!doctype html><html><head><meta charset="utf-8"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>html,body,#map{height:100%;margin:0;background:${colors.background}} .pin{width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:16px;font-weight:800;border:3px solid #fff;box-shadow:0 3px 12px rgba(0,0,0,.35)}</style>
</head><body><div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
(function(){
  var markers=${JSON.stringify(markers)}; var route=${JSON.stringify(routeCoords)};
  var map=L.map('map'); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap contributors',maxZoom:19}).addTo(map);
  if(route.length>1) L.polyline(route,{color:'${colors.primary}',weight:5,opacity:.9}).addTo(map);
  markers.forEach(function(p){ var icon=L.divIcon({className:'',html:'<div class="pin" style="background:'+p[3]+'">'+p[2]+'</div>',iconSize:[42,42],iconAnchor:[21,21],popupAnchor:[0,-18]}); L.marker([p[0],p[1]],{icon}).bindPopup('<b>'+p[2]+'</b><br/>'+p[4]).addTo(map); });
  var all=route.length>1?route:markers.map(function(m){return [m[0],m[1]];});
  if(all.length>1) map.fitBounds(L.latLngBounds(all).pad(.25)); else if(all.length===1) map.setView(all[0],15);
})();
</script></body></html>`;
}

export default function DeliveryMapScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { partner } = useSelector((s) => s.auth);
  const [group, setGroup] = useState(null);
  const [myLocation, setMyLocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [route, setRoute] = useState(null);
  const insets = useSafeAreaInsets();

  const loadGroup = async (silent=false) => {
    if (!silent) setLoading(true);
    try {
      const me = await partnerAPI.getMe();
      const activeGroupId = me.data.data?.activeGroupId;
      if (!activeGroupId) { setGroup(null); }
      else { const r = await groupAPI.get(activeGroupId); setGroup(r.data.data); }
      setError(null);
    } catch (e) { setError(e?.message || 'Could not load map'); }
    if (!silent) setLoading(false);
  };

  useEffect(() => { loadGroup(); }, [partner?.activeGroupId]);
  useEffect(() => {
    const unsub = navigation.addListener('focus', () => { if (group?._id) loadGroup(true); else loadGroup(true); });
    return unsub;
  }, [navigation, group?._id]);

  useEffect(() => {
    if (!navigator?.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => setMyLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
    return () => navigator.geolocation.clearWatch?.(id);
  }, []);

  const orders = group?.orderIds || [];
  const sortedOrders = useMemo(() => {
    const list = [...orders].filter((o) => o?.deliveryLocation?.coordinates?.length >= 2);
    if (!myLocation) return list;
    return list.sort((a,b) => {
      const ac=a.deliveryLocation.coordinates; const bc=b.deliveryLocation.coordinates;
      return distanceMeters(myLocation,{latitude:ac[1],longitude:ac[0]}) - distanceMeters(myLocation,{latitude:bc[1],longitude:bc[0]});
    });
  }, [orders, myLocation]);
  const pendingOrders = sortedOrders.filter((o) => o.status !== 'delivered');
  const activeOrder = pendingOrders[0] || null;

  const points = useMemo(() => {
    const list = [];
    if (myLocation) list.push({ lat: myLocation.latitude, lng: myLocation.longitude, label: 'You', color: colors.primary, subtitle: 'Current location' });
    sortedOrders.forEach((o, i) => {
      const c = o.deliveryLocation.coordinates;
      const delivered = o.status === 'delivered';
      const active = activeOrder?._id === o._id;
      list.push({ lat: c[1], lng: c[0], label: delivered ? '✓' : String(i+1), color: delivered ? colors.success : active ? colors.primary : colors.secondaryMid, subtitle: (o.customerId?.name || 'Customer') + ' - #' + String(o._id).slice(-6).toUpperCase() });
    });
    return list;
  }, [myLocation, sortedOrders, activeOrder, colors]);

  useEffect(() => {
    let cancelled = false;
    const routePoints = [];
    if (myLocation) routePoints.push({ latitude: myLocation.latitude, longitude: myLocation.longitude });
    if (activeOrder?.deliveryLocation?.coordinates?.length >= 2) {
      const c = activeOrder.deliveryLocation.coordinates;
      routePoints.push({ latitude: c[1], longitude: c[0] });
    }
    if (routePoints.length < 2) { setRoute(null); return; }
    fetchRoute(routePoints).then((r) => { if (!cancelled) setRoute(r); });
    return () => { cancelled = true; };
  }, [myLocation, activeOrder?._id]);

  if (loading) return <View style={[styles.container, styles.center, { paddingTop: insets.top }]}><Text style={styles.loadingText}>Loading your map...</Text></View>;
  if (!group) return <View style={[styles.container, styles.center, { paddingTop: insets.top }]}><Ionicons name="map-outline" size={56} color={colors.border} /><Text style={styles.noGroupText}>No Active Group</Text><Text style={styles.noGroupSub}>Claim a group from the Groups tab.</Text><TouchableOpacity style={styles.claimBtn} onPress={() => navigation.navigate('Groups')}><Text style={styles.claimBtnText}>View Available Groups</Text></TouchableOpacity></View>;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.topGroupId}>Group #{String(group._id).slice(-6).toUpperCase()}</Text>
          <Text style={styles.topCount}>{pendingOrders.length ? `Next stop ${sortedOrders.length - pendingOrders.length + 1} of ${sortedOrders.length}` : 'All delivered ✅'}</Text>
          {route && <Text style={styles.routeText}>Route {formatDistance(route.distance)}</Text>}
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>
      </View>

      <View style={styles.mapCard}>
        {points.length > 0 ? createHostElement('iframe', {
          key: `${group._id}-${activeOrder?._id || 'done'}-${points.length}`,
          srcDoc: buildMapHtml(points, route, colors, sortedOrders, activeOrder?._id),
          style: { width: '100%', height: 320, border: 'none', borderRadius: 16 },
          title: 'Delivery route map',
        }) : <View style={styles.mapFallback}><Text style={styles.mapFallbackText}>No coordinates.</Text></View>}
      </View>

      <View style={styles.listPanel}>
        <Text style={styles.listTitle}>Deliveries</Text>
        <FlatList
          data={sortedOrders}
          keyExtractor={(o, i) => o._id || String(i)}
          renderItem={({ item, index }) => {
            const isDelivered = item.status === 'delivered';
            const isActive = activeOrder?._id === item._id;
            const c = item.deliveryLocation?.coordinates;
            const distance = myLocation && c?.length >= 2 ? distanceMeters(myLocation, { latitude: c[1], longitude: c[0] }) : null;
            return (
              <View style={[styles.listRow, isActive && styles.listRowActive]}>
                <View style={[styles.listNum, { backgroundColor: isDelivered ? `${colors.success}20` : isActive ? `${colors.primary}20` : `${colors.textMuted}20` }]}>
                  <Text style={[styles.listNumText, { color: isDelivered ? colors.success : isActive ? colors.primary : colors.textMuted }]}>{isDelivered ? '✓' : index + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listOrderId}>{item.customerId?.name || 'Customer'} · #{String(item._id).slice(-6).toUpperCase()}</Text>
                  <Text style={styles.listStatus}>{isDelivered ? 'Delivered / Completed' : 'Ready to start'}{distance != null && !isDelivered ? ` · ${formatDistance(distance)} from you` : ''}</Text>
                </View>
                {isDelivered ? (
                  <Text style={{ color: colors.success, fontWeight: '800' }}>Done</Text>
                ) : (
                  <View style={{ gap: 6 }}>
                    <TouchableOpacity style={styles.startBtn} onPress={() => openOrderInGoogleMaps(item)}><Text style={styles.startBtnText}>Start</Text></TouchableOpacity>
                    <TouchableOpacity style={styles.deliverBtn} onPress={() => navigation.navigate('OrderDetails', { order: item, group })}><Text style={styles.deliverBtnText}>Open</Text></TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  loadingText: { fontSize: SIZES.base, color: colors.textMid, fontWeight: '600' },
  noGroupText: { fontSize: SIZES.xl, fontWeight: '800', color: colors.text, marginBottom: 8 },
  noGroupSub: { fontSize: SIZES.base, color: colors.textMid, textAlign: 'center', marginBottom: 24 },
  claimBtn: { backgroundColor: colors.primary, borderRadius: RADIUS.xl, paddingHorizontal: 24, paddingVertical: 14 },
  claimBtnText: { color: colors.white, fontWeight: '700', fontSize: SIZES.base },
  topBar: { margin: 16, marginBottom: 8, backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 16, ...SHADOWS.md },
  topGroupId: { fontSize: SIZES.base, fontWeight: '700', color: colors.text },
  topCount: { fontSize: SIZES.sm, color: colors.textMid, marginTop: 2 },
  routeText: { fontSize: SIZES.xs, color: colors.primary, fontWeight: '700', marginTop: 4 },
  errorText: { color: colors.error, fontSize: SIZES.xs, marginTop: 4 },
  mapCard: { marginHorizontal: 16, marginBottom: 12, backgroundColor: colors.surface, borderRadius: RADIUS.xxl, padding: 6, overflow: 'hidden', ...SHADOWS.md },
  mapFallback: { height: 260, alignItems: 'center', justifyContent: 'center' },
  mapFallbackText: { color: colors.textMid, fontSize: SIZES.sm },
  listPanel: { flex: 1, backgroundColor: colors.surface, marginHorizontal: 16, marginBottom: 16, borderRadius: RADIUS.xxl, padding: 20, ...SHADOWS.lg },
  listTitle: { fontSize: SIZES.base, fontWeight: '700', color: colors.text, marginBottom: 12 },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12 },
  listRowActive: { backgroundColor: `${colors.primary}08`, borderRadius: RADIUS.lg, paddingHorizontal: 8 },
  listNum: { width: 32, height: 32, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center' },
  listNumText: { fontWeight: '800', fontSize: SIZES.sm },
  listOrderId: { fontSize: SIZES.sm, fontWeight: '700', color: colors.text },
  listStatus: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2 },
  startBtn: { backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.lg, alignItems: 'center' },
  startBtnText: { color: colors.white, fontWeight: '800', fontSize: SIZES.xs },
  deliverBtn: { backgroundColor: colors.successSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.lg, alignItems: 'center' },
  deliverBtnText: { color: colors.success, fontWeight: '800', fontSize: SIZES.xs },
});


