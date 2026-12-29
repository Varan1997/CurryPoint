import React, { useEffect, useMemo } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { fetchMyOrders } from '../../store/slices/orderSlice';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import { SIZES, SHADOWS } from '../../constants/theme';
import { format } from 'date-fns';
import VegBadge from '../../components/common/VegBadge';
import Header from '../../components/common/Header';

// Swiggy-style clean order history: flat white list separated by hairlines.
export default function OrderHistoryScreen({ navigation }) {
  const { colors } = useTheme();
  const dispatch   = useDispatch();
  const { orders, loading } = useSelector((s) => s.order);
  const insets     = useSafeAreaInsets();

  useEffect(() => { dispatch(fetchMyOrders()); }, []);

  // Filter out pending payment orders (incomplete orders)
  const completedOrders = useMemo(() => {
    return orders.filter(order => order.status !== 'pending_payment');
  }, [orders]);

  const styles = makeStyles(colors);

  return (
    <View style={styles.container}>
      <Header title="My Orders" subtitle={`${completedOrders.length} order${completedOrders.length !== 1 ? 's' : ''} placed`} onBack={() => navigation.goBack()} />
      <FlatList
        data={completedOrders}
        keyExtractor={(i) => i._id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 40 }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => dispatch(fetchMyOrders())} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={() => (
          <View style={styles.summaryBar}>
            <Ionicons name="receipt-outline" size={17} color={colors.primary} />
            <Text style={styles.summaryText}>Tap any order to view details or track live delivery</Text>
          </View>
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
                <Ionicons name="chevron-forward" size={15} color={colors.primary} />
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}><Ionicons name="restaurant-outline" size={30} color={colors.primary} /></View>
            <Text style={styles.emptyText}>{orders.length === 0 ? 'No orders yet' : 'No completed orders yet'}</Text>
            <Text style={styles.emptySub}>
              {orders.length > 0
                ? 'Complete payment to see your order here'
                : 'Your first warm, homestyle meal is just a few taps away.'}
            </Text>
            <TouchableOpacity style={styles.exploreBtn} onPress={() => navigation.navigate('Menu')}>
              <Text style={styles.exploreText}>Browse menu</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container:  { flex: 1, backgroundColor: colors.background },
  list:       { paddingHorizontal: 16 },
  summaryBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primarySoft, padding: 12, borderRadius: 10, marginTop: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.primary + '30' },
  summaryText:{ flex: 1, fontSize: SIZES.xs, color: colors.textMid, fontWeight: '600' },
  card:       { backgroundColor: colors.surface, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 12, ...SHADOWS.sm },
  cardTop:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  orderKicker:{ fontSize: 9, fontWeight: '900', color: colors.textLight, letterSpacing: 0.8, marginBottom: 2 },
  orderId:    { fontSize: SIZES.base, fontWeight: '900', color: colors.text, letterSpacing: 0.2 },
  items:      { marginBottom: 12, gap: 7 },
  itemRow:    { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemName:   { fontSize: SIZES.sm, color: colors.textMid, flex: 1, fontWeight: '600' },
  more:       { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '700' },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  totalLabel: { fontSize: 10, fontWeight: '700', color: colors.textLight, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  total:      { fontSize: SIZES.lg, fontWeight: '900', color: colors.primary },
  dateWrap:   { alignItems: 'flex-end', flexDirection: 'row', gap: 4 },
  date:       { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600' },
  empty:      { paddingTop: 54, alignItems: 'center' },
  emptyIcon:  { width: 68, height: 68, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyText:  { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, marginBottom: 8, textAlign: 'center' },
  emptySub:   { fontSize: SIZES.sm, color: colors.textMid, textAlign: 'center', lineHeight: 20 },
  exploreBtn: { marginTop: 18, backgroundColor: colors.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 10, ...SHADOWS.sm },
  exploreText:{ color: colors.white, fontWeight: '900', fontSize: SIZES.sm },
});
