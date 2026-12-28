import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, TextInput,
  FlatList, Keyboard, Platform,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useTheme } from '../../utils/theme';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';

const buildHTML = (lat, lng, bg = '#f0f0f0') => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Location Picker</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    body { margin: 0; padding: 0; overflow: hidden; background: ${bg}; }
    #map { width: 100%; height: 100vh; }
    .leaflet-control-zoom { border: none !important; border-radius: 12px !important; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.18) !important; margin: 12px 12px !important; }
    .leaflet-control-zoom a { width: 34px !important; height: 34px !important; line-height: 34px !important; color: #DC2626 !important; background: #FFFFFF !important; border-bottom-color: #F3E8E8 !important; font-size: 18px !important; }
    .leaflet-control-zoom a:hover { background: #FEF2F2 !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${lat}, ${lng}], 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    L.control.zoom({ position: 'topright' }).addTo(map);

    var pinIcon = L.divIcon({
      className: '',
      html: '<div style="position:relative;width:44px;height:54px;">'
        + '<div style="position:absolute;left:2px;top:0;width:40px;height:40px;border-radius:20px 20px 20px 6px;transform:rotate(-45deg);background:linear-gradient(135deg,#FB7185,#DC2626);border:3px solid #fff;box-shadow:0 8px 16px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><svg width="18" height="18" viewBox="0 0 24 24" style="transform:rotate(45deg);"><circle cx="12" cy="12" r="5" fill="#FFFFFF"/></svg></div>'
        + '</div>',
      iconSize:[44,54], iconAnchor:[10,44]
    });

    var marker = L.marker([${lat}, ${lng}], { draggable: true, icon: pinIcon }).addTo(map);

    function sendLocation(lat, lng, opts) {
      window.ReactNativeWebView.postMessage(JSON.stringify(Object.assign({ lat: lat, lng: lng }, opts || {})));
    }

    marker.on('dragend', function() {
      var pos = marker.getLatLng();
      sendLocation(pos.lat, pos.lng);
    });

    map.on('click', function(e) {
      marker.setLatLng(e.latlng);
      sendLocation(e.latlng.lat, e.latlng.lng);
    });

    // Move map and marker to a searched place (or GPS location)
    window.moveMarker = function(lat, lng, zoom, source) {
      marker.setLatLng([lat, lng]);
      map.flyTo([lat, lng], zoom || 17, { duration: 0.6 });
      sendLocation(lat, lng, source === 'search' ? { skipReverse: true } : {});
    };
  </script>
</body>
</html>
`;

export default function MapLocationPicker({ initialLat, initialLng, onLocationSelect }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const webviewRef = useRef(null);
  const searchSeq = useRef(0);
  const locationRef = useRef({ lat: initialLat, lng: initialLng });
  const [loading, setLoading] = useState(true);
  const [currentLat, setCurrentLat] = useState(initialLat);
  const [currentLng, setCurrentLng] = useState(initialLng);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const moveTo = (lat, lng, formatted) => {
    locationRef.current = { lat, lng };
    setCurrentLat(lat);
    setCurrentLng(lng);
    setResults([]);
    setSearchOpen(false);
    Keyboard.dismiss();
    onLocationSelect?.({ latitude: lat, longitude: lng }, formatted);
    webviewRef.current?.injectJavaScript(`window.moveMarker(${lat}, ${lng}, 17, ${formatted ? "'search'" : "'gps'"}); true;`);
  };

  const goToCurrentLocation = async () => {
    setGpsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      moveTo(loc.coords.latitude, loc.coords.longitude);
    } catch (e) {
      console.log('GPS error:', e);
    } finally {
      setGpsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(goToCurrentLocation, 1500);
    return () => clearTimeout(timer);
  }, []);

  // Search any place/small shop via OpenStreetMap Nominatim (no API key needed).
  // Results are biased to the current map area so nearby shops show up first.
  useEffect(() => {
    const text = query.trim();
    if (!text) {
      setResults([]);
      setSearching(false);
      setSearchOpen(false);
      return undefined;
    }
    const seq = ++searchSeq.current;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const span = 0.6;
        const { lat, lng } = locationRef.current;
        const viewbox = `${lng - span},${lat + span},${lng + span},${lat - span}`;
        const base = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&extratags=1&limit=10&accept-language=en&bounded=0&viewbox=${encodeURIComponent(viewbox)}&q=${encodeURIComponent(text)}`;
        const headers = { Accept: 'application/json', 'User-Agent': 'Curry4U-App/1.0' };
        // Prefer Indian shops/localities; fall back to worldwide if nothing found.
        let data = await (await fetch(`${base}&countrycodes=in`, { headers })).json();
        if ((!Array.isArray(data) || !data.length) && seq === searchSeq.current) {
          data = await (await fetch(base, { headers })).json();
        }
        if (seq !== searchSeq.current) return;
        const mapped = (Array.isArray(data) ? data : [])
          .filter((p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)))
          .map((p) => {
            const parts = String(p.display_name || '').split(',').map((s) => s.trim()).filter(Boolean);
            const kind = p.category && p.category !== 'boundary'
              ? String(p.type || p.category).replace(/_/g, ' ')
              : '';
            return {
              id: String(p.place_id || `${p.lat},${p.lon}`),
              title: parts[0] || text,
              subtitle: parts.slice(1, 4).join(', '),
              kind,
              full: parts.join(', '),
              lat: Number(p.lat),
              lng: Number(p.lon),
            };
          });
        setResults(mapped);
        setSearchOpen(true);
      } catch {
        if (seq === searchSeq.current) setResults([]);
      } finally {
        if (seq === searchSeq.current) setSearching(false);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [query]);

  const onMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      locationRef.current = { lat: data.lat, lng: data.lng };
      setCurrentLat(data.lat);
      setCurrentLng(data.lng);
      onLocationSelect?.({ latitude: data.lat, longitude: data.lng }, undefined, { skipReverse: !!data.skipReverse });
    } catch (e) {
      console.log('Map message error:', e);
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        ref={webviewRef}
        source={{ html: buildHTML(initialLat, initialLng, colors.background) }}
        style={styles.map}
        onLoadEnd={() => setLoading(false)}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        originWhitelist={['*']}
      />

      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={19} color={colors.primary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => { if (results.length) setSearchOpen(true); }}
            placeholder="Search area, street or place..."
            placeholderTextColor={colors.textLight}
            style={styles.searchInput}
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => { if (results[0]) moveTo(results[0].lat, results[0].lng, results[0].full); }}
          />
          {searching ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : query ? (
            <TouchableOpacity onPress={() => { setQuery(''); setResults([]); setSearchOpen(false); }} style={styles.clearBtn}>
              <Ionicons name="close-circle" size={18} color={colors.textLight} />
            </TouchableOpacity>
          ) : null}
        </View>

        {searchOpen && results.length === 0 && !searching && query.trim() ? (
          <View style={styles.resultsBox}>
            <Text style={styles.noResults}>No places found for “{query.trim()}”</Text>
          </View>
        ) : null}

        {searchOpen && results.length > 0 && (
          <View style={styles.resultsBox}>
            <FlatList
              data={results}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              style={styles.resultsList}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.resultRow}
                  onPress={() => moveTo(item.lat, item.lng, item.full)}
                  activeOpacity={0.75}
                >
                  <View style={styles.resultIcon}>
                    <Ionicons name="location-outline" size={18} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.resultTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.resultSub} numberOfLines={2}>
                      {[item.kind, item.subtitle].filter(Boolean).join(' • ')}
                    </Text>
                  </View>
                  <Ionicons name="arrow-forward-outline" size={16} color={colors.textLight} />
                </TouchableOpacity>
              )}
            />
          </View>
        )}
      </View>

      {(loading || gpsLoading) && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>
            {gpsLoading ? 'Getting your location...' : 'Loading map...'}
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.locateBtn, gpsLoading && styles.locateBtnDisabled]}
        onPress={goToCurrentLocation}
        disabled={gpsLoading}
      >
        {gpsLoading
          ? <ActivityIndicator size="small" color={colors.primary} />
          : <Ionicons name="locate" size={22} color={colors.primary} />
        }
      </TouchableOpacity>

      <View style={styles.locationInfo}>
        <Text style={styles.label}>Selected pin</Text>
        <Text style={styles.coords}>{currentLat.toFixed(5)}, {currentLng.toFixed(5)}</Text>
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  map: { flex: 1 },
  searchWrap: { position: 'absolute', top: 12, left: 12, right: 62, zIndex: 20 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.surface, borderRadius: RADIUS.full,
    paddingHorizontal: 14, height: 46,
    borderWidth: 1, borderColor: colors.border, ...SHADOWS.md,
  },
  searchInput: { flex: 1, fontSize: SIZES.sm, color: colors.text, paddingVertical: 0 },
  clearBtn: { padding: 2 },
  resultsBox: {
    marginTop: 8, backgroundColor: colors.surface, borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: colors.border, ...SHADOWS.md, overflow: 'hidden',
  },
  resultsList: { maxHeight: 230 },
  resultRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 12, paddingVertical: 11,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  resultIcon: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  resultTitle: { fontSize: SIZES.sm, fontWeight: '700', color: colors.text },
  resultSub: { fontSize: 11, color: colors.textMid, marginTop: 2 },
  noResults: { padding: 14, fontSize: SIZES.xs, color: colors.textMid, textAlign: 'center' },
  loadingOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', gap: 10, zIndex: 100,
  },
  loadingText: { fontSize: SIZES.sm, fontWeight: '600', color: colors.textMid },
  locateBtn: {
    position: 'absolute', top: 104, right: 12, width: 46, height: 46, borderRadius: 23,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    ...SHADOWS.md, borderWidth: 1, borderColor: colors.border, zIndex: 20,
  },
  locateBtnDisabled: { opacity: 0.6 },
  locationInfo: {
    position: 'absolute', bottom: 20, left: 16, right: 16,
    backgroundColor: colors.surface, padding: 14, borderRadius: 12,
    ...SHADOWS.md, borderWidth: 1, borderColor: colors.border,
  },
  label: { fontSize: SIZES.xs, fontWeight: '700', color: colors.textLight, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  coords: { fontSize: SIZES.sm, fontWeight: '600', color: colors.text },
});
