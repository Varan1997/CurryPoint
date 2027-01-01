// Public OSRM routing server — no API key needed.
// Returns a real road-following polyline between the given points.
const ROUTE_API = 'https://routing.openstreetmap.de/routed-bike/route/v1/driving';

function straightDistance(a, b) {
  const R = 6371000;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const la1 = (a.latitude * Math.PI) / 180;
  const la2 = (b.latitude * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export async function fetchRoute(points) {
  if (!points || points.length < 2) return null;

  try {
    const coords = points.map((p) => `${p.longitude},${p.latitude}`).join(';');
    const url = `${ROUTE_API}/${coords}?overview=full&geometries=geojson&alternatives=false`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let res;
    try {
      console.log('[Route] Fetching from OSRM:', url.substring(0, 100) + '...');
      res = await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) throw new Error(`routing unavailable: ${res.status}`);
    const json = await res.json();
    console.log('[Route] OSRM response code:', json.code);
    if (json.code !== 'Ok' || !json.routes?.length || !json.routes[0].geometry?.coordinates?.length) {
      throw new Error('no route');
    }
    const route = json.routes[0];
    console.log('[Route] Real route fetched:', {distance: route.distance, coords: route.geometry.coordinates.length});
    return {
      coordinates: route.geometry.coordinates.map(([lng, lat]) => ({ latitude: lat, longitude: lng })),
      distance: route.distance,
      duration: route.duration,
      waypoints: json.waypoints || [],
      fallback: false,
    };
  } catch (err) {
    // Offline / OSRM down: still show a straight-line path.
    console.log('[Route] Fallback (error):', err.message);
    let distance = 0;
    for (let i = 1; i < points.length; i += 1) distance += straightDistance(points[i - 1], points[i]);
    return { coordinates: points, distance, duration: null, fallback: true };
  }
}

export function formatDistance(meters) {
  if (meters == null) return '';
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

export function formatDuration(seconds) {
  if (seconds == null) return '';
  const mins = Math.round(seconds / 60);
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`;
}
