import { Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import { partnerAPI } from '../services/api';

const coord = (p) => `${p.latitude ?? p.lat},${p.longitude ?? p.lng}`;

const valid = (p) => {
  const lat = Number(p?.latitude ?? p?.lat);
  const lng = Number(p?.longitude ?? p?.lng);
  return Number.isFinite(lat) && Number.isFinite(lng);
};

const toRad = (v) => (v * Math.PI) / 180;
const distanceKm = (a, b) => {
  const lat1 = Number(a.latitude ?? a.lat);
  const lon1 = Number(a.longitude ?? a.lng);
  const lat2 = Number(b.latitude ?? b.lat);
  const lon2 = Number(b.longitude ?? b.lng);
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

const formatKm = (km) => {
  if (!Number.isFinite(km)) return '';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  const v = km >= 10 ? km.toFixed(0) : km.toFixed(1);
  return `${v.replace(/\.0$/, '')} km`;
};

async function getCurrentLocation() {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('location timeout')), 7000)),
    ]);
    const { latitude, longitude } = pos?.coords || {};
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) return { latitude, longitude };
  } catch (e) {
    console.log('[GoogleMaps] current location failed', e?.message);
  }
  return null;
}

export function buildGoogleMapsRouteUrl(points) {
  const clean = (points || []).filter(valid);
  if (!clean.length) return null;

  if (clean.length === 1) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coord(clean[0]))}`;
  }

  const origin = coord(clean[0]);
  const destination = coord(clean[clean.length - 1]);
  const waypoints = clean.slice(1, -1).map(coord).join('|');

  let url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}`
    + `&destination=${encodeURIComponent(destination)}&travelmode=driving&dir_action=navigate`;
  if (waypoints) url += `&waypoints=${encodeURIComponent(waypoints)}`;
  return url;
}

export async function openGoogleMapsRoute(points) {
  const url = buildGoogleMapsRouteUrl(points);
  if (!url) return false;
  console.log('[GoogleMaps] open', url);
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.open(url, '_blank', 'noopener,noreferrer');
      return true;
    }
    await Linking.openURL(url);
    return true;
  } catch (e) {
    console.log('[GoogleMaps] open failed', e?.message);
    return false;
  }
}

// Open Swiggy-like turn-by-turn navigation from partner's current location to ONE customer.
export async function openOrderInGoogleMaps(order) {
  const c = order?.deliveryLocation?.coordinates;
  if (!c || c.length < 2) return false;
  const lat = c[1];
  const lng = c[0];

  // Destination-only URL lets Google Maps use the device's real live location as origin.
  const webUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}&travelmode=driving&dir_action=navigate`;
  const androidNavUrl = `google.navigation:q=${lat},${lng}&mode=d`;

  console.log('[GoogleMaps] start order nav (swiggy-like)', { dest: { lat, lng }, orderId: order?._id });
  try {
    if (Platform.OS === 'android') {
      // Opens Google Maps navigation directly when available.
      await Linking.openURL(androidNavUrl).catch(() => null);
      // If the intent didn't throw but also didn't open on some devices, fall through is harmless;
      // on most Android devices google.navigation opens directly.
      return true;
    }
    await Linking.openURL(webUrl);
    return true;
  } catch (e) {
    console.log('[GoogleMaps] native nav failed, falling back', e?.message);
    try {
      await Linking.openURL(webUrl);
      return true;
    } catch (err) {
      console.log('[GoogleMaps] open failed', err?.message);
      return false;
    }
  }
}

// Partner current location -> pickup (food point / BU) -> every order location -> Google Maps.
// Orders are sorted by distance from partner's current location (nearest first).
export async function openGroupInGoogleMaps(group) {
  const rawOrders = (group?.orderIds || []).filter((o) => o?.deliveryLocation?.coordinates?.length >= 2);

  let pickup = null;
  const fp = group?.foodPoint?.location?.coordinates;
  if (fp?.length >= 2) pickup = { latitude: fp[1], longitude: fp[0] };

  if (!pickup) {
    try {
      const me = await partnerAPI.getMe();
      const bu = me?.data?.data?.businessUnit;
      if (bu?.lat != null && bu?.lng != null) {
        pickup = { latitude: bu.lat, longitude: bu.lng };
      }
    } catch (e) {
      console.log('[GoogleMaps] pickup lookup failed', e?.message);
    }
  }

  const current = await getCurrentLocation();
  console.log('[GoogleMaps] current location', current);

  const from = current || pickup;
  const sortedOrders = [...rawOrders].sort((a, b) => {
    if (!from) return 0;
    const ac = a.deliveryLocation.coordinates;
    const bc = b.deliveryLocation.coordinates;
    return distanceKm(from, { latitude: ac[1], longitude: ac[0] }) - distanceKm(from, { latitude: bc[1], longitude: bc[0] });
  });

  if (from) {
    sortedOrders.forEach((o, i) => {
      const c = o.deliveryLocation.coordinates;
      const km = distanceKm(from, { latitude: c[1], longitude: c[0] });
      const name = o?.customerId?.name || `Stop ${i + 1}`;
      console.log(`[GoogleMaps] ${formatKm(km)} from partner -> ${name}`);
    });
  }

  const orderPoints = sortedOrders.map((o) => ({ latitude: o.deliveryLocation.coordinates[1], longitude: o.deliveryLocation.coordinates[0] }));

  const routePoints = [];
  if (current) routePoints.push(current);
  if (pickup) routePoints.push(pickup);
  routePoints.push(...orderPoints);

  if (!current && !pickup && orderPoints.length) return openGoogleMapsRoute(orderPoints);
  if (!routePoints.length) return false;
  return openGoogleMapsRoute(routePoints);
}
