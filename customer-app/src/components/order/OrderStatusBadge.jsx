import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SIZES, RADIUS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

const STATUS_CONFIG = {
  pending_payment:  { label: 'Pending Payment', color: 'warning', bg: 'warning' },
  confirmed:        { label: 'Confirmed',        color: 'info', bg: 'info' },
  grouped:          { label: 'Being Prepared',   color: 'primary', bg: 'primary' },
  out_for_delivery: { label: 'Out for Delivery', color: 'primary', bg: 'primary' },
  delivered:        { label: 'Delivered',        color: 'success', bg: 'success' },
  returned:         { label: 'Returned',         color: 'error', bg: 'error' },
};

export default function OrderStatusBadge({ status }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const cfg = STATUS_CONFIG[status] || { label: status, color: 'textLight', bg: 'surfaceAlt' };
  return (
    <View style={[styles.badge, { backgroundColor: colors[cfg.bg] + '18' }]}>
      <View style={[styles.dot, { backgroundColor: colors[cfg.color] }]} />
      <Text style={[styles.text, { color: colors[cfg.color] }]}>{cfg.label}</Text>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.full, alignSelf: 'flex-start', gap: 5 },
  dot:   { width: 6, height: 6, borderRadius: 3 },
  text:  { fontSize: SIZES.xs, fontWeight: '600' },
});


