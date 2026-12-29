import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { groupAPI, deliveryAPI } from '../../services/api';
import { showPopup } from '../../components/common/Popup';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { Ionicons } from '@expo/vector-icons';

export default function ReturnRequestScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { partner } = useSelector((s) => s.auth);
  const [reason, setReason]       = useState('');
  const [group, setGroup]         = useState(null);
  const [selectedOrders, setSelectedOrders] = useState([]);
  const [loading, setLoading]     = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const insets = useSafeAreaInsets();

  const loadGroup = async () => {
    if (!partner?.activeGroupId) { showPopup('No active group', 'Claim a group first to submit a return.'); return; }
    setLoading(true);
    try {
      const r = await groupAPI.get(partner.activeGroupId);
      const g = r.data.data;
      setGroup(g);
      // Pre-select undelivered orders
      const undelivered = (g.orderIds || []).filter((o) => o.status !== 'delivered');
      setSelectedOrders(undelivered.map((o) => o._id));
    } catch (err) { console.warn('Load group failed:', err?.message || err); }
    setLoading(false);
  };

  const toggleOrder = (id) => {
    setSelectedOrders((prev) => prev.includes(id) ? prev.filter((o) => o !== id) : [...prev, id]);
  };

  const handleSubmit = async () => {
    if (!reason.trim()) { showPopup('Enter a reason', 'Please describe why these orders are being returned.'); return; }
    if (selectedOrders.length === 0) { showPopup('Select at least one order', 'Choose the orders you want to return.'); return; }
    setSubmitting(true);
    try {
      await deliveryAPI.submitReturn({ orderIds: selectedOrders, reason });
      showPopup('Return Request Submitted', 'Please bring the packages to the Food Point.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (err) { console.warn('Return request failed:', err?.message || err); }
    setSubmitting(false);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Return Undelivered Orders</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        {!group ? (
          <TouchableOpacity style={styles.loadBtn} onPress={loadGroup} disabled={loading}>
            <Text style={styles.loadBtnText}>{loading ? 'Loading…' : 'Load My Active Group'}</Text>
          </TouchableOpacity>
        ) : (
          <>
            <View style={styles.infoCard}>
              <Text style={styles.infoTitle}>Group #{group._id.slice(-6).toUpperCase()}</Text>
              <Text style={styles.infoSub}>{(group.orderIds || []).filter((o) => o.status !== 'delivered').length} undelivered orders</Text>
            </View>

            <Text style={styles.sectionTitle}>Select Orders to Return</Text>
            {(group.orderIds || []).filter((o) => o.status !== 'delivered').map((order) => (
              <TouchableOpacity
                key={order._id}
                style={[styles.orderRow, selectedOrders.includes(order._id) && styles.orderRowSelected]}
                onPress={() => toggleOrder(order._id)}
              >
                <Ionicons name={selectedOrders.includes(order._id) ? 'checkbox' : 'square-outline'} size={22} color={colors.primary} />
                <Text style={styles.orderRowText}>Order #{(order._id || '').slice(-8).toUpperCase()}</Text>
              </TouchableOpacity>
            ))}

            <Text style={styles.sectionTitle}>Reason for Return</Text>
            <TextInput
              style={styles.reasonInput}
              placeholder="e.g. Customer not reachable, address not found…"
              placeholderTextColor={colors.textLight}
              multiline
              numberOfLines={4}
              value={reason}
              onChangeText={setReason}
            />

            <View style={styles.warningCard}>
              <Text style={styles.warningText}>
                ⚠️ You must physically bring the packages to the Food Point.{'\n'}Staff will confirm receipt with a photo.
              </Text>
            </View>

            <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={submitting}>
              <Text style={styles.submitBtnText}>{submitting ? 'Submitting…' : 'Submit Return Request'}</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:          { flex: 1, backgroundColor: colors.background },
  header:             { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 },
  backBtn:            { width: 36, height: 36, borderRadius: RADIUS.full, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  title:              { fontSize: SIZES.base, fontWeight: '800', color: colors.text, flex: 1, textAlign: 'center' },
  content:            { padding: 20 },
  loadBtn:            { backgroundColor: colors.primary, borderRadius: RADIUS.xl, padding: 16, alignItems: 'center' },
  loadBtnText:        { color: colors.white, fontWeight: '800', fontSize: SIZES.base },
  infoCard:           { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: colors.border },
  infoTitle:          { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  infoSub:            { fontSize: SIZES.sm, color: colors.textMid, marginTop: 4 },
  sectionTitle:       { fontSize: SIZES.sm, fontWeight: '700', color: colors.textMid, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  orderRow:           { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: RADIUS.lg, padding: 14, marginBottom: 8, gap: 10, borderWidth: 1, borderColor: colors.border },
  orderRowSelected:   { borderColor: colors.primary, backgroundColor: `${colors.primary}10` },
  orderRowText:       { fontSize: SIZES.base, fontWeight: '600', color: colors.text },
  reasonInput:        { backgroundColor: colors.surface, borderRadius: RADIUS.lg, padding: 16, fontSize: SIZES.base, color: colors.text, borderWidth: 1, borderColor: colors.border, minHeight: 100, textAlignVertical: 'top', marginBottom: 20 },
  warningCard:        { backgroundColor: `${colors.warning}20`, borderRadius: RADIUS.lg, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: `${colors.warning}40` },
  warningText:        { fontSize: SIZES.sm, color: colors.warning, lineHeight: 20 },
  submitBtn:          { backgroundColor: colors.error, borderRadius: RADIUS.xl, padding: 16, alignItems: 'center' },
  submitBtnText:      { color: colors.white, fontWeight: '800', fontSize: SIZES.base },
});

