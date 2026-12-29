import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, StyleSheet, View, Platform } from 'react-native';
import { RADIUS, SIZES } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import * as Haptics from 'expo-haptics';

// Flat, crisp primary CTA — Swiggy-style solid crimson, no gradient.
export default function Button({
  title, onPress, variant = 'primary', size = 'md',
  loading = false, disabled = false, icon, style, textStyle,
}) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const handlePress = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress?.();
  };

  const isDisabled = disabled || loading;
  const content = loading ? (
    <ActivityIndicator color={variant === 'primary' ? colors.white : colors.primary} size="small" />
  ) : (
    <View style={styles.row}>
      {icon && <View style={styles.iconWrap}>{icon}</View>}
      <Text style={[styles.text, styles[`text_${variant}`], styles[`textSize_${size}`], textStyle]}>
        {title}
      </Text>
    </View>
  );

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={isDisabled}
      activeOpacity={0.88}
      style={[
        styles.base,
        styles[variant],
        styles[`size_${size}`],
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {content}
    </TouchableOpacity>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  base:        { borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  row:         { flexDirection: 'row', alignItems: 'center' },
  iconWrap:    { marginRight: 8 },
  disabled:    { opacity: 0.6 },

  primary:     { backgroundColor: colors.primary },
  secondary:   { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  danger:      { backgroundColor: colors.error },
  ghost:       { backgroundColor: 'transparent' },
  outline:     { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.primary },

  size_sm:     { paddingHorizontal: 14, paddingVertical: 9 },
  size_md:     { paddingHorizontal: 22, paddingVertical: 13 },
  size_lg:     { paddingHorizontal: 28, paddingVertical: 16 },
  size_full:   { paddingHorizontal: 20, paddingVertical: 15, width: '100%' },

  text:        { fontWeight: '900', letterSpacing: 0.1 },
  text_primary:   { color: colors.white },
  text_secondary: { color: colors.text },
  text_danger:    { color: colors.white },
  text_ghost:     { color: colors.primary },
  text_outline:   { color: colors.primary },

  textSize_sm:   { fontSize: SIZES.sm },
  textSize_md:   { fontSize: SIZES.base },
  textSize_lg:   { fontSize: SIZES.md },
  textSize_full: { fontSize: SIZES.md },
});
