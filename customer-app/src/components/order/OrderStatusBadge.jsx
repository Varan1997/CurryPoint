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
  const c = colors[cfg.color] || colors.textLight;
  const b = colors[cfg.bg] || colors.surfaceAlt;
  return (
    <View style={[styles.badge, { backgroundColor: b + '18', borderColor: b + '30' }]}>
      <View style={[styles.dot, { backgroundColor: c }]} />
      <Text style={[styles.text, { color: c }]}>{cfg.label}</Text>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full, alignSelf: 'flex-start', gap: 6, borderWidth: 1 },
  dot:   { width: 6, height: 6, borderRadius: 3 },
  text:  { fontSize: SIZES.xs, fontWeight: '800' },
});
