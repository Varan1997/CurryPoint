import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '../../utils/theme';

export default function VegBadge({ isVeg, size = 16 }) {
  const { colors } = useTheme();
  const color = isVeg ? colors.veg : colors.nonVeg;
  return (
    <View style={[styles.outer, { width: size, height: size, borderColor: color }]}>
      <View style={[styles.inner, { width: size * 0.5, height: size * 0.5, backgroundColor: color, borderRadius: size * 0.25 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { borderWidth: 1.5, borderRadius: 2, alignItems: 'center', justifyContent: 'center' },
  inner: {},
});