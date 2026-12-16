import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SIZES, RADIUS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

const STATUS_CONFIG = {
  pending_payment:  { label: 'Pending Payment', color: '#f59e0b', bg: '#fef3c7' },
  confirmed:        { label: 'Confirmed',        color: '#3b82f6', bg: '#dbeafe' },
  grouped:          { label: 'Being Prepared',   color: '#8b5cf6', bg: '#ede9fe' },
  out_for_delivery: { label: 'Out for Delivery', color: '#f97316', bg: '#ffedd5' },
  delivered:        { label: 'Delivered',        color: '#10b981', bg: '#d1fae5' },
  returned:         { label: 'Returned',         color: '#ef4444', bg: '#fee2e2' },
};

export default function OrderStatusBadge({ status }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const cfg = STATUS_CONFIG[status] || { label: status, color: colors.textLight, bg: colors.surfaceAlt };
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <View style={[styles.dot, { backgroundColor: cfg.color }]} />
      <Text style={[styles.text, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.full, alignSelf: 'flex-start', gap: 5 },
  dot:   { width: 6, height: 6, borderRadius: 3 },
  text:  { fontSize: SIZES.xs, fontWeight: '600' },
});


