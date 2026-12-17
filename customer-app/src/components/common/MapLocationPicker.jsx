import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useTheme } from '../../utils/theme';
import { SIZES, SHADOWS } from '../../constants/theme';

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
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map('map').setView([${lat}, ${lng}], 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    var marker = L.marker([${lat}, ${lng}], { draggable: true }).addTo(map);

    function sendLocation(lat, lng) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ lat: lat, lng: lng }));
    }

    marker.on('dragend', function() {
      var pos = marker.getLatLng();
      sendLocation(pos.lat, pos.lng);
    });

    map.on('click', function(e) {
      marker.setLatLng(e.latlng);
      sendLocation(e.latlng.lat, e.latlng.lng);
    });

    // Allow JS to move marker from React Native
    window.moveMarker = function(lat, lng) {
      marker.setLatLng([lat, lng]);
      map.setView([lat, lng], 16);
      sendLocation(lat, lng);
    };
  </script>
</body>
</html>
`;

export default function MapLocationPicker({ initialLat, initialLng, onLocationSelect }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const webviewRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [currentLat, setCurrentLat] = useState(initialLat);
  const [currentLng, setCurrentLng] = useState(initialLng);
  const [gpsLoading, setGpsLoading] = useState(false);

  const goToCurrentLocation = async () => {
    setGpsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const lat = loc.coords.latitude;
      const lng = loc.coords.longitude;
      setCurrentLat(lat);
      setCurrentLng(lng);
      onLocationSelect?.({ latitude: lat, longitude: lng });
      webviewRef.current?.injectJavaScript(`window.moveMarker(${lat}, ${lng}); true;`);
    } catch (e) {
      console.log('GPS error:', e);
    } finally {
      setGpsLoading(false);
    }
  };

  // Auto-get GPS on mount after map loads
  useEffect(() => {
    const timer = setTimeout(goToCurrentLocation, 1500);
    return () => clearTimeout(timer);
  }, []);

  const onMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      setCurrentLat(data.lat);
      setCurrentLng(data.lng);
      onLocationSelect?.({ latitude: data.lat, longitude: data.lng });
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

      {(loading || gpsLoading) && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>
            {gpsLoading ? 'Getting your location...' : 'Loading map...'}
          </Text>
        </View>
      )}

      {/* Reset to current location button */}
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
        <Text style={styles.label}>Current Location</Text>
        <Text style={styles.coords}>{currentLat.toFixed(5)}, {currentLng.toFixed(5)}</Text>
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  map: { flex: 1 },
  loadingOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    zIndex: 100,
  },
  loadingText: { fontSize: SIZES.sm, fontWeight: '600', color: colors.textMid },
  locateBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  locateBtnDisabled: { opacity: 0.6 },
  locationInfo: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: 12,
    ...SHADOWS.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: { fontSize: SIZES.xs, fontWeight: '700', color: colors.textLight, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  coords: { fontSize: SIZES.sm, fontWeight: '600', color: colors.text },
});
