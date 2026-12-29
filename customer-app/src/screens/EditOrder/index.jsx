import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { orderAPI, menuAPI } from '../../services/api';
import { SIZES, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import Header from '../../components/common/Header';
import Button from '../../components/common/Button';
import MenuItemCard from '../../components/menu/MenuItemCard';
import { showPopup } from '../../components/common/Popup';

// Edit an unpaid order's items before proceeding to payment.
export default function EditOrderScreen({ navigation, route }) {
  const { orderId } = route.params || {};
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const orderRes = await orderAPI.get(orderId);
      const o = orderRes.data?.data;
      if (!o) throw new Error('Order not found');
      if (o.status !== 'pending_payment') {
        setError('This order can no longer be edited. Only unpaid orders can be changed.');
        setOrder(o);
        return;
      }
      const buId = o.businessUnit?._id || o.businessUnit;
      let menuItems = [];
      if (buId) {
        const menuRes = await menuAPI.getToday(buId);
        menuItems = menuRes.data?.data?.items || [];
      }

      // Keep any ordered item that is no longer on today's menu so qty stays editable.
      const byId = new Map(menuItems.map((m) => [String(m._id), m]));
      const merged = [...menuItems];
      for (const oi of o.items || []) {
        const key = String(oi.menuItem?._id || oi.menuItem);
        if (!byId.has(key)) {
          const extra = {
            _id: key,
            name: oi.name || 'Item',
            sellingPrice: oi.price || 0,
            isVeg: oi.isVeg,
            isAvailable: true,
          };
          merged.unshift(extra);
          byId.set(key, extra);
        }
      }

      const qty = {};
      for (const oi of o.items || []) {
        const key = String(oi.menuItem?._id || oi.menuItem);
        qty[key] = oi.quantity || 0;
      }
      setOrder(o);
      setItems(merged);
      setQuantities(qty);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Could not load order.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => { load(); }, [load]);

  const adjust = (id, delta) => {
    const key = String(id);
    setQuantities((prev) => {
      const next = Math.max(0, Math.min(50, (prev[key] || 0) + delta));
      return { ...prev, [key]: next };
    });
  };

  const selectedItems = useMemo(() => (
    items
      .filter((i) => (quantities[String(i._id)] || 0) > 0)
      .map((i) => ({ menuItemId: String(i._id), quantity: quantities[String(i._id)] }))
  ), [items, quantities]);

  const total = useMemo(() => (
    items.reduce((sum, i) => sum + (i.sellingPrice || 0) * (quantities[String(i._id)] || 0), 0)
  ), [items, quantities]);

  const handleSave = async () => {
    if (!selectedItems.length) {
      showPopup('Add at least one item', 'Your order needs at least one item before payment.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await orderAPI.update(orderId, { items: selectedItems });
      const updated = res.data?.data;
      navigation.replace('Payment', { order: updated || { ...order, totalAmount: total, items: selectedItems } });
    } catch (err) {
      const msg = err?.response?.data?.message || 'Could not update order. Please try again.';
      setError(msg);
      showPopup('Update failed', msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Header title="Edit order" onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading your order...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Edit order" subtitle="Update items before payment" onBack={() => navigation.goBack()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}
      >
        <View style={styles.infoBar}>
          <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
          <Text style={styles.infoText}>
            Changes are allowed until you complete payment. Once paid, contact support for changes.
          </Text>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {order?.status === 'pending_payment' && (
          <>
            <Text style={styles.sectionTitle}>Choose your items</Text>
            {items.map((item) => (
              <MenuItemCard
                key={String(item._id)}
                item={item}
                quantity={quantities[String(item._id)] || 0}
                onAdd={() => adjust(item._id, 1)}
                onRemove={() => adjust(item._id, -1)}
              />
            ))}
          </>
        )}
      </ScrollView>

      {order?.status === 'pending_payment' && (
        <View style={[styles.footerWrap, { paddingBottom: insets.bottom + 14 }]}>
          <View style={styles.footerMeta}>
            <Text style={styles.footerLabel}>New total</Text>
            <Text style={styles.footerTotal}>₹{total}</Text>
          </View>
          <Button
            title="Save & pay"
            onPress={handleSave}
            loading={saving}
            disabled={saving || selectedItems.length === 0}
            style={{ flex: 1 }}
          />
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container:  { flex: 1, backgroundColor: colors.background },
  center:     { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText:{ fontSize: SIZES.base, color: colors.textMid, fontWeight: '700' },
  content:    { paddingTop: 4 },
  infoBar:    { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginHorizontal: 16, marginTop: 14, marginBottom: 8, backgroundColor: colors.primarySoft, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: colors.primary + '30' },
  infoText:   { flex: 1, fontSize: SIZES.xs, color: colors.textMid, fontWeight: '600', lineHeight: 18 },
  errorText:  { marginHorizontal: 16, marginBottom: 10, color: colors.error, fontSize: SIZES.sm, fontWeight: '700' },
  sectionTitle: { fontSize: SIZES.md, fontWeight: '900', color: colors.text, marginHorizontal: 18, marginVertical: 12 },
  footerWrap: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, paddingHorizontal: 16, paddingTop: 12, ...SHADOWS.sm },
  footerMeta: { minWidth: 78 },
  footerLabel:{ fontSize: 10, fontWeight: '800', color: colors.textLight, textTransform: 'uppercase' },
  footerTotal:{ fontSize: SIZES.xl, fontWeight: '900', color: colors.primary },
});
