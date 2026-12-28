import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { formatDistance } from '../../utils/route';

const makeStyles = (colors) => StyleSheet.create({
  card:        { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 12, marginBottom: 16, ...SHADOWS.sm },
  headingRow:  { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 10 },
  heading:     { flex: 1 },
  title:       { fontSize: SIZES.md, fontWeight: '800', color: colors.text },
  subtitle:    { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2 },
  expandBtn:   { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 7, borderRadius: RADIUS.full },
  expandText:  { fontSize: 11, fontWeight: '800', color: colors.primary },
  mapWrap:     { height: 260, borderRadius: RADIUS.lg, overflow: 'hidden', backgroundColor: '#eef2f7' },
  expandOverlay:{ position: 'absolute', right: 10, bottom: 10, width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(31,41,55,0.82)', alignItems: 'center', justifyContent: 'center' },
  noData:      { alignItems: 'center', padding: 24 },
  noDataTitle: { fontSize: SIZES.base, color: colors.text, fontWeight: '600', marginBottom: 4 },
  noDataNote:  { fontSize: SIZES.xs, color: colors.textLight, textAlign: 'center', lineHeight: 18 },
  etaRow:      { flexDirection: 'row', gap: 8, marginTop: 10 },
  etaPill:     { flex: 1, backgroundColor: colors.background, borderRadius: RADIUS.md, paddingVertical: 10, paddingHorizontal: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  etaValue:    { fontSize: SIZES.base, fontWeight: '900', color: colors.text },
  etaLabel:    { fontSize: 10, color: colors.textMid, fontWeight: '700', marginTop: 2, textTransform: 'uppercase' },
  liveDot:     { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  liveRow:     { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  liveText:    { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '600', flex: 1 },
  legendRow:   { flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 10 },
  legendItem:  { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot:   { width: 8, height: 8, borderRadius: 4 },
  legendText:  { fontSize: 10, color: colors.textMid, fontWeight: '600' },

  // Full screen modal
  modal:       { flex: 1, backgroundColor: colors.background },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalTitle:  { fontSize: SIZES.lg, fontWeight: '900', color: colors.text },
  modalSub:    { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2 },
  closeBtn:    { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  modalMap:    { flex: 1 },
  modalBottom: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
});

const toNum = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const haversineMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const formatEta = (minutes) => {
  if (minutes == null || !Number.isFinite(minutes)) return '--';
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m ? `${h}h ${m}m` : `${h}h`;
};

export default function DeliveryMap({ order, partnerLocation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const [full, setFull] = useState(false);
  const [routeInfo, setRouteInfo] = useState(null);

  const { pickup, delivery, partner } = useMemo(() => {
    const bu = order?.businessUnit;
    const pickupPt = (bu?.lat != null && bu?.lng != null)
      ? { lat: toNum(bu.lat), lng: toNum(bu.lng), label: bu.name || 'Curry4U Kitchen' }
      : null;
    const c = order?.deliveryLocation?.coordinates;
    const deliveryPt = (c?.length >= 2)
      ? { lat: toNum(c[1]), lng: toNum(c[0]), label: 'Your Delivery Location' }
      : null;
    const p = (partnerLocation?.lat != null && partnerLocation?.lng != null)
      ? { lat: toNum(partnerLocation.lat), lng: toNum(partnerLocation.lng), updatedAt: partnerLocation.updatedAt, live: true }
      : null;
    return {
      pickup: pickupPt?.lat != null ? pickupPt : null,
      delivery: deliveryPt?.lat != null ? deliveryPt : null,
      partner: p?.lat != null ? p : null,
    };
  }, [order, partnerLocation]);

  // Show premium rider pin even before live GPS: when out for delivery, place at pickup as starting point.
  const rider = useMemo(() => {
    if (partner) return partner;
    const status = order?.status;
    if (pickup && ['out_for_delivery', 'grouped', 'confirmed'].includes(status)) {
      return { lat: pickup.lat, lng: pickup.lng, isFallback: true };
    }
    return null;
  }, [partner, pickup, order?.status]);

  // Reset road-route info when endpoints change (new route will be posted by WebView)
  useEffect(() => {
    setRouteInfo(null);
  }, [rider?.lat, rider?.lng, delivery?.lat, delivery?.lng, pickup?.lat, pickup?.lng]);

  const onRouteMessage = (e) => {
    try {
      const msg = JSON.parse(e?.nativeEvent?.data || '{}');
      if (msg.type === 'route' && Number.isFinite(msg.distanceMeters) && Number.isFinite(msg.durationSeconds)) {
        setRouteInfo({ distanceMeters: msg.distanceMeters, durationSeconds: msg.durationSeconds });
      }
    } catch {}
  };

  if (!delivery && !pickup) {
    return (
      <View style={styles.noData}>
        <Text style={styles.noDataTitle}>Location not available</Text>
        <Text style={styles.noDataNote}>Delivery route will appear once location data is available.</Text>
      </View>
    );
  }

  // Primary distance/ETA: road route (OSRM) -> fallback to haversine estimate.
  const fallbackDistance = rider && delivery
    ? haversineMeters(rider.lat, rider.lng, delivery.lat, delivery.lng)
    : (pickup && delivery ? haversineMeters(pickup.lat, pickup.lng, delivery.lat, delivery.lng) : null);
  const distanceMeters = routeInfo?.distanceMeters ?? fallbackDistance;
  const etaMins = routeInfo?.durationSeconds != null
    ? Math.max(1, Math.round(routeInfo.durationSeconds / 60))
    : (fallbackDistance != null ? Math.max(2, Math.min(120, Math.ceil((fallbackDistance / 18000) * 60 + 2))) : null);

  const points = [pickup, delivery, rider].filter(Boolean);
  const boundsPts = points.map((p) => `[${p.lat}, ${p.lng}]`).join(', ');

  const riderLabel = rider?.live ? 'Delivery partner (live)' : 'Delivery partner';
  const markers = [
    pickup ? `L.marker([${pickup.lat}, ${pickup.lng}], {icon: kitchenIcon, zIndexOffset: 100}).addTo(map).bindTooltip('${pickup.label.replace(/'/g, "\\'")}', {direction:'top', offset:[0,-22], className:'pin-tip'});` : '',
    delivery ? `L.marker([${delivery.lat}, ${delivery.lng}], {icon: homeIcon, zIndexOffset: 200}).addTo(map).bindTooltip('Your delivery location', {direction:'top', offset:[0,-24], className:'pin-tip home-tip'});` : '',
    rider ? `L.marker([${rider.lat}, ${rider.lng}], {icon: riderIcon, zIndexOffset: 500}).addTo(map).bindTooltip('${riderLabel}', {permanent:true, direction:'top', offset:[0,-34], className:'rider-tip'});` : '',
  ].filter(Boolean).join('\n    ');

  // Route endpoints: prefer rider -> delivery, else pickup -> delivery
  const routeFrom = rider || (pickup && delivery ? pickup : null);
  const routeTo = (rider || pickup) && delivery ? delivery : null;
  const routeFromJs = routeFrom ? `[${routeFrom.lat}, ${routeFrom.lng}]` : 'null';
  const routeToJs = routeTo ? `[${routeTo.lat}, ${routeTo.lng}]` : 'null';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body, #map { width: 100%; height: 100%; background: #eef2f7; }
    .leaflet-tooltip.pin-tip {
      background: #1F2937; color: #fff; border: none; border-radius: 10px;
      padding: 5px 9px; font-size: 11px; font-weight: 700;
      box-shadow: 0 4px 10px rgba(0,0,0,0.18);
    }
    .leaflet-tooltip.pin-tip:before { border-top-color: #1F2937 !important; }
    .leaflet-tooltip.home-tip { background: #15803D; }
    .leaflet-tooltip.home-tip:before { border-top-color: #15803D !important; }
    .leaflet-tooltip.rider-tip {
      background: #DC2626; color: #fff; border: none; border-radius: 10px;
      padding: 6px 10px; font-size: 11px; font-weight: 800;
      box-shadow: 0 6px 14px rgba(220,38,38,0.35);
    }
    .leaflet-tooltip.rider-tip:before { border-top-color: #DC2626 !important; }
    @keyframes pulse {
      0% { transform: scale(0.85); opacity: 0.9; }
      70% { transform: scale(1.9); opacity: 0; }
      100% { transform: scale(1.9); opacity: 0; }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    var kitchenIcon = L.divIcon({
      className: '',
      html: '<div style="position:relative;width:44px;height:54px;">'
        + '<div style="position:absolute;left:2px;top:0;width:40px;height:40px;border-radius:20px 20px 20px 6px;transform:rotate(-45deg);background:linear-gradient(135deg,#FB7185,#DC2626);border:3px solid #fff;box-shadow:0 8px 16px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(45deg);font-size:18px;line-height:1;">&#127858;</span></div>'
        + '<div style="position:absolute;left:14px;bottom:2px;width:10px;height:10px;border-radius:5px;background:#DC2626;opacity:0.25;"></div>'
        + '</div>',
      iconSize:[44,54], iconAnchor:[10,44], tooltipAnchor:[18,-30]
    });

    var homeIcon = L.divIcon({
      className: '',
      html: '<div style="position:relative;width:46px;height:56px;">'
        + '<div style="position:absolute;left:2px;top:0;width:42px;height:42px;border-radius:21px 21px 21px 6px;transform:rotate(-45deg);background:linear-gradient(135deg,#4ADE80,#16A34A);border:3px solid #fff;box-shadow:0 8px 16px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(45deg);font-size:19px;line-height:1;">&#127968;</span></div>'
        + '<div style="position:absolute;left:15px;bottom:2px;width:10px;height:10px;border-radius:5px;background:#16A34A;opacity:0.25;"></div>'
        + '</div>',
      iconSize:[46,56], iconAnchor:[10,46], tooltipAnchor:[18,-32]
    });

    var riderIcon = L.divIcon({
      className: '',
      html: '<div style="position:relative;width:72px;height:72px;">'
        + '<div style="position:absolute;left:11px;top:11px;width:50px;height:50px;border-radius:25px;background:rgba(220,38,38,0.18);animation:pulse 1.8s infinite;"></div>'
        + '<div style="position:absolute;left:15px;top:15px;width:42px;height:42px;border-radius:21px;background:linear-gradient(180deg,#1F2937,#111827);border:3px solid #DC2626;box-shadow:0 10px 20px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-size:22px;line-height:1;">&#128757;</div>'
        + '<div style="position:absolute;right:6px;bottom:10px;width:22px;height:22px;border-radius:8px;background:#F59E0B;border:2px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;font-size:11px;line-height:1;">&#128230;</div>'
        + '</div>',
      iconSize:[72,72], iconAnchor:[36,40], tooltipAnchor:[0,-30]
    });

    ${markers}

    var pts = [${boundsPts}];
    var routeFrom = ${routeFromJs};
    var routeTo = ${routeToJs};

    function fitTo(latlngs) {
      try {
        var b = L.latLngBounds(latlngs);
        pts.forEach(function(p){ b.extend(p); });
        map.fitBounds(b, {padding:[48,48]});
      } catch(e) {
        if (pts.length === 1) map.setView(pts[0], 16);
      }
    }

    function drawFallback() {
      if (routeFrom && routeTo) {
        L.polyline([routeFrom, routeTo], {color:'#111827', weight:4, opacity:0.45, dashArray:'8,10', lineCap:'round'}).addTo(map);
      }
      if (pts.length === 1) map.setView(pts[0], 16); else fitTo(pts);
    }

    if (routeFrom && routeTo) {
      var url = 'https://router.project-osrm.org/route/v1/driving/'
        + routeFrom[1] + ',' + routeFrom[0] + ';'
        + routeTo[1] + ',' + routeTo[0]
        + '?overview=full&geometries=geojson&alternatives=true&steps=false';
      fetch(url)
        .then(function(r){ return r.json(); })
        .then(function(d){
          if (d && d.routes && d.routes.length) {
            var best = d.routes[0];
            for (var i = 1; i < d.routes.length; i++) {
              if (d.routes[i].distance < best.distance) best = d.routes[i];
            }
            if (best.geometry && best.geometry.coordinates) {
              var coords = best.geometry.coordinates.map(function(c){ return [c[1], c[0]]; });
              L.polyline(coords, {color:'#111827', weight:5, opacity:0.95, lineCap:'round', lineJoin:'round'}).addTo(map);
              fitTo(coords);
              if (window.ReactNativeWebView) {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'route',
                  distanceMeters: best.distance,
                  durationSeconds: best.duration
                }));
              }
            } else {
              drawFallback();
            }
          } else {
            drawFallback();
          }
        })
        .catch(function(){ drawFallback(); });
    } else {
      if (pts.length === 1) map.setView(pts[0], 16); else fitTo(pts);
    }
  </script>
</body>
</html>`;

  const title = rider ? 'Live Delivery Tracking' : 'Delivery Route';
  const subtitle = rider
    ? (rider.live ? 'Your delivery partner is on the way with your order' : 'Delivery partner assigned — waiting for live GPS')
    : (pickup && delivery ? `${pickup.label} -> ${delivery.label}` : 'Tracking will appear when delivery starts');

  const liveText = rider?.live
    ? `Live location updating${rider.updatedAt ? ` • ${new Date(rider.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}`
    : (rider
      ? 'Showing partner at pickup — live GPS updates when partner shares location'
      : (distanceMeters != null ? 'Live partner location appears after pickup' : 'Waiting for location data'));

  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <View style={styles.heading}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <TouchableOpacity style={styles.expandBtn} onPress={() => setFull(true)} activeOpacity={0.85}>
          <Ionicons name="expand-outline" size={15} color={colors.primary} />
          <Text style={styles.expandText}>Full screen</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.mapWrap}>
        <WebView
          source={{ html }}
          style={{ flex: 1, backgroundColor: '#eef2f7' }}
          scrollEnabled={false}
          javaScriptEnabled
          originWhitelist={['*']}
          onMessage={onRouteMessage}
        />
        <TouchableOpacity style={styles.expandOverlay} onPress={() => setFull(true)} activeOpacity={0.85}>
          <Ionicons name="scan-outline" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#DC2626' }]} /><Text style={styles.legendText}>Pickup</Text></View>
        <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#111827' }]} /><Text style={styles.legendText}>Partner</Text></View>
        <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#16A34A' }]} /><Text style={styles.legendText}>Your home</Text></View>
      </View>

      <View style={styles.etaRow}>
        <View style={styles.etaPill}>
          <Text style={styles.etaValue}>{formatEta(etaMins)}</Text>
          <Text style={styles.etaLabel}>Est. arrival</Text>
        </View>
        <View style={styles.etaPill}>
          <Text style={styles.etaValue}>{distanceMeters != null ? formatDistance(distanceMeters) : '--'}</Text>
          <Text style={styles.etaLabel}>{routeInfo ? 'Road distance' : (rider ? 'Partner away' : 'Distance')}</Text>
        </View>
      </View>

      <View style={styles.liveRow}>
        <View style={[styles.liveDot, { backgroundColor: rider?.live ? '#16A34A' : '#D97706' }]} />
        <Text style={styles.liveText}>{liveText}</Text>
      </View>

      <Modal visible={full} animationType="slide" onRequestClose={() => setFull(false)}>
        <View style={[styles.modal, { paddingTop: insets.top }]}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.modalTitle}>{title}</Text>
              <Text style={styles.modalSub} numberOfLines={1}>{subtitle}</Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setFull(false)}>
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.modalMap}>
            <WebView
              source={{ html }}
              style={{ flex: 1, backgroundColor: '#eef2f7' }}
              scrollEnabled={false}
              javaScriptEnabled
              originWhitelist={['*']}
              onMessage={onRouteMessage}
            />
          </View>

          <View style={[styles.modalBottom, { paddingBottom: Math.max(insets.bottom, 14) }]}>
            <View style={styles.legendRow}>
              <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#DC2626' }]} /><Text style={styles.legendText}>Pickup</Text></View>
              <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#111827' }]} /><Text style={styles.legendText}>Partner</Text></View>
              <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#16A34A' }]} /><Text style={styles.legendText}>Your home</Text></View>
            </View>
            <View style={styles.etaRow}>
              <View style={styles.etaPill}>
                <Text style={styles.etaValue}>{formatEta(etaMins)}</Text>
                <Text style={styles.etaLabel}>Est. arrival</Text>
              </View>
              <View style={styles.etaPill}>
                <Text style={styles.etaValue}>{distanceMeters != null ? formatDistance(distanceMeters) : '--'}</Text>
                <Text style={styles.etaLabel}>{routeInfo ? 'Road distance' : (rider ? 'Partner away' : 'Distance')}</Text>
              </View>
            </View>
            <View style={[styles.liveRow, { marginTop: 10, marginBottom: 4 }]}>
              <View style={[styles.liveDot, { backgroundColor: rider?.live ? '#16A34A' : '#D97706' }]} />
              <Text style={styles.liveText}>{liveText}</Text>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
