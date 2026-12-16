import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import Button from '../../components/common/Button';

const nativeDriver = Platform.OS !== 'web';

export default function OrderConfirmation({ navigation, route }) {
  const { order }  = route.params;
  const insets     = useSafeAreaInsets();
  const scaleAnim  = useRef(new Animated.Value(0)).current;
  const opacAnim   = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: nativeDriver, tension: 80, friction: 6 }),
      Animated.timing(opacAnim,  { toValue: 1, duration: 400, useNativeDriver: nativeDriver }),
    ]).start();
  }, []);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.content}>
        {/* Animated checkmark */}
        <Animated.View style={[styles.checkCircle, { transform: [{ scale: scaleAnim }] }]}>
          <Text style={styles.checkEmoji}>✅</Text>
        </Animated.View>

        <Animated.View style={{ opacity: opacAnim, alignItems: 'center' }}>
          <Text style={styles.title}>Order Confirmed!</Text>
          <Text style={styles.subtitle}>Your food is being prepared</Text>
          <Text style={styles.orderId}>#{order?._id?.slice(-8).toUpperCase()}</Text>

          <View style={styles.card}>
            <View style={styles.row}><Text style={styles.label}>Amount Paid</Text><Text style={styles.value}>₹{order?.totalAmount}</Text></View>
            <View style={styles.row}><Text style={styles.label}>Items</Text><Text style={styles.value}>{order?.items?.length}</Text></View>
            <View style={styles.row}><Text style={styles.label}>Delivery to</Text><Text style={styles.value}>Your Location</Text></View>
          </View>

          <Text style={styles.note}>
            🔔 You'll receive a notification when your delivery partner picks up your order.
          </Text>
        </Animated.View>
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Button title="Track Order" onPress={() => navigation.replace('OrderTracking', { orderId: order?._id })} size="full" />
        <Button title="Back to Home" onPress={() => navigation.replace('MainTabs')} variant="ghost" size="full" style={{ marginTop: 8 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: COLORS.background },
  content:     { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  checkCircle: { width: 120, height: 120, borderRadius: 60, backgroundColor: '#d1fae5', alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
  checkEmoji:  { fontSize: 56 },
  title:       { fontSize: SIZES.xxxl, fontWeight: '800', color: COLORS.text, marginBottom: 6 },
  subtitle:    { fontSize: SIZES.base, color: COLORS.textMid, marginBottom: 8 },
  orderId:     { fontSize: SIZES.sm, fontWeight: '700', color: COLORS.primary, letterSpacing: 1, marginBottom: 24 },
  card:        { backgroundColor: COLORS.white, borderRadius: RADIUS.xl, padding: 20, width: '100%', ...SHADOWS.sm, marginBottom: 24 },
  row:         { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  label:       { fontSize: SIZES.base, color: COLORS.textMid },
  value:       { fontSize: SIZES.base, fontWeight: '600', color: COLORS.text },
  note:        { fontSize: SIZES.sm, color: COLORS.textLight, textAlign: 'center', lineHeight: 20 },
  footer:      { padding: 24, paddingTop: 0 },
});
