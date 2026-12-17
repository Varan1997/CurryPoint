import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, StyleSheet, View, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { RADIUS, SIZES } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import * as Haptics from 'expo-haptics';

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

  if (variant === 'primary') {
    return (
      <TouchableOpacity onPress={handlePress} disabled={isDisabled} activeOpacity={0.9} style={[styles.base, styles[`size_${size}`], isDisabled && styles.disabled, style]}>
        <LinearGradient colors={isDisabled ? [colors.primaryDark, colors.primaryDark] : [colors.primary, colors.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.gradient, styles[`size_${size}`]]}>
          {content}
        </LinearGradient>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={isDisabled}
      activeOpacity={0.8}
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
  base:        { borderRadius: RADIUS.xl, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  row:         { flexDirection: 'row', alignItems: 'center' },
  iconWrap:    { marginRight: 8 },
  disabled:    { opacity: 0.65 },
  gradient:    { width: '100%', alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.xl },

  primary:     { backgroundColor: colors.primary },
  secondary:   { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  danger:      { backgroundColor: colors.error },
  ghost:       { backgroundColor: 'transparent' },
  outline:     { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.primary },

  size_sm:     { paddingHorizontal: 16, paddingVertical: 10 },
  size_md:     { paddingHorizontal: 24, paddingVertical: 14 },
  size_lg:     { paddingHorizontal: 32, paddingVertical: 18 },
  size_full:   { paddingHorizontal: 24, paddingVertical: 16, width: '100%' },

  text:        { fontWeight: '700', letterSpacing: 0.2 },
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


