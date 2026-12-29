import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Animated, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { orderAPI } from '../../services/api';
import { getSocket } from '../../services/socket';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import Header from '../../components/common/Header';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import VegBadge from '../../components/common/VegBadge';
import DeliveryMap from '../../components/order/DeliveryMap';

const STEPS = ['confirmed', 'grouped', 'out_for_delivery', 'delivered'];
const STEP_META = {
  confirmed: { label: 'Order confirmed', sub: 'We received your order', icon: 'checkmark-circle-outline' },
  grouped: { label: 'Preparing', sub: 'Your food is being prepared', icon: 'restaurant-outline' },
  out_for_delivery: { label: 'Out for delivery', sub: 'Partner is on the way', icon: 'bicycle-outline' },
  delivered: { label: 'Delivered', sub: 'Enjoy your meal', icon: 'home-outline' },
};
const nativeDriver = Platform.OS !== 'web';

export default function OrderTracking({ navigation, route }) {
  const { orderId } = route.params;
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [partnerLocation, setPartnerLocation] = useState(null);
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
  const activeMeta = STEP_META[activeStep] || STEP_META.confirmed;
  const showTracking = ['confirmed', 'grouped', 'out_for_delivery'].includes(order?.status) && order?.status !== 'delivered';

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
      <Header title="Track order" subtitle="Live updates from kitchen to doorstep" onBack={() => navigation.goBack()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.primary} />}
      >
        <LinearGradient
          colors={isDark ? [colors.surface, colors.surfaceAlt] : ['#1F2937', '#374151']}
          style={styles.heroCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>LIVE ORDER STATUS</Text>
              <Text style={styles.heroTitle}>{activeMeta.label}</Text>
              <Text style={styles.heroSub}>{activeMeta.sub}</Text>
            </View>
            <View style={styles.heroIconWrap}>
              <Ionicons name={activeMeta.icon} size={28} color="#FECACA" />
            </View>
          </View>
          <View style={styles.heroDivider} />
          <View style={styles.heroMetaRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.metaLabel}>Order ID</Text>
              <Text style={styles.metaValue}>#{order?._id?.slice(-8)?.toUpperCase() || '--------'}</Text>
            </View>
            <View style={styles.metaRight}>
              <OrderStatusBadge status={order?.status || 'confirmed'} />
            </View>
          </View>
          <View style={styles.liveRow}>
            <View style={[styles.liveDot, { backgroundColor: partnerLocation ? '#4ADE80' : '#FCA5A5' }]} />
            <Text style={styles.liveText}>
              {partnerLocation
                ? 'Live partner location connected  ·  Pull down to refresh'
                : 'Auto-updates every 15s  ·  Pull down to refresh'}
            </Text>
          </View>
        </LinearGradient>

        {showTracking && (
          <DeliveryMap order={order} partnerLocation={partnerLocation} />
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
                      size={18}
                      color={done ? colors.white : colors.textLight}
                    />
                  </Animated.View>
                  {i < STEPS.length - 1 && <View style={[styles.stepLine, stepIdx > i && styles.stepLineDone]} />}
                </View>
                <View style={[styles.stepInfo, i === STEPS.length - 1 && { paddingBottom: 0 }]}>
                  <Text style={[styles.stepLabel, done && styles.stepLabelDone]}>{meta.label}</Text>
                  <Text style={[styles.stepSub, current && styles.stepSubCurrent]}>{current ? 'In progress...' : meta.sub}</Text>
                </View>
                {done && !current ? <Ionicons name="checkmark" size={18} color={colors.success} /> : null}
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
              <View style={{ flex: 1 }}>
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
            <View style={styles.deliveredIcon}><Ionicons name="checkmark-circle" size={28} color={colors.success} /></View>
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

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  loadingText: { color: colors.textMid, fontSize: SIZES.base, fontWeight: '600' },
  content: { padding: 20 },
  heroCard: { borderRadius: 28, padding: 20, marginBottom: 16, ...SHADOWS.md },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  eyebrow: { fontSize: 10, fontWeight: '800', color: '#FCA5A5', letterSpacing: 1.1, marginBottom: 8 },
  heroTitle: { fontSize: 26, fontWeight: '900', color: colors.white, letterSpacing: -0.4, marginBottom: 6 },
  heroSub: { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.78)', lineHeight: 20 },
  heroIconWrap: { width: 56, height: 56, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  heroDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.14)', marginVertical: 16 },
  heroMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  metaLabel: { fontSize: SIZES.xs, color: 'rgba(255,255,255,0.62)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  metaValue: { fontSize: SIZES.lg, fontWeight: '900', color: colors.white },
  metaRight: { alignItems: 'flex-end' },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 12, paddingVertical: 10, borderRadius: RADIUS.md },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  liveText: { flex: 1, fontSize: SIZES.xs, color: 'rgba(255,255,255,0.86)', fontWeight: '600' },
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: colors.border, marginBottom: 16, ...SHADOWS.sm },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  sectionTitle: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, marginBottom: 14 },
  countText: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '700', marginBottom: 14 },
  step: { flexDirection: 'row', alignItems: 'flex-start' },
  stepLeft: { alignItems: 'center', width: 42, marginRight: 12 },
  stepCircle: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  stepCircleDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepCircleCurrent: { shadowColor: colors.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 10, elevation: 4 },
  stepLine: { width: 2, flex: 1, minHeight: 26, backgroundColor: colors.border, marginVertical: 4 },
  stepLineDone: { backgroundColor: colors.primary },
  stepInfo: { flex: 1, paddingTop: 2, paddingBottom: 22 },
  stepLabel: { fontSize: SIZES.base, fontWeight: '700', color: colors.textLight, marginBottom: 3 },
  stepLabelDone: { color: colors.text, fontWeight: '800' },
  stepSub: { fontSize: SIZES.xs, color: colors.textLight, lineHeight: 18 },
  stepSubCurrent: { color: colors.primary, fontWeight: '700' },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  itemRowLast: { borderBottomWidth: 0 },
  itemName: { fontSize: SIZES.base, fontWeight: '700', color: colors.text, marginBottom: 2 },
  itemQty: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600' },
  itemPrice: { fontSize: SIZES.base, fontWeight: '800', color: colors.text },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 14, marginTop: 4, borderTopWidth: 1, borderTopColor: colors.border },
  totalLabel: { fontSize: SIZES.base, fontWeight: '700', color: colors.textMid },
  totalValue: { fontSize: SIZES.xl, fontWeight: '900', color: colors.primary },
  deliveredCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.successSoft, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: `${colors.success}30` },
  deliveredIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  deliveredTitle: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginBottom: 4 },
  deliveredSub: { fontSize: SIZES.sm, color: colors.textMid },
});
