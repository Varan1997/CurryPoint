import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Animated, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { orderAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import Header from '../../components/common/Header';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import DeliveryMap from '../../components/order/DeliveryMap';
import VegBadge from '../../components/common/VegBadge';

const STEPS = ['confirmed', 'grouped', 'out_for_delivery', 'delivered'];
const STEP_LABELS = { confirmed: 'Order Confirmed', grouped: 'Being Prepared', out_for_delivery: 'Out for Delivery', delivered: 'Delivered' };
const STEP_ICONS  = { confirmed: '✅', grouped: '👨‍🍳', out_for_delivery: '🛵', delivered: '🎉' };
const nativeDriver = Platform.OS !== 'web';

export default function OrderTracking({ navigation, route }) {
  const { orderId } = route.params;
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const insets  = useSafeAreaInsets();
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const load = async () => {
    try { const r = await orderAPI.get(orderId); setOrder(r.data.data); } catch {}
    setLoading(false);
  };

  useEffect(() => {
    load();
    // Auto-refresh every 30 seconds for live tracking
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [orderId]);

  useEffect(() => {
    if (order?.status === 'out_for_delivery') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.1, duration: 800, useNativeDriver: nativeDriver }),
          Animated.timing(pulseAnim, { toValue: 1,   duration: 800, useNativeDriver: nativeDriver }),
        ])
      ).start();
    }
  }, [order?.status]);

  const stepIdx = STEPS.indexOf(order?.status);

  if (loading) {
    return (
      <View style={styles.container}>
        <Header title="Track Order" onBack={() => navigation.goBack()} />
        <View style={styles.center}><Text style={styles.loadingText}>Loading…</Text></View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Track Order" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.primary} />}
      >
        {/* Status */}
        <View style={styles.statusCard}>
          <Text style={styles.orderId}>Order #{order?._id?.slice(-8).toUpperCase()}</Text>
          <OrderStatusBadge status={order?.status || ''} />
          <Text style={styles.statusNote}>Pull down to refresh • Auto-updates every 30s</Text>
        </View>

        {/* Progress Steps */}
        <View style={styles.stepsCard}>
          {STEPS.map((step, i) => {
            const done    = stepIdx >= i;
            const current = stepIdx === i;
            return (
              <View key={step} style={styles.step}>
                <View style={styles.stepLeft}>
                  <Animated.View style={[
                    styles.stepCircle,
                    done    && styles.stepCircleDone,
                    current && { transform: [{ scale: pulseAnim }] },
                  ]}>
                    <Text style={styles.stepIcon}>{done ? STEP_ICONS[step] : (i + 1)}</Text>
                  </Animated.View>
                  {i < STEPS.length - 1 && <View style={[styles.stepLine, done && styles.stepLineDone]} />}
                </View>
                <View style={styles.stepInfo}>
                  <Text style={[styles.stepLabel, done && styles.stepLabelDone]}>{STEP_LABELS[step]}</Text>
                  {current && <Text style={styles.stepCurrent}>In progress…</Text>}
                </View>
              </View>
            );
          })}
        </View>

        {/* Live delivery route */}
        <DeliveryMap order={order} />

        {/* Order items */}
        <View style={styles.itemsCard}>
          <Text style={styles.sectionTitle}>Your Items</Text>
          {order?.items?.map((item, i) => (
            <View key={i} style={styles.itemRow}>
              <VegBadge isVeg={item.isVeg} size={14} />
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.itemQty}>×{item.quantity}</Text>
              <Text style={styles.itemPrice}>₹{item.price * item.quantity}</Text>
            </View>
          ))}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Paid</Text>
            <Text style={styles.totalValue}>₹{order?.totalAmount}</Text>
          </View>
        </View>

        {/* Delivery details */}
        {order?.status === 'delivered' && (
          <View style={[styles.itemsCard, { backgroundColor: colors.successSoft }]}>
            <Text style={{ fontSize: SIZES.lg, fontWeight: '700', color: colors.success, textAlign: 'center' }}>🎉 Delivered!</Text>
            <Text style={{ textAlign: 'center', color: colors.success, marginTop: 6 }}>Enjoy your meal!</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: colors.background },
  center:       { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText:  { color: colors.textMid, fontSize: SIZES.base },
  content:      { padding: 20 },
  statusCard:   { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 20, ...SHADOWS.sm, marginBottom: 16, alignItems: 'center', gap: 8 },
  orderId:      { fontSize: SIZES.sm, fontWeight: '700', color: colors.textLight, letterSpacing: 1 },
  statusNote:   { fontSize: SIZES.xs, color: colors.textLight, marginTop: 4 },
  stepsCard:    { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 20, ...SHADOWS.sm, marginBottom: 16 },
  step:         { flexDirection: 'row', marginBottom: 4 },
  stepLeft:     { alignItems: 'center', width: 44 },
  stepCircle:   { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  stepCircleDone:{ backgroundColor: colors.successSoft },
  stepIcon:     { fontSize: 16 },
  stepLine:     { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 4, minHeight: 20 },
  stepLineDone: { backgroundColor: colors.success },
  stepInfo:     { flex: 1, paddingLeft: 12, paddingBottom: 20 },
  stepLabel:    { fontSize: SIZES.base, fontWeight: '600', color: colors.textLight },
  stepLabelDone:{ color: colors.text },
  stepCurrent:  { fontSize: SIZES.xs, color: colors.primary, marginTop: 2 },
  itemsCard:    { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 20, ...SHADOWS.sm, marginBottom: 12 },
  sectionTitle: { fontSize: SIZES.base, fontWeight: '700', color: colors.text, marginBottom: 12 },
  itemRow:      { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  itemName:     { flex: 1, fontSize: SIZES.base, color: colors.text },
  itemQty:      { fontSize: SIZES.sm, color: colors.textLight },
  itemPrice:    { fontSize: SIZES.base, fontWeight: '600', color: colors.text },
  totalRow:     { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 12, marginTop: 4 },
  totalLabel:   { fontSize: SIZES.md, fontWeight: '700', color: colors.text },
  totalValue:   { fontSize: SIZES.md, fontWeight: '800', color: colors.primary },
});
