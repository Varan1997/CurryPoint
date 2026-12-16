const { booleanPointInPolygon } = require('@turf/boolean-point-in-polygon');
const { point, polygon, featureCollection } = require('@turf/helpers');

const toRad = (deg) => (deg * Math.PI) / 180;

/**
 * Check if a point (lat, lng) is within a circle defined by center and radius.
 * Uses the Haversine formula.
 */
const isPointInRadius = (lat, lng, centerLat, centerLng, radiusMeters) => {
  const R = 6371000; // Earth radius in meters
  const dLat = toRad(lat - centerLat);
  const dLng = toRad(lng - centerLng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(centerLat)) *
      Math.cos(toRad(lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return distance <= radiusMeters;
};

// Turf expects [lng, lat] rings and a closed ring (first point repeated).
const toTurfPolygon = (points) => {
  if (!Array.isArray(points) || points.length < 3) return null;
  const ring = points
    .filter(p => Number.isFinite(p?.lng) && Number.isFinite(p?.lat))
    .map(p => [p.lng, p.lat]);
  if (ring.length < 3) return null;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push([...first]);
  return polygon([ring]);
};

/**
 * Point-in-polygon using Turf.js instead of hand-written ray casting.
 */
const isPointInPolygon = (lat, lng, points) => {
  const poly = toTurfPolygon(points);
  if (!poly || !Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return booleanPointInPolygon(point([lng, lat]), poly);
};

/**
 * Calculate distance in metres between two coordinates.
 */
const distanceMeters = (lat1, lng1, lat2, lng2) => {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// ── GeoJSON helpers shared by the API responses ─────────────────────────────
const toGeoJsonPolygon = (points, properties = {}) => {
  const poly = toTurfPolygon(points);
  if (!poly) return null;
  return { type: 'Feature', geometry: poly.geometry, properties };
};

const toGeoJsonPoint = (p, properties = {}) => point([p.lng, p.lat], {
  ...(p || {}),
  ...properties,
});

const toGeoJsonFeatureCollection = (items) => featureCollection(
  (items || [])
    .filter(p => Number.isFinite(p?.lat) && Number.isFinite(p?.lng))
    .map(p => toGeoJsonPoint(p))
);

module.exports = {
  isPointInRadius,
  isPointInPolygon,
  distanceMeters,
  toGeoJsonPolygon,
  toGeoJsonPoint,
  toGeoJsonFeatureCollection,
};
