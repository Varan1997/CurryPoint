import React from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { addToCart, removeFromCart, deleteFromCart, selectCartTotal } from '../../store/slices/cartSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import VegBadge from '../../components/common/VegBadge';
import Button from '../../components/common/Button';
import { Ionicons } from '@expo/vector-icons';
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
        <Header title="Your Cart" subtitle="Items you selected" onBack={() => navigation.goBack()} />
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><Ionicons name="cart-outline" size={34} color={colors.primary} /></View>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySub}>Add something delicious from tonightâ€™s menu.</Text>
          <Button title="Browse menu" onPress={() => navigation.navigate('Menu')} style={{ marginTop: 24, minWidth: 180 }} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Your Cart" subtitle={`${items.length} item${items.length > 1 ? 's' : ''}`} onBack={() => navigation.goBack()} />
      <FlatList
        data={items}
        keyExtractor={(i) => i.menuItem}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.rowTop}>
              <VegBadge isVeg={item.isVeg} size={16} />
              <Text style={styles.name} numberOfLines={2}>{item.name}</Text>
              <TouchableOpacity onPress={() => dispatch(deleteFromCart(item.menuItem))} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={styles.deleteBtn}>
                <Ionicons name="trash-outline" size={18} color={colors.error} />
              </TouchableOpacity>
            </View>
            <View style={styles.rowBottom}>
              <Text style={styles.lineTotal}>â‚¹{item.price * item.quantity}</Text>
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
              <Text style={styles.summaryValue}>â‚¹{subtotal}</Text>
            </View>
            <View style={[styles.summaryRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>To pay</Text>
              <Text style={styles.totalValue}>â‚¹{subtotal}</Text>
            </View>
          </View>
        )}
      />
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.footerMeta}>
          <Text style={styles.footerTotalLabel}>Total</Text>
          <Text style={styles.footerTotal}>â‚¹{subtotal}</Text>
        </View>
        <Button title="Proceed to checkout" onPress={() => navigation.navigate('Checkout')} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  list: { padding: 20, paddingBottom: 10 },
  row: { backgroundColor: colors.surface, borderRadius: 20, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  name: { flex: 1, fontSize: SIZES.base, fontWeight: '700', color: colors.text, lineHeight: 20 },
  deleteBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.error + '12', alignItems: 'center', justifyContent: 'center' },
  rowBottom: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lineTotal: { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  qtyControl: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.secondary, borderRadius: RADIUS.full, padding: 4 },
  qtyBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  qty: { width: 30, textAlign: 'center', fontSize: SIZES.base, fontWeight: '800', color: colors.white },
  summary: { backgroundColor: colors.surface, borderRadius: 22, padding: 20, marginTop: 8, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  summaryTitle: { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginBottom: 14 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  summaryLabel: { fontSize: SIZES.sm, color: colors.textMid },
  summaryValue: { fontSize: SIZES.sm, fontWeight: '700', color: colors.text },
  totalRow: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 14 },
  totalLabel: { fontSize: SIZES.md, fontWeight: '800', color: colors.text },
  totalValue: { fontSize: SIZES.lg, fontWeight: '800', color: colors.primary },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyIcon: { width: 78, height: 78, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle: { fontSize: SIZES.xl, fontWeight: '800', color: colors.text },
  emptySub: { fontSize: SIZES.base, color: colors.textLight, marginTop: 8, textAlign: 'center', lineHeight: 22 },
  footer: { paddingHorizontal: 20, paddingTop: 14, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 16 },
  footerMeta: { minWidth: 72 },
  footerTotalLabel: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600', marginBottom: 2 },
  footerTotal: { fontSize: SIZES.xl, fontWeight: '800', color: colors.text },
});






