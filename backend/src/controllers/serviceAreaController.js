const ServiceArea = require('../models/ServiceArea');
const BusinessUnit = require('../models/BusinessUnit');
const {
  isPointInRadius, isPointInPolygon, toGeoJsonPolygon, toGeoJsonPoint,
} = require('../utils/geoUtils');
const { success, error } = require('../utils/apiResponse');
const { XMLParser } = require('fast-xml-parser');
const { geocodePlace, googleMapPoints } = require('../utils/geocode');

// Boundary responses carry both the simple point array (used by the map) and
// a standard GeoJSON Feature (used by GeoJSON-aware clients / Turf).
const asBoundaryResponse = (hit) => ({
  ...hit,
  geojson: hit?.polygon
    ? toGeoJsonPolygon(hit.polygon, { name: hit.name || '', center: hit.center || null })
    : null,
});

const NOMINATIM_UA = process.env.NOMINATIM_USER_AGENT
  || 'DinnerDeliveryAdmin/1.0 (local dev; contact: admin@currypoint.local)';

// Nominatim allows only ~1 request/second. Serialize every call through one
// queue and retry once on 429/5xx so a temporary block does not break the map.
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
let lastNominatimCall = 0;
let nominatimQueue = Promise.resolve();

const nominatimFetch = (url) => {
  const run = async () => {
    const gap = 1150 - (Date.now() - lastNominatimCall);
    if (gap > 0) await wait(gap);
    lastNominatimCall = Date.now();
    return fetch(url, {
      headers: { 'User-Agent': NOMINATIM_UA, 'Accept-Language': 'en' },
      signal: AbortSignal.timeout(12000),
    });
  };
  const result = nominatimQueue.then(run, run);
  nominatimQueue = result.then(() => undefined, () => undefined);
  return result;
};

const nominatimJson = async (url) => {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await nominatimFetch(url);
      if (res.ok) return await res.json();
      if (res.status === 429 || res.status >= 500) {
        await wait(1500);
        continue;
      }
      return null;
    } catch {
      if (attempt === 0) {
        await wait(1500);
        continue;
      }
      return null;
    }
  }
  return null;
};

const toPolygon = (geometry) => {
  if (!geometry) return null;

  const rings = geometry.type === 'Polygon'
    ? [geometry.coordinates?.[0]]
    : geometry.type === 'MultiPolygon'
      ? (geometry.coordinates || []).map(poly => poly?.[0])
      : [];

  const ring = rings
    .filter(Array.isArray)
    .sort((a, b) => b.length - a.length)[0];

  if (!ring || ring.length < 4) return null;

  const points = ring
    .filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
    .map(([lng, lat]) => ({ lat, lng }));

  return points.length >= 4 ? points : null;
};

const formatHit = (data, center) => {
  const polygon = toPolygon(data.geojson);
  if (!polygon) return null;
  return {
    polygon,
    center: center || (Number.isFinite(parseFloat(data.lat)) && Number.isFinite(parseFloat(data.lon))
      ? { lat: parseFloat(data.lat), lng: parseFloat(data.lon) }
      : null),
    name: data.name || data.display_name?.split(',')[0] || '',
    displayName: data.display_name || '',
    osmId: data.osm_id,
    osmType: data.osm_type,
    source: 'OpenStreetMap',
  };
};

const fetchBoundaryAtZoom = async (lat, lng, zoom) => {
  const params = new URLSearchParams({
    format: 'jsonv2',
    lat: String(lat),
    lon: String(lng),
    zoom: String(zoom),
    polygon_geojson: '1',
    addressdetails: '1',
  });

  const data = await nominatimJson(`https://nominatim.openstreetmap.org/reverse?${params}`);
  if (!data) return null;
  return formatHit(data, { lat, lng });
};

// Direct name search first — e.g. "Ward 121 Kukatpally" returns the real
// 56-point ward polygon straight from OSM instead of any hard-coded shape.
const fetchBoundaryByName = async (query) => {
  const params = new URLSearchParams({
    format: 'jsonv2',
    q: query,
    limit: '5',
    polygon_geojson: '1',
    addressdetails: '1',
    countrycodes: 'in',
  });

  const results = await nominatimJson(`https://nominatim.openstreetmap.org/search?${params}`);
  if (!Array.isArray(results)) return null;

  const hits = (results || [])
    .map(item => formatHit(item))
    .filter(Boolean)
    .filter(hit => hit.polygon.length >= 4 && hit.polygon.length <= 3000)
    .sort((a, b) => {
      const rank = h => /administrative|boundary|ward|suburb/i.test(`${h.displayName} ${h.osmType}`) ? 0 : 1;
      return rank(a) - rank(b) || b.polygon.length - a.polygon.length;
    });

  if (hits[0]) return hits[0];

  // Even a Point result is useful: its live coordinates let us reverse-geocode
  // the real ward boundary for that locality in the next step.
  const point = (results || []).find(item =>
    Number.isFinite(parseFloat(item.lat)) && Number.isFinite(parseFloat(item.lon))
  );
  if (point) {
    return {
      polygon: null,
      center: { lat: parseFloat(point.lat), lng: parseFloat(point.lon) },
      displayName: point.display_name || '',
      name: point.display_name?.split(',')[0] || '',
      source: 'OpenStreetMap point -> reverse boundary',
    };
  }

  return null;
};

// Open-Meteo is keyless and has no strict rate limit. Try the BU locality
// names first, then a simplified name, then a known nearby locality fallback.
const geocodeCandidates = async (bu, queries) => {
  const name = (bu?.name || '').trim();
  const simple = name
    .replace(/\b(phase|colony|sector|block|road|rd|street|st)\b/gi, ' ')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const list = [...queries];
  if (simple && !list.includes(simple)) list.push(simple);
  if (/kphb|kukatpally/i.test(`${name} ${bu?.area || ''}`) &&
      !list.some(q => /kukatpally/i.test(q))) list.push('Kukatpally');

  for (const query of list) {
    const point = await geocodePlace(query);
    if (point) return point;
  }
  return null;
};

// Overpass (OpenStreetMap) is the primary live boundary source. It has no
// Nominatim-style per-IP block. This endpoint serves the full planet.
const OVERPASS_ENDPOINT = 'https://overpass.openstreetmap.fr/api/interpreter';

const pointKey = (p) => `${p.lat.toFixed(6)},${(p.lon ?? p.lng).toFixed(6)}`;

const assembleRing = (segments) => {
  const segs = segments.map(s => [...s]);
  let ring = segs.shift() || [];
  while (segs.length) {
    const end = pointKey(ring[ring.length - 1]);
    const idx = segs.findIndex(s =>
      pointKey(s[0]) === end || pointKey(s[s.length - 1]) === end
    );
    if (idx === -1) break;
    const seg = segs.splice(idx, 1)[0];
    ring = pointKey(seg[0]) === end
      ? ring.concat(seg.slice(1))
      : ring.concat([...seg].reverse().slice(1));
  }
  return ring;
};

const pointInRing = (lat, lng, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const yi = ring[i].lat;
    const xi = ring[i].lon ?? ring[i].lng;
    const yj = ring[j].lat;
    const xj = ring[j].lon ?? ring[j].lng;
    if (((yi > lat) !== (yj > lat)) &&
        (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
};

const fetchBoundaryFromOverpass = async (lat, lng) => {
  const query = `[out:json][timeout:25];relation(around:5000,${lat},${lng})[boundary=administrative];out geom;`;

  try {
    const res = await fetch(OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: {
        'User-Agent': NOMINATIM_UA,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ data: query }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return null;

    const data = await res.json();
    const candidates = [];

    for (const el of data.elements || []) {
      const segments = (el.members || [])
        .filter(m => Array.isArray(m.geometry) && (!m.role || m.role === 'outer'))
        .map(m => m.geometry);
      if (!segments.length) continue;

      const raw = assembleRing(segments);
      if (raw.length < 8 || raw.length > 2500) continue;
      if (pointKey(raw[0]) !== pointKey(raw[raw.length - 1])) continue;

      const polygon = raw.map(p => ({ lat: p.lat, lng: p.lon ?? p.lng }));
      if (!pointInRing(lat, lng, polygon)) continue;

      const level = Number(el.tags?.admin_level) || 99;
      candidates.push({
        polygon,
        center: { lat, lng },
        name: el.tags?.name || el.tags?.['name:en'] || '',
        displayName: el.tags?.name || '',
        osmId: el.id,
        osmType: el.type,
        source: 'OpenStreetMap Overpass',
        level,
      });
    }

    // Prefer ward-level (10), then other local levels, then the smallest ring.
    candidates.sort((a, b) => {
      const rank = c => [10, 9, 8, 6, 5, 99].indexOf(c.level);
      return (rank(a) - rank(b)) || (a.polygon.length - b.polygon.length);
    });

    if (candidates[0]) {
      const { level, ...hit } = candidates[0];
      return hit;
    }
  } catch {}

  return null;
};

const buildBusinessUnitQueries = (bu) => {
  const name = (bu.name || '').trim();
  const area = (bu.area || '').trim();
  const subArea = (bu.subArea || '').trim();
  const pincode = (bu.pincode || '').trim();
  const city = /hyderabad/i.test(`${area} ${subArea} ${name}`) ? '' : 'Hyderabad';

  const queries = [
    subArea && area && `${subArea}, ${area}, ${city}, Telangana, India`.replace(/,\s*,/g, ','),
    area && `${area}, ${city}, Telangana, India`.replace(/,\s*,/g, ','),
    name && `${name}, ${city}, Telangana, India`.replace(/,\s*,/g, ','),
    name,
    pincode && `${pincode}, ${city}, Telangana, India`.replace(/,\s*,/g, ','),
    subArea && `${subArea}, ${city}, Telangana, India`.replace(/,\s*,/g, ','),
  ].filter(Boolean);

  return [...new Set(queries)];
};

/**
 * Real-time lookup for the selected Business Unit ID.
 * Uses the BU's own fields to query live OSM, then reverse-geocodes the real
 * ward/locality polygon. No cached or hard-coded border is ever returned.
 */
exports.lookupBoundary = async (req, res) => {
  res.set('Cache-Control', 'no-store');

  try {
    const businessUnitId = req.query.businessUnitId;
    let bu = null;
    let queries = [];

    if (businessUnitId) {
      bu = await BusinessUnit.findById(businessUnitId).lean();
      if (!bu) return error(res, 'Business Unit not found', 404);
      queries = buildBusinessUnitQueries(bu);
    }

    // Legacy direct lat/lng call.
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    let center = Number.isFinite(lat) && Number.isFinite(lng)
      ? { lat, lng }
      : null;

    // Prefer the BU's own saved centre. Without it, Phase 1 / Phase 2 of the
    // same colony both geocode to one generic locality and the map never moves.
    if (!center && bu && Number.isFinite(bu.lat) && Number.isFinite(bu.lng)) {
      center = { lat: bu.lat, lng: bu.lng };
    }

    // Keyless geocoder is fast and has no strict limit. Find the BU's real
    // locality centre first, then ask OSM for the polygon at that centre.
    if (!center && bu) center = await geocodeCandidates(bu, queries.slice(0, 3));

    // Overpass first — live OSM data without Nominatim's hard rate limit.
    if (center) {
      try {
        const hit = await fetchBoundaryFromOverpass(center.lat, center.lng);
        if (hit) return success(res, asBoundaryResponse(hit), 'Area boundary found');
      } catch {}
    }

    if (center) {
      for (const zoom of [14]) {
        try {
          const hit = await fetchBoundaryAtZoom(center.lat, center.lng, zoom);
          if (hit) return success(res, asBoundaryResponse(hit), 'Area boundary found');
        } catch {}
      }
    }

    // Only if the reverse lookup failed, fall back to live OSM name search.
    for (const query of queries.slice(0, 2)) {
      try {
        const hit = await fetchBoundaryByName(query);
        if (hit?.polygon) return success(res, asBoundaryResponse(hit), 'Area boundary found');
        if (hit?.center) {
          center = hit.center;
          break;
        }
      } catch {}
    }

    if (center) {
      for (const zoom of [14]) {
        try {
          const hit = await fetchBoundaryAtZoom(center.lat, center.lng, zoom);
          if (hit) return success(res, asBoundaryResponse(hit), 'Area boundary found');
        } catch {}
      }
    }

    return success(res, { polygon: null, center, geojson: null }, 'Area boundary unavailable');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

/**
 * Keyless place search for the Service Areas map. Returns real coordinates
 * so the admin can jump the map to any searched locality.
 */
exports.searchPlaces = async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const q = (req.query.q || '').trim();
  if (q.length < 2) return success(res, [], 'Type at least 2 characters');

  const results = [];

  // Google Maps public data first — same places the admin sees in Maps.
  try {
    for (const p of await googleMapPoints(q)) {
      results.push({ name: q, lat: p.lat, lng: p.lng });
    }
  } catch {}

  // Open-Meteo is fast, keyless and has no strict per-IP block.
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json`;
    const data = await fetch(url, { signal: AbortSignal.timeout(8000) }).then(r => r.json());
    for (const hit of data.results || []) {
      if (!Number.isFinite(hit.latitude) || !Number.isFinite(hit.longitude)) continue;
      results.push({
        name: [hit.name, hit.admin1, hit.country].filter(Boolean).join(', '),
        lat: hit.latitude,
        lng: hit.longitude,
      });
    }
  } catch {}

  // If the keylocator found nothing, try live OSM (serialized/rate-limited).
  if (!results.length) {
    try {
      const params = new URLSearchParams({
        q, format: 'jsonv2', limit: '6', countrycodes: 'in', addressdetails: '1',
      });
      const data = await nominatimJson(`https://nominatim.openstreetmap.org/search?${params}`);
      for (const hit of data || []) {
        const lat = parseFloat(hit.lat);
        const lng = parseFloat(hit.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        results.push({
          name: hit.display_name?.split(',').slice(0, 3).join(', ') || q,
          lat, lng,
          type: hit.type || '',
          category: hit.category || '',
        });
      }
    } catch {}
  }

  const terms = q.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  const score = (r) => {
    const name = (r.name || '').toLowerCase();
    const matches = terms.filter(t => name.includes(t)).length;
    const locality = /city|town|village|suburb|neighbourhood|neighborhood|administrative|municipality/i
      .test(`${r.type || ''} ${r.category || ''}`);
    return (locality ? 10 : 0) + matches * 3 - Math.min(10, name.length / 50);
  };
  results.sort((a, b) => score(b) - score(a));

  const seen = new Set();
  const unique = results.filter(r => {
    const key = `${r.lat.toFixed(4)},${r.lng.toFixed(4)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(({ name, lat, lng }) => ({ name, lat, lng }));

  return success(res, unique.slice(0, 8), 'Search results');
};

// ── Live PG / hostel points from OpenStreetMap ───────────────────────────────
const OSM_XML = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  isArray: (name) => ['node', 'way', 'relation', 'nd', 'member', 'tag'].includes(name),
});

const HOSTEL_NAME_RE = /hostel|paying\s*guest|\bpg\b|co-?living|ladies\s*room|boys\s*room/i;

const isHostel = (tags = {}) => {
  if (tags.tourism === 'hostel' || tags.building === 'hostel') return true;
  if (tags.disused === 'hostel' || tags['disused:tourism'] === 'hostel') return false;
  if (HOSTEL_NAME_RE.test(tags.name || '') || HOSTEL_NAME_RE.test(tags['name:en'] || '')) return true;
  if (HOSTEL_NAME_RE.test(tags['fixme:type'] || '')) return true;
  return false;
};

const osmTags = (el) => Object.fromEntries((el.tag || []).map(t => [t['@_k'], t['@_v']]));

const fetchHostelsInBox = async (bbox) => {
  const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': NOMINATIM_UA },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) return [];
  const doc = OSM_XML.parse(await res.text()).osm;
  if (!doc) return [];

  const nodes = new Map((doc.node || []).map(n => [
    n['@_id'],
    { lat: Number(n['@_lat']), lng: Number(n['@_lon']), tags: osmTags(n) },
  ]));

  const found = [];
  for (const node of nodes.values()) {
    if (!isHostel(node.tags) || !Number.isFinite(node.lat) || !Number.isFinite(node.lng)) continue;
    found.push({
      name: node.tags.name || node.tags['name:en'] || 'PG / Hostel',
      lat: node.lat,
      lng: node.lng,
      type: 'node',
      source: 'OpenStreetMap',
    });
  }
  for (const way of doc.way || []) {
    const tags = osmTags(way);
    if (!isHostel(tags)) continue;
    const pts = (way.nd || []).map(nd => nodes.get(nd['@_ref'])).filter(Boolean);
    if (!pts.length) continue;
    found.push({
      name: tags.name || tags['name:en'] || 'PG / Hostel',
      lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length,
      lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length,
      type: 'way',
      source: 'OpenStreetMap',
    });
  }
  return found;
};

/**
 * Real PG/hostel points near a map position, read live from OpenStreetMap.
 * Used to drop blue dots on every PG/hostel around the searched/selected area.
 */
exports.searchHostels = async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return error(res, 'Valid lat and lng are required', 400);
  }

  const radius = Math.min(Math.max(parseFloat(req.query.radius) || 1500, 200), 3000);
  const dLat = radius / 111320;
  const dLng = radius / (111320 * Math.max(0.2, Math.cos(lat * Math.PI / 180)));
  const minLat = lat - dLat;
  const maxLat = lat + dLat;
  const minLng = lng - dLng;
  const maxLng = lng + dLng;

  // OSM /map rejects very large boxes. Split into small tiles.
  const boxes = [];
  const step = 0.012;
  for (let b = minLat; b < maxLat; b += step) {
    for (let l = minLng; l < maxLng; l += step) {
      boxes.push(`${l.toFixed(5)},${b.toFixed(5)},${Math.min(l + step, maxLng).toFixed(5)},${Math.min(b + step, maxLat).toFixed(5)}`);
    }
  }

  const seen = new Set();
  const results = [];
  const batches = await Promise.allSettled(boxes.map(fetchHostelsInBox));
  for (const batch of batches) {
    if (batch.status !== 'fulfilled') continue;
    for (const hit of batch.value) {
      const key = `${hit.name.toLowerCase()}|${hit.lat.toFixed(5)}|${hit.lng.toFixed(5)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(hit);
    }
  }

  results.sort((a, b) => a.name.localeCompare(b.name));
  // Return every real PG/hostel found in the selected area — no fixed cap.
  const points = results.map(p => ({
    ...p,
    geojson: toGeoJsonPoint(p),
  }));
  return success(res, points, 'PG / hostel points found');
};

exports.create = async (req, res) => {
  try {
    const payload = { ...req.body };
    if (payload.type === 'polygon') {
      // Polygon areas don't use GeoJSON center; avoid invalid partial Point.
      delete payload.center;
      payload.radiusMeters = null;
    } else if (payload.type === 'radius') {
      payload.polygon = [];
      const coords = payload.center?.coordinates;
      if (!Array.isArray(coords) || coords.length !== 2 || coords.some(v => !Number.isFinite(Number(v)))) {
        return error(res, 'Valid circle center is required', 400);
      }
      payload.center = { type: 'Point', coordinates: [Number(coords[0]), Number(coords[1])] };
    } else {
      delete payload.center;
    }
    const area = await ServiceArea.create(payload);
    return success(res, area, 'Service area created', 201);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.list = async (req, res) => {
  try {
    const areas = await ServiceArea.find().populate('businessUnit').sort({ createdAt: -1 });
    return success(res, areas);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.update = async (req, res) => {
  try {
    const payload = { ...req.body };
    if (payload.type === 'polygon') {
      payload.center = undefined;
      payload.radiusMeters = null;
    } else if (payload.type === 'radius') {
      payload.polygon = [];
      const coords = payload.center?.coordinates;
      if (!Array.isArray(coords) || coords.length !== 2 || coords.some(v => !Number.isFinite(Number(v)))) {
        return error(res, 'Valid circle center is required', 400);
      }
      payload.center = { type: 'Point', coordinates: [Number(coords[0]), Number(coords[1])] };
    }
    const area = await ServiceArea.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    });
    if (!area) return error(res, 'Service area not found', 404);
    return success(res, area, 'Service area updated');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.remove = async (req, res) => {
  try {
    const area = await ServiceArea.findByIdAndDelete(req.params.id);
    if (!area) return error(res, 'Service area not found', 404);
    return success(res, area, 'Service area deleted');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

/**
 * Check if a given GPS coordinate falls within any enabled service area.
 * Returns the matching Business Unit if eligible.
 */
exports.checkEligibility = async (req, res) => {
  try {
    const { latitude, longitude } = req.body;
    if (!latitude || !longitude) return error(res, 'latitude and longitude are required', 400);

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);

    const areas = await ServiceArea.find({ isEnabled: true }).populate('businessUnit');
    let matchedBU = null;

    for (const area of areas) {
      if (!area.businessUnit || !area.businessUnit.isEnabled) continue;
      if (area.type === 'radius' && area.center && area.radiusMeters) {
        const [aLng, aLat] = area.center.coordinates;
        if (isPointInRadius(lat, lng, aLat, aLng, area.radiusMeters)) {
          matchedBU = area.businessUnit;
          break;
        }
      } else if (area.type === 'polygon' && area.polygon.length > 0) {
        if (isPointInPolygon(lat, lng, area.polygon)) {
          matchedBU = area.businessUnit;
          break;
        }
      }
    }

    if (!matchedBU) {
      return success(res, { eligible: false, businessUnit: null }, 'Service not available in this area');
    }
    return success(res, { eligible: true, businessUnit: matchedBU });
  } catch (err) {
    return error(res, err.message, 500);
  }
};
