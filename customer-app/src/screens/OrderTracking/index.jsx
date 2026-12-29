import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Animated, Platform, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch } from 'react-redux';
import { orderAPI } from '../../services/api';
import { fetchMyOrders } from '../../store/slices/orderSlice';
import { getSocket } from '../../services/socket';
import { SIZES, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import Header from '../../components/common/Header';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import VegBadge from '../../components/common/VegBadge';
import DeliveryMap from '../../components/order/DeliveryMap';
import { showPopup } from '../../components/common/Popup';

const STEPS = ['confirmed', 'grouped', 'out_for_delivery', 'delivered'];
const STEP_META = {
  confirmed: { label: 'Order confirmed', sub: 'We received your order', icon: 'checkmark-circle-outline' },
  grouped: { label: 'Preparing', sub: 'Your food is being prepared', icon: 'restaurant-outline' },
  out_for_delivery: { label: 'Out for delivery', sub: 'Partner is on the way', icon: 'bicycle-outline' },
  delivered: { label: 'Delivered', sub: 'Enjoy your meal', icon: 'home-outline' },
  pending_payment: { label: 'Payment pending', sub: 'Complete payment to confirm your order', icon: 'card-outline' },
  cancelled: { label: 'Order cancelled', sub: 'This order is no longer active', icon: 'close-circle-outline' },
};
const nativeDriver = Platform.OS !== 'web';

// Swiggy-style clean live tracking: flat status card, map, crisp step timeline.
export default function OrderTracking({ navigation, route }) {
  const { orderId } = route.params;
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [partnerLocation, setPartnerLocation] = useState(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const load = async () => {
    try {
      const r = await orderAPI.get(orderId);
      const data = r.data.data;
      setOrder(data);
      if (data?.partnerLocation?.lat != null) setPartnerLocation(data.partnerLocation);
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
  }, [orderId]);

  // Live partner location via socket (real-time)
  useEffect(() => {
    let mounted = true;
    let sock;
    const onLocation = (payload) => {
      if (!mounted) return;
      if (!payload || String(payload.orderId) !== String(orderId)) return;
      if (payload.lat == null || payload.lng == null) return;
      setPartnerLocation({
        lat: payload.lat,
        lng: payload.lng,
        updatedAt: payload.updatedAt || new Date().toISOString(),
        distanceMeters: payload.distanceMeters,
        etaMinutes: payload.etaMinutes,
      });
    };

    (async () => {
      try {
        sock = await getSocket();
        if (!sock || !mounted) return;
        sock.emit('tracking:join', { orderId });
        sock.on('tracking:location', onLocation);
      } catch {}
    })();

    return () => {
      mounted = false;
      try {
        if (sock) {
          sock.off('tracking:location', onLocation);
          sock.emit('tracking:leave', { orderId });
        }
      } catch {}
    };
  }, [orderId]);

  useEffect(() => {
    if (order?.status === 'out_for_delivery') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 800, useNativeDriver: nativeDriver }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: nativeDriver }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [order?.status]);

  const rawIdx = STEPS.indexOf(order?.status);
  const stepIdx = rawIdx === -1 && order?.status === 'delivered' ? STEPS.length - 1 : rawIdx;
  const activeStep = stepIdx >= 0 ? STEPS[stepIdx] : 'confirmed';
  const activeMeta = STEP_META[order?.status] || STEP_META[activeStep] || STEP_META.confirmed;
  const showTracking = ['confirmed', 'grouped', 'out_for_delivery'].includes(order?.status);
  const canEdit   = order?.status === 'pending_payment';
  const canCancel = order?.status === 'pending_payment' || order?.status === 'confirmed';
  const canTake   = order?.status === 'out_for_delivery';

  const confirmCancel = () => {
    const paid = order.status === 'confirmed';
    showPopup(
      'Cancel this order?',
      paid
        ? 'Your paid order will be cancelled. Contact support for refund assistance.'
        : 'This unpaid order will be cancelled.',
      [
        { text: 'Keep order', style: 'cancel' },
        {
          text: 'Cancel order',
          style: 'destructive',
          onPress: async () => {
            setCancelBusy(true);
            try {
              await orderAPI.cancel(order._id);
              await load();
            } catch (err) {
              showPopup('Could not cancel', err?.response?.data?.message || 'Please try again.');
            } finally {
              setCancelBusy(false);
            }
          },
        },
      ]
    );
  };

  const confirmTaken = () => {
    showPopup(
      'Taken — received your order?',
      'Tap Taken only after you have your food. This marks the delivery complete.',
      [
        { text: 'Not yet', style: 'cancel' },
        {
          text: 'Taken',
          style: 'default',
          onPress: async () => {
            setConfirming(true);
            try {
              await orderAPI.confirmReceived(order._id);
              await Promise.allSettled([load(), dispatch(fetchMyOrders())]);
              showPopup('Order delivered', 'Thanks for confirming! Enjoy your meal.');
            } catch (err) {
              showPopup('Could not confirm', err?.response?.data?.message || 'Please try again.');
            } finally {
              setConfirming(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Header title="Track order" onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <View style={styles.loadingIcon}><Ionicons name="receipt-outline" size={28} color={colors.primary} /></View>
          <Text style={styles.loadingText}>Loading order...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Track order" subtitle="Live from kitchen to doorstep" onBack={() => navigation.goBack()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.primary} />}
      >
        <View style={styles.statusCard}>
          <View style={styles.statusTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>ORDER STATUS</Text>
              <Text style={styles.heroTitle}>{activeMeta.label}</Text>
              <Text style={styles.heroSub}>{activeMeta.sub}</Text>
            </View>
            <View style={styles.statusIconWrap}>
              <Ionicons name={activeMeta.icon} size={24} color={colors.primary} />
            </View>
          </View>

          <View style={styles.metaRow}>
            <View>
              <Text style={styles.metaLabel}>ORDER ID</Text>
              <Text style={styles.metaValue}>#{order?._id?.slice(-8)?.toUpperCase() || '--------'}</Text>
            </View>
            <OrderStatusBadge status={order?.status || 'confirmed'} />
          </View>

          <View style={styles.liveRow}>
            <View style={[styles.liveDot, { backgroundColor: partnerLocation ? colors.success : colors.textLight }]} />
            <Text style={styles.liveText}>
              {partnerLocation
                ? 'Live partner location connected'
                : 'Auto-updates every 15s'}
            </Text>
            <Text style={styles.liveHint}>Pull to refresh</Text>
          </View>
        </View>

        {(canEdit || canCancel) && (
          <View style={styles.actionCard}>
            {canEdit && (
              <>
                <TouchableOpacity
                  style={styles.actionPrimary}
                  onPress={() => navigation.navigate('Payment', { order })}
                >
                  <Text style={styles.actionPrimaryText}>Pay now</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionSecondary}
                  onPress={() => navigation.navigate('EditOrder', { orderId: order._id })}
                >
                  <Ionicons name="create-outline" size={15} color={colors.primary} />
                  <Text style={styles.actionSecondaryText}>Edit items</Text>
                </TouchableOpacity>
              </>
            )}
            {canCancel && (
              <TouchableOpacity
                style={styles.actionDanger}
                disabled={cancelBusy}
                onPress={confirmCancel}
              >
                <Ionicons name="close-circle-outline" size={15} color={colors.error} />
                <Text style={styles.actionDangerText}>{cancelBusy ? 'Cancelling...' : 'Cancel order'}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {showTracking && (
          <View style={styles.mapWrap}>
            <DeliveryMap order={order} partnerLocation={partnerLocation} />
          </View>
        )}

        {canTake && (
          <View style={styles.takeCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.takeTitle}>Received your order?</Text>
              <Text style={styles.takeSub}>Tap Taken only after you have the food in hand.</Text>
            </View>
            <TouchableOpacity style={[styles.takeBtn, confirming && { opacity: 0.7 }]} onPress={confirmTaken} disabled={confirming}>
              <Ionicons name="checkmark-done" size={18} color={colors.white} />
              <Text style={styles.takeBtnText}>{confirming ? 'Confirming...' : 'Taken'}</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Delivery progress</Text>
          {STEPS.map((step, i) => {
            const done = stepIdx >= i;
            const current = stepIdx === i;
            const meta = STEP_META[step];
            return (
              <View key={step} style={styles.step}>
                <View style={styles.stepLeft}>
                  <Animated.View style={[
                    styles.stepCircle,
                    done && styles.stepCircleDone,
                    current && styles.stepCircleCurrent,
                    current && { transform: [{ scale: pulseAnim }] },
                  ]}>
                    <Ionicons
                      name={done ? meta.icon.replace('-outline', '') : meta.icon}
                      size={17}
                      color={done ? colors.white : colors.textLight}
                    />
                  </Animated.View>
                  {i < STEPS.length - 1 && <View style={[styles.stepLine, stepIdx > i && styles.stepLineDone]} />}
                </View>
                <View style={[styles.stepInfo, i === STEPS.length - 1 && { paddingBottom: 0 }]}>
                  <Text style={[styles.stepLabel, done && styles.stepLabelDone]}>{meta.label}</Text>
                  <Text style={[styles.stepSub, current && styles.stepSubCurrent]}>{current ? 'In progress...' : meta.sub}</Text>
                </View>
                {done && !current ? <Ionicons name="checkmark" size={17} color={colors.success} /> : null}
              </View>
            );
          })}
        </View>

        <View style={styles.card}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Your items</Text>
            <Text style={styles.countText}>{order?.items?.length || 0} items</Text>
          </View>
          {order?.items?.map((item, i) => (
            <View key={`${item.name}-${i}`} style={[styles.itemRow, i === (order.items.length - 1) && styles.itemRowLast]}>
              <VegBadge isVeg={item.isVeg} size={14} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.itemQty}>Qty {item.quantity}</Text>
              </View>
              <Text style={styles.itemPrice}>₹{(item.price || 0) * (item.quantity || 0)}</Text>
            </View>
          ))}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total paid</Text>
            <Text style={styles.totalValue}>₹{order?.totalAmount || 0}</Text>
          </View>
        </View>

        {order?.status === 'delivered' && (
          <View style={styles.deliveredCard}>
            <Ionicons name="checkmark-circle" size={26} color={colors.success} />
            <View style={{ flex: 1 }}>
              <Text style={styles.deliveredTitle}>Delivered successfully</Text>
              <Text style={styles.deliveredSub}>Hope you enjoyed your meal. Come hungry again soon!</Text>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingIcon: { width: 64, height: 64, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  loadingText: { color: colors.textMid, fontSize: SIZES.base, fontWeight: '700' },
  content: { paddingHorizontal: 0, paddingTop: 4 },
  liveBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.primarySoft, paddingHorizontal: 16, paddingVertical: 12, marginHorizontal: 16, marginTop: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.primary + '30' },
  statusCard: { backgroundColor: colors.surface, padding: 18, borderRadius: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 14, marginHorizontal: 16, marginTop: 12, ...SHADOWS.sm },
  statusTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  eyebrow: { fontSize: 10, fontWeight: '900', color: colors.primary, letterSpacing: 1, marginBottom: 6 },
  heroTitle: { fontSize: 24, fontWeight: '900', color: colors.text, letterSpacing: -0.4, marginBottom: 4 },
  heroSub: { fontSize: SIZES.sm, color: colors.textMid },
  statusIconWrap: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.border, marginTop: 14, paddingTop: 12 },
  metaLabel: { fontSize: 9, fontWeight: '900', color: colors.textLight, letterSpacing: 0.8, marginBottom: 3 },
  metaValue: { fontSize: SIZES.base, fontWeight: '900', color: colors.text },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, backgroundColor: colors.surface, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  liveText: { flex: 1, fontSize: SIZES.xs, color: colors.text, fontWeight: '700' },
  liveHint: { fontSize: 10, color: colors.textLight, fontWeight: '600' },
  actionCard: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginHorizontal: 16, marginBottom: 14, backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  actionPrimary: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 9, ...SHADOWS.sm },
  actionPrimaryText: { color: colors.white, fontSize: SIZES.xs, fontWeight: '900' },
  actionSecondary: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 9 },
  actionSecondaryText: { color: colors.primary, fontSize: SIZES.xs, fontWeight: '800' },
  actionDanger: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.errorSoft, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 9 },
  actionDangerText: { color: colors.error, fontSize: SIZES.xs, fontWeight: '800' },
  takeCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 16, marginBottom: 14, backgroundColor: colors.successSoft, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.success + '40', ...SHADOWS.sm },
  takeTitle: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginBottom: 3 },
  takeSub: { fontSize: SIZES.xs, color: colors.textMid, lineHeight: 17 },
  takeBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.success, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10, ...SHADOWS.sm },
  takeBtnText: { color: colors.white, fontSize: SIZES.sm, fontWeight: '900' },
  mapWrap: { marginBottom: 14, marginHorizontal: 16, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  card: { backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, paddingVertical: 16, marginBottom: 14, marginHorizontal: 16, ...SHADOWS.sm },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginBottom: 14 },
  countText: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '700', marginBottom: 14 },
  step: { flexDirection: 'row', alignItems: 'flex-start' },
  stepLeft: { alignItems: 'center', width: 40, marginRight: 10 },
  stepCircle: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  stepCircleDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepCircleCurrent: { shadowColor: colors.primary, shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.22, shadowRadius: 8, elevation: 3 },
  stepLine: { width: 2, flex: 1, minHeight: 24, backgroundColor: colors.border, marginVertical: 3 },
  stepLineDone: { backgroundColor: colors.primary },
  stepInfo: { flex: 1, paddingTop: 1, paddingBottom: 20 },
  stepLabel: { fontSize: SIZES.base, fontWeight: '700', color: colors.textLight, marginBottom: 3 },
  stepLabelDone: { color: colors.text, fontWeight: '900' },
  stepSub: { fontSize: SIZES.xs, color: colors.textLight, lineHeight: 17 },
  stepSubCurrent: { color: colors.primary, fontWeight: '700' },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  itemRowLast: { borderBottomWidth: 0 },
  itemName: { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginBottom: 2 },
  itemQty: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600' },
  itemPrice: { fontSize: SIZES.base, fontWeight: '900', color: colors.text },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 14, borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: colors.border },
  totalLabel: { fontSize: SIZES.base, fontWeight: '800', color: colors.text },
  totalValue: { fontSize: SIZES.lg, fontWeight: '900', color: colors.primary },
  deliveredCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.successSoft, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.success + '35', marginHorizontal: 16, marginBottom: 12, ...SHADOWS.sm },
  deliveredTitle: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginBottom: 3 },
  deliveredSub: { fontSize: SIZES.xs, color: colors.textMid },
});
