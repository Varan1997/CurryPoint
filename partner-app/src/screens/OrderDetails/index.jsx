import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { deliveryAPI, callAPI, groupAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { Ionicons } from '@expo/vector-icons';

export default function OrderDetailsScreen({ navigation, route }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { order, group } = route.params;
  const insets    = useSafeAreaInsets();
  const [delivering, setDelivering] = useState(false);
  const [calling,    setCalling]    = useState(false);
  const [currentOrder, setCurrentOrder] = useState(order);

  // Refresh order status when screen is focused
  useEffect(() => {
    const focusListener = navigation.addListener('focus', async () => {
      try {
        const r = await deliveryAPI.getOrder(currentOrder._id);
        setCurrentOrder(r.data.data);
      } catch {}
    });
    return focusListener;
  }, [navigation, currentOrder._id]);

  const handleCall = async () => {
    setCalling(true);
    try {
      const r = await callAPI.initiate(currentOrder._id);
      navigation.navigate('Calling', { callSessionId: r.data.data.callSessionId, orderId: currentOrder._id });
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Could not initiate call');
    }
    setCalling(false);
  };

  const loadOrder = async () => {
    try {
      const r = await deliveryAPI.getOrder(currentOrder._id);
      setCurrentOrder(r.data.data);
    } catch {}
  };

  const handleMarkDelivered = async () => {
    // Pick photo
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Camera permission required'); return; }

    const result = await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: false });
    if (result.canceled) return;

    // Get GPS
    const { status: locStatus } = await Location.requestForegroundPermissionsAsync();
    if (locStatus !== 'granted') { Alert.alert('Location permission required'); return; }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });

    setDelivering(true);
    try {
      const formData = new FormData();
      formData.append('photo', { uri: result.assets[0].uri, type: 'image/jpeg', name: `delivery_${order._id}.jpg` });
      formData.append('gpsLat', String(loc.coords.latitude));
      formData.append('gpsLng', String(loc.coords.longitude));

      await deliveryAPI.markDelivered(currentOrder._id, formData);
      Alert.alert('✅ Delivered!', 'Order marked as delivered.', [
        { text: 'OK', onPress: async () => {
          // Refresh the current order status
          try {
            const r = await deliveryAPI.getOrder(currentOrder._id);
            setCurrentOrder(r.data.data);
          } catch {}
          // Also refresh group data if available
          if (route.params?.group?._id) {
            try {
              const r = await groupAPI.get(route.params.group._id);
              navigation.setParams({ group: r.data.data, order: r.data.data });
            } catch {}
          }
          navigation.goBack();
        }}
      ]);
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to mark delivered');
    }
    setDelivering(false);
  };

  const isDelivered = currentOrder.status === 'delivered';

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Order Details</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.card}>
          <Text style={styles.orderId}>#{(order._id || '').slice(-8).toUpperCase()}</Text>
          <View style={[styles.statusBadge, { backgroundColor: isDelivered ? `${colors.success}20` : `${colors.primary}20` }]}>
            <Text style={[styles.statusText, { color: isDelivered ? colors.success : colors.primary }]}>
              {isDelivered ? '✅ Delivered' : '🛵 Out for Delivery'}
            </Text>
          </View>
        </View>

        {/* Delivery location */}
        {order.deliveryLocation?.coordinates && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📦 Delivery Location</Text>
            <Text style={styles.coords}>
              {order.deliveryLocation.coordinates[1].toFixed(5)}, {order.deliveryLocation.coordinates[0].toFixed(5)}
            </Text>
          </View>
        )}

        {/* Items */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🛒 Items</Text>
          {order.items?.map((item, i) => (
            <View key={i} style={styles.itemRow}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.itemQty}>×{item.quantity}</Text>
            </View>
          ))}
        </View>

        {/* Actions */}
        {!isDelivered && (
          <View style={styles.actions}>
            <TouchableOpacity style={styles.callBtn} onPress={handleCall} disabled={calling}>
              <Ionicons name="call" size={20} color={colors.text} />
              <Text style={styles.callBtnText}>{calling ? 'Calling…' : 'Call Customer'}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.deliverBtn} onPress={handleMarkDelivered} disabled={delivering}>
              <Ionicons name="checkmark-circle" size={20} color={colors.text} />
              <Text style={styles.deliverBtnText}>{delivering ? 'Processing…' : 'Mark Delivered'}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: colors.background },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 },
  back:         { width: 36, height: 36, borderRadius: RADIUS.full, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  title:        { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  content:      { flex: 1, padding: 20 },
  card:         { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 20, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  orderId:      { fontSize: SIZES.xl, fontWeight: '800', color: colors.text, marginBottom: 10 },
  statusBadge:  { borderRadius: RADIUS.full, paddingHorizontal: 14, paddingVertical: 6, alignSelf: 'flex-start' },
  statusText:   { fontSize: SIZES.sm, fontWeight: '700' },
  cardTitle:    { fontSize: SIZES.sm, fontWeight: '700', color: colors.textMid, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  coords:       { fontSize: SIZES.base, color: colors.text },
  itemRow:      { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  itemName:     { fontSize: SIZES.base, color: colors.text },
  itemQty:      { fontSize: SIZES.base, color: colors.textMid },
  actions:      { gap: 12 },
  callBtn:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.info, borderRadius: RADIUS.xl, padding: 16 },
  callBtnText:  { color: colors.white, fontWeight: '800', fontSize: SIZES.base },
  deliverBtn:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.success, borderRadius: RADIUS.xl, padding: 16 },
  deliverBtnText:{ color: colors.white, fontWeight: '800', fontSize: SIZES.base },
});

