import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { unstable_createElement as createHostElement } from 'react-native-web';
import * as Location from 'expo-location';
import { useTheme } from '../../utils/theme';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import Button from '../../components/common/Button';
import { showPopup } from '../../components/common/Popup';

const DEFAULT = { latitude: 17.4933, longitude: 78.3915 };

function buildHtml(lat, lng, colors) {
  return `<!doctype html><html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>html,body,#map{height:100%;margin:0;background:${colors.background};}</style>
</head><body><div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
(function(){
  var lat=${lat}, lng=${lng};
  function send(p){ parent.postMessage({type:'pin', lat:p.lat, lng:p.lng}, '*'); }
  if(typeof L==='undefined'){ document.body.innerHTML='<div style="padding:16px;font-family:sans-serif">Map failed to load. Please refresh.</div>'; return; }
  var map=L.map('map').setView([lat,lng],16);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(map);
  var marker=L.marker([lat,lng],{draggable:true}).addTo(map);
  marker.on('dragend', function(e){ send(e.target.getLatLng()); });
  map.on('click', function(e){ marker.setLatLng(e.latlng); send(e.latlng); });
  window.addEventListener('message', function(ev){
    var d=ev.data||{}; if(d.type==='setPin' && typeof d.lat==='number'){ marker.setLatLng([d.lat,d.lng]); map.setView([d.lat,d.lng], 16); }
  });
  send({lat:lat,lng:lng});
})();
</script></body></html>`;
}

export default function LocationSetupScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const { mobile, otp, name, mode, returnTo, makeDefault } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [addressText, setAddressText] = useState('');
  const [pin, setPin] = useState(null);

  const reverseGeocode = async (coords) => {
    try {
      const res = await Location.reverseGeocodeAsync(coords);
      const a = res?.[0];
      if (!a) return '';
      const parts = [a.name, a.street, a.district, a.city || a.subregion, a.region, a.postalCode]
        .filter(Boolean).map((s) => String(s).trim()).filter((s, i, arr) => s && arr.indexOf(s) === i);
      return parts.join(', ');
    } catch { return ''; }
  };

  const getCurrentLocation = async (initial = false) => {
    if (initial) setLoading(true); else setLocating(true);
    setError('');
    try {
      if (navigator?.geolocation) {
        const pos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 });
        });
        const coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        setPin(coords);
        const addr = await reverseGeocode(coords);
        setAddressText(addr);
        // update iframe
        try { document.querySelector('iframe[title="location-setup-map"]')?.contentWindow?.postMessage({ type:'setPin', lat: coords.latitude, lng: coords.longitude }, '*'); } catch {}
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') { setError('Location permission is required.'); if (initial) setPin(DEFAULT); return; }
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const coords = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
        setPin(coords);
        setAddressText(await reverseGeocode(coords));
      }
    } catch (e) {
      setError('Could not get current location. Allow location access or click on map to set pin.');
      if (initial) setPin((p) => p || DEFAULT);
    } finally { setLoading(false); setLocating(false); }
  };

  useEffect(() => { getCurrentLocation(true); }, []);

  useEffect(() => {
    const handler = async (ev) => {
      const d = ev?.data;
      if (d?.type === 'pin' && typeof d.lat === 'number' && typeof d.lng === 'number') {
        const coords = { latitude: d.lat, longitude: d.lng };
        setPin(coords);
        // reverse geocode lightly (debounce by ignoring if same-ish handled by last)
        const addr = await reverseGeocode(coords);
        if (addr) setAddressText(addr);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  const iframeHtml = useMemo(() => buildHtml((pin || DEFAULT).latitude, (pin || DEFAULT).longitude, colors), [loading]); // build once after first load

  const handleContinue = () => {
    if (!pin?.latitude || !pin?.longitude) { showPopup('Location required', 'Please select your current location on the map.'); return; }
    navigation.navigate('AddressDetails', { mobile, otp, name, latitude: pin.latitude, longitude: pin.longitude, formattedAddress: addressText, mode: mode || 'login', returnTo: returnTo || null, makeDefault: !!makeDefault });
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>{mode === 'addAddress' ? 'NEW ADDRESS' : 'STEP 2 OF 3'}</Text>
            <Text style={styles.title}>{mode === 'addAddress' ? 'Pick address location' : 'Confirm your location'}</Text>
          </View>
        </View>
        <Text style={styles.subtitle}>We detected your current location. Drag the pin or click map to adjust.</Text>
      </View>

      <View style={styles.mapWrap}>
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Getting your current location...</Text>
          </View>
        ) : (
          <>
            {createHostElement('iframe', {
              title: 'location-setup-map',
              srcDoc: iframeHtml,
              style: { border: 'none', width: '100%', height: '100%', display: 'block' },
            })}
            <TouchableOpacity style={styles.locateBtn} onPress={() => getCurrentLocation(false)} disabled={locating}>
              <Ionicons name={locating ? 'hourglass-outline' : 'locate'} size={20} color={colors.primary} />
            </TouchableOpacity>
            <View style={styles.pinHint}>
              <Ionicons name="hand-left-outline" size={14} color={colors.textMid} />
              <Text style={styles.pinHintText}>Drag pin or click map</Text>
            </View>
          </>
        )}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
        {error ? (
          <View style={styles.errorBox}><Ionicons name="alert-circle" size={16} color={colors.error} /><Text style={styles.errorText}>{error}</Text></View>
        ) : null}
        <View style={styles.addressCard}>
          <View style={styles.addressIcon}><Ionicons name="location" size={18} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.addressLabel}>Selected location</Text>
            <Text style={styles.addressValue} numberOfLines={2}>
              {addressText || (pin ? `${pin.latitude.toFixed(5)}, ${pin.longitude.toFixed(5)}` : 'Fetching address...')}
            </Text>
          </View>
        </View>
        <Button title="Confirm location & continue" onPress={handleContinue} disabled={!pin || loading} size="full" />
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 20, paddingBottom: 14, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  backBtn: { width: 34, height: 38, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  eyebrow: { fontSize: 10, fontWeight: '900', color: colors.primary, letterSpacing: 1, marginBottom: 2 },
  title: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  subtitle: { fontSize: SIZES.xs, color: colors.textLight, lineHeight: 17 },
  mapWrap: { flex: 1, minHeight: 320, position: 'relative' },
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.surfaceAlt },
  loadingText: { fontSize: SIZES.sm, color: colors.textMid, fontWeight: '600' },
  locateBtn: { position: 'absolute', right: 16, top: 16, width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...SHADOWS.md },
  pinHint: { position: 'absolute', left: 16, top: 16, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  pinHintText: { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '600' },
  bottom: { padding: 16, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.error + '12', padding: 12, borderRadius: 12, marginBottom: 12 },
  errorText: { flex: 1, fontSize: SIZES.sm, color: colors.error },
  addressCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  addressIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  addressLabel: { fontSize: SIZES.xs, fontWeight: '700', color: colors.textMid, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  addressValue: { fontSize: SIZES.sm, color: colors.text, lineHeight: 20, fontWeight: '500' },
});