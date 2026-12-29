import React from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { addToCart, removeFromCart, deleteFromCart, selectCartTotal } from '../../store/slices/cartSlice';
import { SIZES, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import VegBadge from '../../components/common/VegBadge';
import Button from '../../components/common/Button';
import Header from '../../components/common/Header';

// Swiggy-style clean cart: crisp white item rows, compact bill card, flat teal CTA.
export default function CartScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const dispatch = useDispatch();
  const items = useSelector((s) => s.cart.items);
  const subtotal = useSelector(selectCartTotal);
  const insets = useSafeAreaInsets();

  if (items.length === 0) {
    return (
      <View style={styles.container}>
        <Header title="Your Cart" onBack={() => navigation.goBack()} />
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><Ionicons name="cart-outline" size={36} color={colors.primary} /></View>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySub}>Add something delicious from tonight's menu and make dinner easy.</Text>
          <Button title="Browse menu" onPress={() => navigation.navigate('Menu')} style={{ marginTop: 24, minWidth: 190 }} />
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
        contentContainerStyle={{ paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={() => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>ITEMS</Text>
            <Text style={styles.sectionCount}>{items.length} item{items.length > 1 ? 's' : ''}</Text>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={styles.itemRow}>
            <View style={styles.itemTop}>
              <VegBadge isVeg={item.isVeg} size={14} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.itemName} numberOfLines={2}>{item.name}</Text>
                <Text style={styles.itemPrice}>₹{item.price} each</Text>
              </View>
              <TouchableOpacity onPress={() => dispatch(deleteFromCart(item.menuItem))} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={styles.deleteBtn}>
                <Ionicons name="trash-outline" size={17} color={colors.textLight} />
              </TouchableOpacity>
            </View>
            <View style={styles.rowBottom}>
              <Text style={styles.lineTotal}>₹{item.price * item.quantity}</Text>
              <View style={styles.qtyControl}>
                <TouchableOpacity onPress={() => dispatch(removeFromCart(item.menuItem))} style={styles.qtyBtn}>
                  <Ionicons name="remove" size={15} color={colors.primary} />
                </TouchableOpacity>
                <Text style={styles.qty}>{item.quantity}</Text>
                <TouchableOpacity onPress={() => dispatch(addToCart({ menuItem: item.menuItem, name: item.name, price: item.price, isVeg: item.isVeg }))} style={styles.qtyBtn}>
                  <Ionicons name="add" size={15} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
        ListFooterComponent={() => (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionLabel}>BILL DETAILS</Text>
            </View>
            <View style={styles.summary}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Item total</Text>
                <Text style={styles.summaryValue}>₹{subtotal}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Delivery charges</Text>
                <Text style={[styles.summaryValue, { color: colors.success }]}>Calculated at checkout</Text>
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>To pay</Text>
                <Text style={styles.totalValue}>₹{subtotal}</Text>
              </View>
            </View>
            <View style={styles.noteRow}>
              <Ionicons name="shield-checkmark-outline" size={15} color={colors.textLight} />
              <Text style={styles.note}>Freshly cooked and packed with care</Text>
            </View>
          </View>
        )}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>
        <View style={styles.footerMeta}>
          <Text style={styles.footerTotalLabel}>Total</Text>
          <Text style={styles.footerTotal}>₹{subtotal}</Text>
        </View>
        <Button title="Proceed to checkout" onPress={() => navigation.navigate('Checkout')} style={{ flex: 1 }} icon={<Ionicons name="arrow-forward" size={17} color={colors.white} />} />
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 10 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4 },
  sectionLabel: { fontSize: 10, fontWeight: '900', color: colors.textLight, letterSpacing: 1 },
  sectionCount: { fontSize: 11, fontWeight: '800', color: colors.textMid },
  itemRow: { backgroundColor: colors.surface, paddingHorizontal: 16, paddingVertical: 16, marginHorizontal: 16, marginTop: 10, borderRadius: 14, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start' },
  itemName: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginBottom: 4 },
  itemPrice: { fontSize: SIZES.sm, color: colors.textLight },
  deleteBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, marginLeft: 8 },
  rowBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  lineTotal: { fontSize: SIZES.base, fontWeight: '900', color: colors.text },
  qtyControl: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.primarySoft, borderRadius: 9, paddingHorizontal: 6, paddingVertical: 4, borderWidth: 1, borderColor: colors.primary + '45' },
  qtyBtn: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  qty: { fontSize: SIZES.base, fontWeight: '900', color: colors.primary, minWidth: 18, textAlign: 'center' },
  summary: { backgroundColor: colors.surface, paddingHorizontal: 16, paddingVertical: 4, marginHorizontal: 16, marginTop: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11 },
  summaryLabel: { fontSize: SIZES.sm, color: colors.textMid },
  summaryValue: { fontSize: SIZES.sm, fontWeight: '800', color: colors.text },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: colors.border, marginTop: 4, paddingVertical: 15 },
  totalLabel: { fontSize: SIZES.md, fontWeight: '900', color: colors.text },
  totalValue: { fontSize: SIZES.lg, fontWeight: '900', color: colors.primary },
  noteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 16 },
  note: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600' },
  footer: { paddingHorizontal: 20, paddingTop: 14, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 16 },
  footerMeta: { minWidth: 72 },
  footerTotalLabel: { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '700', marginBottom: 2 },
  footerTotal: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 36 },
  emptyIcon: { width: 80, height: 80, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  emptyTitle: { fontSize: SIZES.xl, fontWeight: '900', color: colors.text, marginBottom: 8 },
  emptySub: { fontSize: SIZES.sm, color: colors.textLight, textAlign: 'center', lineHeight: 21 },
});
