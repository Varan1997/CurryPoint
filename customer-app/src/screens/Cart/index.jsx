import React from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { addToCart, removeFromCart, deleteFromCart, selectCartTotal } from '../../store/slices/cartSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import VegBadge from '../../components/common/VegBadge';
import Button from '../../components/common/Button';
import Header from '../../components/common/Header';

export default function CartScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const dispatch = useDispatch();
  const items = useSelector((s) => s.cart.items);
  const subtotal = useSelector(selectCartTotal);
  const insets = useSafeAreaInsets();

  if (items.length === 0) {
    return (
      <View style={styles.container}>
        <Header title="Your Cart" subtitle="Good food is waiting" onBack={() => navigation.goBack()} />
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><Ionicons name="cart-outline" size={36} color={colors.primary} /></View>
          <Text style={styles.emptyTitle}>Your cart feels light</Text>
          <Text style={styles.emptySub}>Add something delicious from tonight's menu and make dinner easy.</Text>
          <Button title="Explore menu" onPress={() => navigation.navigate('Menu')} style={{ marginTop: 24, minWidth: 190 }} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Your Cart" subtitle={`${items.length} item${items.length > 1 ? 's' : ''} ready for checkout`} onBack={() => navigation.goBack()} />

      <FlatList
        data={items}
        keyExtractor={(i) => i.menuItem}
        contentContainerStyle={{ padding: 20, paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={() => (
          <View style={styles.promiseCard}>
            <View style={styles.promiseIcon}><Ionicons name="flame" size={18} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.promiseTitle}>Freshly prepared, packed with care</Text>
              <Text style={styles.promiseSub}>Review your picks and we’ll handle the rest.</Text>
            </View>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={styles.itemRow}>
            <View style={styles.itemTop}>
              <VegBadge isVeg={item.isVeg} size={16} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.itemName} numberOfLines={2}>{item.name}</Text>
                <Text style={styles.itemPrice}>₹{item.price} each</Text>
              </View>
              <TouchableOpacity onPress={() => dispatch(deleteFromCart(item.menuItem))} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={styles.deleteBtn}>
                <Ionicons name="trash-outline" size={18} color={colors.error} />
              </TouchableOpacity>
            </View>
            <View style={styles.rowBottom}>
              <Text style={styles.lineTotal}>₹{item.price * item.quantity}</Text>
              <View style={styles.qtyControl}>
                <TouchableOpacity onPress={() => dispatch(removeFromCart(item.menuItem))} style={styles.qtyBtn}>
                  <Ionicons name="remove" size={16} color={colors.white} />
                </TouchableOpacity>
                <Text style={styles.qty}>{item.quantity}</Text>
                <TouchableOpacity onPress={() => dispatch(addToCart({ menuItem: item.menuItem, name: item.name, price: item.price, isVeg: item.isVeg }))} style={styles.qtyBtn}>
                  <Ionicons name="add" size={16} color={colors.white} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
        ListFooterComponent={() => (
          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>Bill details</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Item total</Text>
              <Text style={styles.summaryValue}>₹{subtotal}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Delivery</Text>
              <Text style={[styles.summaryValue, { color: colors.success }]}>Calculated at checkout</Text>
            </View>
            <View style={[styles.summaryRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>To pay</Text>
              <Text style={styles.totalValue}>₹{subtotal}</Text>
            </View>
          </View>
        )}
      />
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.footerMeta}>
          <Text style={styles.footerTotalLabel}>Total</Text>
          <Text style={styles.footerTotal}>₹{subtotal}</Text>
        </View>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={0.92} onPress={() => navigation.navigate('Checkout')}>
          <LinearGradient colors={[colors.primary, colors.primaryDark]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.checkoutBtn}>
            <Text style={styles.checkoutText}>Proceed to checkout</Text>
            <Ionicons name="arrow-forward" size={18} color={colors.white} />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  promiseCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: isDark ? colors.surface : '#1F2937', borderRadius: 20, padding: 16, marginBottom: 16, ...SHADOWS.sm },
  promiseIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  promiseTitle: { color: colors.white, fontSize: SIZES.sm, fontWeight: '900' },
  promiseSub: { color: 'rgba(255,255,255,0.72)', fontSize: SIZES.xs, marginTop: 3 },
  itemRow: { backgroundColor: colors.surface, borderRadius: 22, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start' },
  itemName: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginBottom: 4 },
  itemPrice: { fontSize: SIZES.sm, color: colors.textLight },
  deleteBtn: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.error + '10', marginLeft: 8 },
  rowBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  lineTotal: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text },
  qtyControl: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surfaceAlt, borderRadius: RADIUS.full, paddingHorizontal: 6, paddingVertical: 6, borderWidth: 1, borderColor: colors.border },
  qtyBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  qty: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, minWidth: 18, textAlign: 'center' },
  summary: { backgroundColor: colors.surface, borderRadius: 22, padding: 18, borderWidth: 1, borderColor: colors.border, marginTop: 6, ...SHADOWS.sm },
  summaryTitle: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginBottom: 12 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7 },
  summaryLabel: { fontSize: SIZES.sm, color: colors.textMid },
  summaryValue: { fontSize: SIZES.sm, fontWeight: '700', color: colors.text },
  totalRow: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 14 },
  totalLabel: { fontSize: SIZES.md, fontWeight: '900', color: colors.text },
  totalValue: { fontSize: SIZES.lg, fontWeight: '900', color: colors.primary },
  footer: { paddingHorizontal: 20, paddingTop: 14, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 16 },
  footerMeta: { minWidth: 72 },
  footerTotalLabel: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600', marginBottom: 2 },
  footerTotal: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text },
  checkoutBtn: { paddingVertical: 16, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  checkoutText: { color: colors.white, fontWeight: '900', fontSize: SIZES.base },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 36 },
  emptyIcon: { width: 84, height: 84, borderRadius: 28, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  emptyTitle: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text, marginBottom: 8 },
  emptySub: { fontSize: SIZES.base, color: colors.textLight, textAlign: 'center', lineHeight: 22 },
});
