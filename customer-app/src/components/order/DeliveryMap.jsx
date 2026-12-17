import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useTheme } from '../../utils/theme';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { fetchRoute, formatDistance, formatDuration } from '../../utils/route';

const makeStyles = (colors) => StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 12, marginBottom: 16, ...SHADOWS.sm },
  heading: { marginBottom: 10 },
  title: { fontSize: SIZES.md, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2 },
  map: { height: 220, borderRadius: RADIUS.lg, position: 'relative' },
  routeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10 },
  routeText: { fontSize: SIZES.sm, fontWeight: '700', color: colors.primary },
  routeNote: { fontSize: SIZES.xs, color: colors.textLight },
  loadingOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  loadingText: { fontSize: SIZES.sm, color: colors.textMid, fontWeight: '600' },
  permissionContainer: { alignItems: 'center', padding: 24 },
  permissionText: { fontSize: SIZES.base, color: colors.text, fontWeight: '600', marginBottom: 4 },
  permissionNote: { fontSize: SIZES.xs, color: colors.textLight, textAlign: 'center', lineHeight: 18 },
});

export default function DeliveryMap({ order }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [route, setRoute] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const mapRef = useRef(null);

  const points = useMemo(() => {
    const list = [];
    const bu = order?.businessUnit;
    console.log('[DeliveryMap] Business Unit:', bu);

    // Get coordinates from businessUnit (backend adds them if missing)
    const buLat = bu?.lat;
    const buLng = bu?.lng;

    if (buLat != null && buLng != null && !isNaN(buLat) && !isNaN(buLng)) {
      list.push({
        latitude: parseFloat(buLat),
        longitude: parseFloat(buLng),
        label: bu?.name || 'Pickup Point'
      });
      console.log('[DeliveryMap] Added pickup point:', list[0]);
    } else {
      console.log('[DeliveryMap] Missing BU coordinates:', { lat: buLat, lng: buLng, name: bu?.name });
    }

    const c = order?.deliveryLocation?.coordinates;
    console.log('[DeliveryMap] Delivery Location coordinates:', c);

    if (c?.length >= 2) {
      list.push({
        latitude: parseFloat(c[1]),
        longitude: parseFloat(c[0]),
        label: 'Your Delivery Location'
      });
      console.log('[DeliveryMap] Added delivery point:', list[1]);
    } else {
      console.log('[DeliveryMap] Missing delivery coordinates:', c);
    }

    console.log('[DeliveryMap] Total points:', list.length);
    return list;
  }, [order]);

  // Fetch route on mount
  useEffect(() => {
    if (points.length < 2) {
      console.log('[DeliveryMap] Not enough points:', points.length);
      setRoute(null);
      return;
    }

    setLoadingRoute(true);
    fetchRoute(points).then((r) => {
      console.log('[DeliveryMap] Route fetched:', r);
      setRoute(r);
      setLoadingRoute(false);
    }).catch(err => {
      console.log('[DeliveryMap] Route fetch error:', err);
      setRoute({
        coordinates: points,
        distance: 0,
        duration: null,
        fallback: true,
      });
      setLoadingRoute(false);
    });
  }, [points]);

  // Auto-fit map to route points after they load
  useEffect(() => {
    if (points.length < 2 || !route || !mapRef.current) return;
    const timer = setTimeout(() => {
      mapRef.current?.fitToCoordinates(points, {
        edgePadding: { top: 60, right: 40, bottom: 60, left: 40 },
        animated: true,
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [points, route]);

  if (points.length < 2) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>Missing location data</Text>
        <Text style={styles.permissionNote}>
          {points.length === 0
            ? 'No pickup or delivery location available'
            : 'Delivery route cannot be shown'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text style={styles.title}>🛵 Delivery Route</Text>
        <Text style={styles.subtitle}>{order?.businessUnit?.name || 'Pickup'} → Your location</Text>
      </View>

      {loadingRoute && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Loading route...</Text>
        </View>
      )}

      <MapView ref={mapRef} style={styles.map} initialRegion={{
        latitude: points[0].latitude,
        longitude: points[0].longitude,
        latitudeDelta: 0.06,
        longitudeDelta: 0.06,
      }}>
        {route && (
          <Polyline
            coordinates={route.coordinates}
            strokeColor={colors.primary}
            strokeWidth={5}
            lineCap="round"
            lineJoin="round"
          />
        )}
        {points.map((p, i) => (
          <Marker
            key={i}
            coordinate={{ latitude: p.latitude, longitude: p.longitude }}
            title={p.label}
            pinColor={i === 0 ? colors.primary : colors.success}
          />
        ))}
      </MapView>

      {route && (
        <View style={styles.routeRow}>
          <Text style={styles.routeText}>{`🚗 ${formatDistance(route.distance)}`}{route.duration ? ` · ${formatDuration(route.duration)}` : ''}</Text>
          <Text style={styles.routeNote}>{route.fallback ? 'Straight-line estimate' : 'Road route'}</Text>
        </View>
      )}
    </View>
  );
}
