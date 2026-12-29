import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { fetchMyOrders } from '../../store/slices/orderSlice';
import { orderAPI } from '../../services/api';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import { SIZES, SHADOWS } from '../../constants/theme';
import { format } from 'date-fns';
import VegBadge from '../../components/common/VegBadge';
import Header from '../../components/common/Header';
import { showPopup } from '../../components/common/Popup';

// Swiggy-style clean order history: flat white list separated by hairlines.
export default function OrderHistoryScreen({ navigation }) {
  const { colors } = useTheme();
  const dispatch   = useDispatch();
  const { orders, loading } = useSelector((s) => s.order);
  const insets     = useSafeAreaInsets();
  const [busyId, setBusyId] = useState(null);

  useEffect(() => { dispatch(fetchMyOrders()); }, []);

  const styles = makeStyles(colors);

  const confirmCancel = (item) => {
    const paid = item.status === 'confirmed';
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
            setBusyId(item._id);
            try {
              await orderAPI.cancel(item._id);
              await dispatch(fetchMyOrders());
            } catch (err) {
              showPopup('Could not cancel', err?.response?.data?.message || 'Please try again.');
            } finally {
              setBusyId(null);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Header title="My Orders" subtitle={`${orders.length} order${orders.length !== 1 ? 's' : ''}`} onBack={() => navigation.goBack()} />
      <FlatList
        data={orders}
        keyExtractor={(i) => i._id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 40 }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => dispatch(fetchMyOrders())} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={() => (
          <View style={styles.summaryBar}>
            <Ionicons name="receipt-outline" size={17} color={colors.primary} />
            <Text style={styles.summaryText}>Pending orders can be edited or cancelled before payment</Text>
          </View>
        )}
        renderItem={({ item }) => {
          const canEdit   = item.status === 'pending_payment';
          const canCancel = item.status === 'pending_payment' || item.status === 'confirmed';
          return (
            <View style={styles.card}>
              <TouchableOpacity onPress={() => navigation.navigate('OrderTracking', { orderId: item._id })} activeOpacity={0.85}>
                <View style={styles.cardTop}>
                  <View>
                    <Text style={styles.orderKicker}>ORDER</Text>
                    <Text style={styles.orderId}>#{item._id.slice(-8).toUpperCase()}</Text>
                  </View>
                  <OrderStatusBadge status={item.status} />
                </View>
                <View style={styles.itemsBox}>
                  <View style={styles.itemsHead}>
                    <Text style={styles.itemsHeadLabel}>ITEMS</Text>
                    <View style={styles.itemsCount}>
                      <Text style={styles.itemsCountText}>{item.items?.length || 0} dish{item.items?.length === 1 ? '' : 'es'}</Text>
                    </View>
                  </View>
                  {(item.items || []).slice(0, 4).map((it, i) => (
                    <View key={i} style={styles.itemChip}>
                      <VegBadge isVeg={it.isVeg} size={13} />
                      <Text style={styles.itemName} numberOfLines={1}>{it.name}</Text>
                      <View style={styles.itemQty}><Text style={styles.itemQtyText}>×{it.quantity}</Text></View>
                      <Text style={styles.itemPrice}>₹{(it.price || 0) * (it.quantity || 1)}</Text>
                    </View>
                  ))}
                  {item.items?.length > 4 && <Text style={styles.more}>+{item.items.length - 4} more items</Text>}
                </View>
                <View style={styles.cardBottom}>
                  <View>
                    <Text style={styles.totalLabel}>{item.status === 'pending_payment' ? 'Amount payable' : 'Order total'}</Text>
                    <Text style={styles.total}>₹{item.totalAmount}</Text>
                  </View>
                  <View style={styles.dateWrap}>
                    <Text style={styles.date}>{format(new Date(item.createdAt), 'dd MMM yyyy, hh:mm a')}</Text>
                    <Ionicons name="chevron-forward" size={15} color={colors.primary} />
                  </View>
                </View>
              </TouchableOpacity>

              {(canEdit || canCancel) && (
                <View style={styles.actions}>
                  {canEdit && (
                    <TouchableOpacity
                      style={styles.editBtn}
                      disabled={busyId === item._id}
                      onPress={() => navigation.navigate('EditOrder', { orderId: item._id })}
                    >
                      <Ionicons name="create-outline" size={15} color={colors.primary} />
                      <Text style={styles.editText}>Edit order</Text>
                    </TouchableOpacity>
                  )}
                  {canEdit && (
                    <TouchableOpacity
                      style={styles.payBtn}
                      disabled={busyId === item._id}
                      onPress={() => navigation.navigate('Payment', { order: item })}
                    >
                      <Text style={styles.payText}>Pay now</Text>
                    </TouchableOpacity>
                  )}
                  {canCancel && (
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      disabled={busyId === item._id}
                      onPress={() => confirmCancel(item)}
                    >
                      <Ionicons name="close-circle-outline" size={15} color={colors.error} />
                      <Text style={styles.cancelText}>{busyId === item._id ? 'Cancelling...' : 'Cancel'}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          );
        }}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}><Ionicons name="restaurant-outline" size={30} color={colors.primary} /></View>
            <Text style={styles.emptyText}>No orders yet</Text>
            <Text style={styles.emptySub}>Your first warm, homestyle meal is just a few taps away.</Text>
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
  itemsBox:       { backgroundColor: '#F4F0FB', borderRadius: 12, padding: 10, marginBottom: 12, borderWidth: 1, borderColor: '#DCD5EE' },
  itemsHead:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  itemsHeadLabel: { fontSize: 9, fontWeight: '900', color: colors.primary, letterSpacing: 0.9 },
  itemsCount:     { backgroundColor: colors.surface, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, borderWidth: 1, borderColor: '#DCD5EE' },
  itemsCountText: { fontSize: 9, fontWeight: '800', color: colors.primary },
  itemChip:       { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 8, marginBottom: 6, borderWidth: 1, borderColor: '#E3DCF2' },
  itemName:       { fontSize: SIZES.sm, color: colors.text, flex: 1, fontWeight: '800' },
  itemQty:        { backgroundColor: colors.primary, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  itemQtyText:    { fontSize: 10, fontWeight: '900', color: colors.white },
  itemPrice:      { fontSize: SIZES.sm, color: colors.success, fontWeight: '900', minWidth: 44, textAlign: 'right' },
  more:           { fontSize: SIZES.xs, color: colors.primary, fontWeight: '800', marginTop: 2, textAlign: 'center' },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  totalLabel: { fontSize: 10, fontWeight: '700', color: colors.textLight, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  total:      { fontSize: SIZES.lg, fontWeight: '900', color: colors.primary },
  dateWrap:   { alignItems: 'flex-end', flexDirection: 'row', gap: 4 },
  date:       { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600' },
  actions:    { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  editBtn:    { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.primarySoft, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8 },
  editText:   { fontSize: SIZES.xs, fontWeight: '800', color: colors.primary },
  payBtn:     { backgroundColor: colors.primary, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 8, ...SHADOWS.sm },
  payText:    { fontSize: SIZES.xs, fontWeight: '900', color: colors.white },
  cancelBtn:  { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.errorSoft, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8 },
  cancelText: { fontSize: SIZES.xs, fontWeight: '800', color: colors.error },
  empty:      { paddingTop: 54, alignItems: 'center' },
  emptyIcon:  { width: 68, height: 68, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyText:  { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, marginBottom: 8, textAlign: 'center' },
  emptySub:   { fontSize: SIZES.sm, color: colors.textMid, textAlign: 'center', lineHeight: 20 },
  exploreBtn: { marginTop: 18, backgroundColor: colors.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 10, ...SHADOWS.sm },
  exploreText:{ color: colors.white, fontWeight: '900', fontSize: SIZES.sm },
});
