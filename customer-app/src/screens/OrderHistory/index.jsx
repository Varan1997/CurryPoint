import React, { useEffect, useMemo } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { fetchMyOrders, deleteOrder } from '../../store/slices/orderSlice';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { format } from 'date-fns';
import VegBadge from '../../components/common/VegBadge';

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

  const styles = useMemo(() => makeStyles(colors, isDark, completedOrders, orders), [colors, isDark, completedOrders, orders]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>My Orders</Text>
        <Text style={styles.count}>{orders.length} order{orders.length !== 1 ? 's' : ''}</Text>
      </View>
      <FlatList
        data={completedOrders}
        keyExtractor={(i) => i._id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 80 }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => dispatch(fetchMyOrders())} tintColor={colors.primary} />}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('OrderTracking', { orderId: item._id })} activeOpacity={0.85}>
            <View style={styles.cardTop}>
              <Text style={styles.orderId}>#{item._id.slice(-8).toUpperCase()}</Text>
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
              <Text style={styles.total}>₹{item.totalAmount}</Text>
              <Text style={styles.date}>{format(new Date(item.createdAt), 'dd MMM yyyy, hh:mm a')}</Text>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🍽️</Text>
            <Text style={styles.emptyText}>{orders.length === 0 ? 'No orders yet' : 'No completed orders yet'}</Text>
            {orders.length > 0 && (
              <Text style={styles.emptySub}>Complete payment to see your order here</Text>
            )}
          </View>
        )}
      />
    </View>
  );
}

const makeStyles = (colors, isDark, completedOrders, orders) => StyleSheet.create({
  container:  { flex: 1, backgroundColor: colors.background },
  header:     { paddingHorizontal: 20, paddingVertical: 16, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title:      { fontSize: SIZES.xl, fontWeight: '800', color: colors.text },
  count:      { fontSize: SIZES.sm, color: colors.textLight, opacity: completedOrders.length === 0 && orders.length > 0 ? 0.5 : 1 },
  list:       { padding: 16 },
  card:       { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 16, marginBottom: 12, ...SHADOWS.sm },
  cardTop:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  orderId:    { fontSize: SIZES.sm, fontWeight: '700', color: colors.textMid },
  items:      { marginBottom: 10, gap: 4 },
  itemRow:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemName:   { fontSize: SIZES.sm, color: colors.textMid, flex: 1 },
  more:       { fontSize: SIZES.xs, color: colors.textLight },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  total:      { fontSize: SIZES.md, fontWeight: '700', color: colors.primary },
  date:       { fontSize: SIZES.xs, color: colors.textLight },
  empty:      { alignItems: 'center', paddingTop: 80, paddingHorizontal: 32 },
  emptyEmoji: { fontSize: 56, marginBottom: 16 },
  emptyText:  { fontSize: SIZES.base, color: colors.textLight, marginBottom: 8, fontWeight: '600' },
  emptySub:   { fontSize: SIZES.xs, color: colors.textMid, textAlign: 'center', opacity: 0.8 },
});
