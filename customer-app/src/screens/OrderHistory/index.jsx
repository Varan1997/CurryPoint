import React, { useEffect, useMemo } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { fetchMyOrders } from '../../store/slices/orderSlice';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { format } from 'date-fns';
import VegBadge from '../../components/common/VegBadge';
import Header from '../../components/common/Header';

export default function OrderHistoryScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const dispatch   = useDispatch();
  const { orders, loading } = useSelector((s) => s.order);
  const insets     = useSafeAreaInsets();

  useEffect(() => { dispatch(fetchMyOrders()); }, []);

  // Filter out pending payment orders (incomplete orders)
  const completedOrders = useMemo(() => {
    return orders.filter(order => order.status !== 'pending_payment');
  }, [orders]);

  const styles = makeStyles(colors, isDark);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Header title="My Orders" subtitle={`${completedOrders.length} order${completedOrders.length !== 1 ? 's' : ''} placed`} onBack={() => navigation.goBack()} />
      <FlatList
        data={completedOrders}
        keyExtractor={(i) => i._id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 80 }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => dispatch(fetchMyOrders())} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={() => (
          <LinearGradient colors={isDark ? [colors.surface, colors.surfaceAlt] : ['#1F2937', '#374151']} style={styles.hero}>
            <View style={styles.heroIcon}><Ionicons name="receipt-outline" size={24} color="#FECACA" /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroKicker}>Your order journal</Text>
              <Text style={styles.heroTitle}>Good meals, on repeat.</Text>
              <Text style={styles.heroSub}>Tap any order to revisit details or track a live delivery.</Text>
            </View>
          </LinearGradient>
        )}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('OrderTracking', { orderId: item._id })} activeOpacity={0.85}>
            <View style={styles.cardTop}>
              <View>
                <Text style={styles.orderKicker}>ORDER</Text>
                <Text style={styles.orderId}>#{item._id.slice(-8).toUpperCase()}</Text>
              </View>
              <OrderStatusBadge status={item.status} />
            </View>
            <View style={styles.items}>
              {item.items?.slice(0, 3).map((it, i) => (
                <View key={i} style={styles.itemRow}>
                  <VegBadge isVeg={it.isVeg} size={12} />
                  <Text style={styles.itemName} numberOfLines={1}>{it.name} ×{it.quantity}</Text>
                </View>
              ))}
              {item.items?.length > 3 && <Text style={styles.more}>+{item.items.length - 3} more</Text>}
            </View>
            <View style={styles.cardBottom}>
              <View>
                <Text style={styles.totalLabel}>Order total</Text>
                <Text style={styles.total}>₹{item.totalAmount}</Text>
              </View>
              <View style={styles.dateWrap}>
                <Text style={styles.date}>{format(new Date(item.createdAt), 'dd MMM yyyy, hh:mm a')}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.primary} />
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <LinearGradient colors={isDark ? [colors.surface, colors.surfaceAlt] : ['#FEF2F2', '#FFF7ED']} style={styles.emptyCard}>
              <View style={styles.emptyIcon}><Ionicons name="restaurant-outline" size={32} color={colors.primary} /></View>
              <Text style={styles.emptyText}>{orders.length === 0 ? 'No orders yet' : 'No completed orders yet'}</Text>
              <Text style={styles.emptySub}>
                {orders.length > 0
                  ? 'Complete payment to see your order here'
                  : 'Your first warm, homestyle meal is just a few taps away.'}
              </Text>
              <TouchableOpacity style={styles.exploreBtn} onPress={() => navigation.navigate('Menu')}>
                <Text style={styles.exploreText}>Browse menu</Text>
              </TouchableOpacity>
            </LinearGradient>
          </View>
        )}
      />
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:  { flex: 1, backgroundColor: colors.background },
  list:       { padding: 20 },
  hero:       { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 24, padding: 18, marginBottom: 16, ...SHADOWS.md },
  heroIcon:   { width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  heroKicker: { color: '#FCA5A5', fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.9, marginBottom: 4 },
  heroTitle:  { fontSize: 21, fontWeight: '900', color: colors.white, marginBottom: 4 },
  heroSub:    { fontSize: SIZES.xs, color: 'rgba(255,255,255,0.76)', lineHeight: 18 },
  card:       { backgroundColor: colors.surface, borderRadius: 22, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  cardTop:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  orderKicker:{ fontSize: 9, fontWeight: '800', color: colors.textLight, letterSpacing: 0.8, marginBottom: 2 },
  orderId:    { fontSize: SIZES.md, fontWeight: '900', color: colors.text, letterSpacing: 0.3 },
  items:      { marginBottom: 12, gap: 7 },
  itemRow:    { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemName:   { fontSize: SIZES.sm, color: colors.textMid, flex: 1, fontWeight: '600' },
  more:       { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '700' },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  totalLabel: { fontSize: 10, fontWeight: '700', color: colors.textLight, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  total:      { fontSize: SIZES.xl, fontWeight: '900', color: colors.primary },
  dateWrap:   { alignItems: 'flex-end', flexDirection: 'row', gap: 4 },
  date:       { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600' },
  empty:      { paddingTop: 40, paddingHorizontal: 4 },
  emptyCard:  { borderRadius: 28, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  emptyIcon:  { width: 72, height: 72, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 16, ...SHADOWS.sm },
  emptyText:  { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, marginBottom: 8, textAlign: 'center' },
  emptySub:   { fontSize: SIZES.sm, color: colors.textMid, textAlign: 'center', lineHeight: 20 },
  exploreBtn: { marginTop: 18, backgroundColor: colors.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: RADIUS.full },
  exploreText:{ color: colors.white, fontWeight: '900', fontSize: SIZES.sm },
});
