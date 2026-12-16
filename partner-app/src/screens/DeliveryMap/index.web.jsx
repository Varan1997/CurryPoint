import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList } from 'react-native';
import { unstable_createElement as createHostElement } from 'react-native-web';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { groupAPI, partnerAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { fetchRoute, formatDistance, formatDuration } from '../../utils/route';
import { Ionicons } from '@expo/vector-icons';

function projectPoints(coords, width, height) {
  if (!coords.length) return '';
  const lats = coords.map((p) => p[0]);
  const lngs = coords.map((p) => p[1]);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const spanLat = Math.max(maxLat - minLat, 0.0005);
  const spanLng = Math.max(maxLng - minLng, 0.0005);
  const pad = 28;
  return coords.map(([lat, lng]) => {
    const x = pad + ((lng - minLng) / spanLng) * (width - pad * 2);
    const y = height - pad - ((lat - minLat) / spanLat) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

function buildMapHtml(points, route, colors) {
  const routeCoords = route?.coordinates?.length
    ? route.coordinates.map((p) => [p.latitude, p.longitude])
    : [];
  const markers = points.map((p) => [p.lat, p.lng]);
  const all = routeCoords.length > 1 ? routeCoords : markers;
  const projectedRoute = projectPoints(routeCoords, 800, 400);
  const projectedMarkers = projectPoints(markers, 800, 400);
  const markerEls = markers.map((p, i) => {
    const xy = projectPoints([p], 800, 400).split(',');
    return `<circle cx="${xy[0]}" cy="${xy[1]}" r="8" fill="${i === 0 ? colors.primary : colors.success}" stroke="${colors.white}" stroke-width="3"/>`;
  }).join('');

  return `<!doctype html><html><head><meta charset="utf-8"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>
  html,body,#map{height:100%;margin:0;background:${colors.background}}
  .leaflet-container{background:${colors.background}}
  #fallback{display:none;width:100%;height:100%;background:${colors.surfaceAlt}}
</style>
</head><body>
<div id="map"></div>
<svg id="fallback" viewBox="0 0 800 400" preserveAspectRatio="xMidYMid meet">
  <polyline points="${projectedRoute}" fill="none" stroke="${colors.primary}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
  ${markerEls}
  <text x="16" y="26" fill="${colors.textMid}" font-size="14" font-family="sans-serif">Route preview</text>
</svg>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
(function(){
  var markers = ${JSON.stringify(markers)};
  var route = ${JSON.stringify(routeCoords)};
  if (typeof L === 'undefined') {
    document.getElementById('fallback').style.display = 'block';
    return;
  }
  try {
    var map = L.map('map');
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors', maxZoom: 19
    }).addTo(map);
    if (route.length > 1) {
      L.polyline(route, { color: '${colors.primary}', weight: 5, opacity: 0.9 }).addTo(map);
    }
    markers.forEach(function(p, i){
      L.circleMarker(p, { radius: 8, color: '${colors.white}', weight: 2,
        fillColor: i === 0 ? '${colors.primary}' : '${colors.success}', fillOpacity: 1 })
        .bindPopup(i === 0 ? 'Pickup Point' : 'Delivery #' + i).addTo(map);
    });
    var all = route.length > 1 ? route : markers;
    if (all.length > 1) {
      map.fitBounds(L.latLngBounds(all).pad(0.2));
    } else if (all.length === 1) {
      map.setView(all[0], 15);
    }
  } catch (e) {
    document.getElementById('map').style.display = 'none';
    document.getElementById('fallback').style.display = 'block';
  }
})();
</script></body></html>`;
}

export default function DeliveryMapScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { partner } = useSelector((s) => s.auth);
  const [group, setGroup] = useState(null);
  const [pickup, setPickup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showList, setShowList] = useState(true);
  const [route, setRoute] = useState(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let cancelled = false;
    const loadGroup = async () => {
      setLoading(true);
      setError(null);
      try {
        const me = await partnerAPI.getMe();
        const fresh = me.data.data || {};
        const activeGroupId = fresh.activeGroupId;
        const bu = fresh.businessUnit;
        if (!cancelled) {
          setPickup(bu?.lat != null && bu?.lng != null
            ? { lat: bu.lat, lng: bu.lng }
            : null);
        }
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
    loadGroup();
    return () => { cancelled = true; };
  }, [partner?.activeGroupId]);

  const orders = group?.orderIds || [];
  const pendingOrders = orders.filter((o) => o.status === 'out_for_delivery');

  const points = useMemo(() => {
    const list = [];
    const fp = group?.foodPoint?.location?.coordinates;
    if (fp?.length >= 2) list.push({ lat: fp[1], lng: fp[0] });
    else if (pickup) list.push({ lat: pickup.lat, lng: pickup.lng });
    orders.forEach((o) => {
      const c = o?.deliveryLocation?.coordinates;
      if (c?.length >= 2) list.push({ lat: c[1], lng: c[0] });
    });
    return list;
  }, [group, pickup, orders]);

  useEffect(() => {
    let cancelled = false;
    if (points.length < 2) {
      setRoute(null);
      return undefined;
    }
    fetchRoute(points.map((p) => ({ latitude: p.lat, longitude: p.lng })))
      .then((r) => { if (!cancelled) setRoute(r); });
    return () => { cancelled = true; };
  }, [points]);

  if (loading) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.noGroupEmoji}>🗺️</Text>
        <Text style={styles.loadingText}>Loading your map…</Text>
      </View>
    );
  }

  if (!group) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.noGroupEmoji}>🗺️</Text>
        <Text style={styles.noGroupText}>No Active Group</Text>
        <Text style={styles.noGroupSub}>{error || 'Claim a delivery group first to see delivery details.'}</Text>
        <TouchableOpacity style={styles.claimBtn} onPress={() => navigation.navigate('Groups')}>
          <Text style={styles.claimBtnText}>View Available Groups</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <View style={styles.topInfo}>
          <Text style={styles.topGroupId}>Group #{String(group._id || '').slice(-6).toUpperCase()}</Text>
          <Text style={styles.topCount}>📦 {pendingOrders.length} remaining of {orders.length}</Text>
          {route && (
            <Text style={styles.routeText}>
              {`🚗 ${formatDistance(route.distance)}`}{route.duration ? ` · ${formatDuration(route.duration)}` : ''}
              {route.fallback ? ' · offline' : ''}
            </Text>
          )}
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>
        <TouchableOpacity style={styles.listToggle} onPress={() => setShowList(!showList)}>
          <Ionicons name={showList ? 'chevron-up' : 'list-outline'} size={22} color={colors.white} />
        </TouchableOpacity>
      </View>

      <View style={styles.mapCard}>
        {points.length > 0 ? createHostElement('iframe', {
          key: `${group._id}-${route?.fallback}-${points.length}`,
          srcDoc: buildMapHtml(points, route, colors),
          title: 'Delivery map',
          style: { width: '100%', height: 260, border: 0, borderRadius: 16 },
        }) : (
          <View style={styles.mapFallback}>
            <Ionicons name="location-outline" size={26} color={colors.textMid} />
            <Text style={styles.mapFallbackText}>No delivery locations available</Text>
          </View>
        )}
      </View>

      {showList && (
        <View style={styles.listPanel}>
          <Text style={styles.listTitle}>Delivery List</Text>
          <FlatList
            data={orders}
            keyExtractor={(o, i) => o._id || String(i)}
            renderItem={({ item, index }) => (
              <TouchableOpacity
                style={styles.listRow}
                onPress={() => navigation.navigate('OrderDetails', { order: item, group })}
              >
                <View style={[styles.listNum, { backgroundColor: item.status === 'delivered' ? `${colors.success}20` : `${colors.primary}20` }]}>
                  <Text style={[styles.listNumText, { color: item.status === 'delivered' ? colors.success : colors.primary }]}>{index + 1}</Text>
                </View>
                <View style={styles.listInfo}>
                  <Text style={styles.listOrderId}>#{(item._id || '').slice(-6).toUpperCase()}</Text>
                  <Text style={styles.listStatus}>{String(item.status || '').replace(/_/g, ' ')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMid} />
              </TouchableOpacity>
            )}
          />
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  noGroupEmoji: { fontSize: 56, marginBottom: 16 },
  noGroupText: { fontSize: SIZES.xl, fontWeight: '800', color: colors.text, marginBottom: 8 },
  noGroupSub: { fontSize: SIZES.base, color: colors.textMid, textAlign: 'center', marginBottom: 24 },
  loadingText: { fontSize: SIZES.base, color: colors.textMid, fontWeight: '600' },
  claimBtn: { backgroundColor: colors.primary, borderRadius: RADIUS.xl, paddingHorizontal: 24, paddingVertical: 14 },
  claimBtnText: { color: colors.white, fontWeight: '700', fontSize: SIZES.base },
  topBar: { margin: 16, marginBottom: 8, backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', ...SHADOWS.md },
  topInfo: { flex: 1, paddingRight: 12 },
  topGroupId: { fontSize: SIZES.base, fontWeight: '700', color: colors.text },
  topCount: { fontSize: SIZES.sm, color: colors.textMid, marginTop: 2 },
  routeText: { fontSize: SIZES.xs, color: colors.primary, fontWeight: '700', marginTop: 4 },
  errorText: { color: colors.error, fontSize: SIZES.xs, marginTop: 4 },
  listToggle: { width: 40, height: 40, borderRadius: RADIUS.full, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  mapCard: { marginHorizontal: 16, marginBottom: 12, backgroundColor: colors.surface, borderRadius: RADIUS.xxl, padding: 6, overflow: 'hidden', ...SHADOWS.md },
  mapFallback: { height: 260, alignItems: 'center', justifyContent: 'center', gap: 10 },
  mapFallbackText: { color: colors.textMid, fontSize: SIZES.sm },
  listPanel: { flex: 1, backgroundColor: colors.surface, marginHorizontal: 16, marginBottom: 16, borderRadius: RADIUS.xxl, padding: 20, ...SHADOWS.lg },
  listTitle: { fontSize: SIZES.base, fontWeight: '700', color: colors.text, marginBottom: 12 },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12 },
  listNum: { width: 32, height: 32, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center' },
  listNumText: { fontWeight: '800', fontSize: SIZES.sm },
  listInfo: { flex: 1 },
  listOrderId: { fontSize: SIZES.sm, fontWeight: '700', color: colors.text },
  listStatus: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2, textTransform: 'capitalize' },
});
