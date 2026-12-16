import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useTheme } from '../../utils/theme';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { fetchRoute, formatDistance, formatDuration } from '../../utils/route';

export default function DeliveryMap({ order }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [route, setRoute] = useState(null);
  const mapRef = useRef(null);

  const points = useMemo(() => {
    const list = [];
    const bu = order?.businessUnit;
    if (bu?.lat != null && bu?.lng != null) {
      list.push({ latitude: bu.lat, longitude: bu.lng, label: bu.name || 'Pickup Point' });
    }
    const c = order?.deliveryLocation?.coordinates;
    if (c?.length >= 2) {
      list.push({ latitude: c[1], longitude: c[0], label: 'Your Delivery Location' });
    }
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

  useEffect(() => {
    if (points.length < 2) return undefined;
    const timer = setTimeout(() => {
      mapRef.current?.fitToCoordinates(points, {
        edgePadding: { top: 60, right: 40, bottom: 60, left: 40 },
        animated: true,
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [points, route]);

  if (points.length < 2) return null;

  const initial = {
    latitude: points[0].latitude,
    longitude: points[0].longitude,
    latitudeDelta: 0.06,
    longitudeDelta: 0.06,
  };

  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text style={styles.title}>🛵 Delivery Route</Text>
        <Text style={styles.subtitle}>{order?.businessUnit?.name || 'Pickup'} → Your location</Text>
      </View>

      <MapView ref={mapRef} style={styles.map} initialRegion={initial} showsUserLocation>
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

const makeStyles = (colors) => StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 12, marginBottom: 16, ...SHADOWS.sm },
  heading: { marginBottom: 10 },
  title: { fontSize: SIZES.md, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2 },
  map: { height: 220, borderRadius: RADIUS.lg },
  routeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10 },
  routeText: { fontSize: SIZES.sm, fontWeight: '700', color: colors.primary },
  routeNote: { fontSize: SIZES.xs, color: colors.textLight },
});
