import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SIZES } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

const STATUS_CONFIG = {
  pending_payment:  { label: 'Pending Payment', color: 'warning' },
  confirmed:        { label: 'Confirmed',        color: 'info' },
  grouped:          { label: 'Preparing',        color: 'primary' },
  out_for_delivery: { label: 'On the way',       color: 'primary' },
  delivered:        { label: 'Delivered',        color: 'success' },
  returned:         { label: 'Returned',         color: 'error' },
  cancelled:        { label: 'Cancelled',        color: 'error' },
};

export default function OrderStatusBadge({ status }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const cfg = STATUS_CONFIG[status] || { label: status, color: 'textLight' };
  const c = colors[cfg.color] || colors.textLight;
  return (
    <View style={[styles.badge, { backgroundColor: c + (isDark ? '22' : '14') }]}>
      <View style={[styles.dot, { backgroundColor: c }]} />
      <Text style={[styles.text, { color: c }]}>{cfg.label}</Text>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, alignSelf: 'flex-start', gap: 5 },
  dot:   { width: 6, height: 6, borderRadius: 3 },
  text:  { fontSize: 10, fontWeight: '800' },
});
