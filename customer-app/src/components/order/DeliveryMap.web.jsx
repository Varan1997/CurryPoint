import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { unstable_createElement as createHostElement } from 'react-native-web';
import { useTheme } from '../../utils/theme';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { fetchRoute, formatDistance, formatDuration } from '../../utils/route';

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
  const markers = points.map((p) => [p.latitude, p.longitude]);
  const all = routeCoords.length > 1 ? routeCoords : markers;
  const projectedRoute = projectPoints(routeCoords, 800, 400);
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
  var all = route.length > 1 ? route : markers;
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
        .bindPopup(i === 0 ? 'Pickup Point' : 'Your Delivery Location').addTo(map);
    });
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

export default function DeliveryMap({ order }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [route, setRoute] = useState(null);

  const points = useMemo(() => {
    const list = [];
    const bu = order?.businessUnit;
    if (bu?.lat != null && bu?.lng != null) {
      list.push({ latitude: bu.lat, longitude: bu.lng });
    }
    const c = order?.deliveryLocation?.coordinates;
    if (c?.length >= 2) list.push({ latitude: c[1], longitude: c[0] });
    return list;
  }, [order]);

  useEffect(() => {
    let cancelled = false;
    if (points.length < 2) {
      setRoute(null);
      return undefined;
    }
    fetchRoute(points).then((r) => { if (!cancelled) setRoute(r); });
    return () => { cancelled = true; };
  }, [points]);

  if (points.length < 2) return null;

  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text style={styles.title}>🛵 Delivery Route</Text>
        <Text style={styles.subtitle}>{order?.businessUnit?.name || 'Pickup'} → Your location</Text>
      </View>
      {createHostElement('iframe', {
        key: `${order?._id}-${route?.fallback}-${points.length}`,
        srcDoc: buildMapHtml(points, route, colors),
        title: 'Delivery route',
        style: { width: '100%', height: 220, border: 0, borderRadius: 12 },
      })}
      {route && (
        <View style={styles.routeRow}>
          <Text style={styles.routeText}>
            {`🚗 ${formatDistance(route.distance)}`}{route.duration ? ` · ${formatDuration(route.duration)}` : ''}
          </Text>
          <Text style={styles.routeNote}>{route.fallback ? 'Straight-line estimate' : 'Road route'}</Text>
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 12, marginBottom: 16, ...SHADOWS.sm },
  heading: { marginBottom: 10 },
  title: { fontSize: SIZES.md, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2 },
  routeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10 },
  routeText: { fontSize: SIZES.sm, fontWeight: '700', color: colors.primary },
  routeNote: { fontSize: SIZES.xs, color: colors.textLight },
});
