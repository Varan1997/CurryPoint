// Keyless geocoding helpers shared by Business Unit create/update and the
// service-area map. No Google API key, no billing account, no hard-coded area
// coordinates: we resolve the real place from its own name/area/PIN code.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';

const validIndiaPoint = (lat, lng) =>
  Number.isFinite(lat) && Number.isFinite(lng) &&
  lat > 6 && lat < 36 && lng > 67 && lng < 90;

const fromOpenMeteo = async (name) => {
  try {
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=5&language=en&format=json`,
      { signal: AbortSignal.timeout(8000) }
    );
    const data = await res.json();
    const hits = data.results || [];
    const preferred = hits.find(h =>
      /hyderabad|medchal|rangareddy|telangana/i.test(`${h.admin1 || ''} ${h.admin2 || ''} ${h.admin3 || ''}`)
    ) || hits[0];
    if (preferred && validIndiaPoint(preferred.latitude, preferred.longitude)) {
      return { lat: preferred.latitude, lng: preferred.longitude };
    }
  } catch {}
  return null;
};

// Google Maps public place search. The map data response contains real place
// centres as [null,null,lat,lng,...]. Normal public page request — no Maps API
// key, no billing, no hard-coded coordinates.
const googleMapPoints = async (name) => {
  try {
    const searchUrl = `https://www.google.com/maps/search/${encodeURIComponent(name)}`;
    const res = await fetch(searchUrl, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-IN,en' },
      signal: AbortSignal.timeout(12000),
    });
    const html = await res.text();
    const href = html.match(/href="(\/search\?tbm=map[^"]+)"/)?.[1];
    if (!href) return [];

    const dataUrl = `https://www.google.com${href.replace(/&amp;/g, '&')}`;
    const dataRes = await fetch(dataUrl, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-IN,en' },
      signal: AbortSignal.timeout(12000),
    });
    const text = await dataRes.text();

    const place = text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    const points = [];
    if (place && validIndiaPoint(+place[1], +place[2])) {
      points.push({ lat: +place[1], lng: +place[2] });
    }
    for (const match of text.matchAll(/\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]/g)) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (validIndiaPoint(lat, lng)) points.push({ lat, lng });
    }

    const seen = new Set();
    return points.filter(p => {
      const key = `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 6);
  } catch {}
  return [];
};

const fromGoogleMaps = async (name) => (await googleMapPoints(name))[0] || null;

const geocodePlace = async (name) => {
  const query = String(name || '').trim();
  if (query.length < 2) return null;
  // Google Maps public data first — this is what the admin sees in Maps.
  // Open-Meteo is only a fallback when Google has no usable point.
  return (await fromGoogleMaps(query)) || (await fromOpenMeteo(query)) || null;
};

const buildBusinessUnitQueries = (bu) => {
  const name = (bu?.name || '').trim();
  const area = (bu?.area || '').trim();
  const subArea = (bu?.subArea || '').trim();
  const pincode = (bu?.pincode || '').trim();
  const district = (bu?.district || '').trim();
  const city = district || (/hyderabad/i.test(`${area} ${subArea} ${name}`) ? '' : 'Hyderabad');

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

// Resolve a BU to real coordinates without the user having to know them.
const geocodeBusinessUnit = async (bu) => {
  for (const query of buildBusinessUnitQueries(bu)) {
    const point = await geocodePlace(query);
    if (point) return point;
  }
  return null;
};

module.exports = {
  geocodePlace,
  geocodeBusinessUnit,
  buildBusinessUnitQueries,
  googleMapPoints,
};
