import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SIZES, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

export default function Header({ title, subtitle, onBack, right, transparent = false }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const insets = useSafeAreaInsets();
  return (
    <View style={[
      styles.container,
      { paddingTop: insets.top + 10 },
      transparent && styles.transparent,
    ]}>
      <View style={styles.row}>
        {onBack ? (
          <TouchableOpacity
            onPress={onBack}
            style={[styles.backBtn, transparent && styles.backBtnTransparent]}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="arrow-back" size={20} color={transparent ? colors.white : colors.text} />
          </TouchableOpacity>
        ) : <View style={styles.backBtn} />}

        <View style={styles.titleWrap}>
          <Text style={[styles.title, transparent && styles.titleWhite]} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={[styles.subtitle, transparent && styles.subtitleWhite]} numberOfLines={1}>{subtitle}</Text> : null}
        </View>

        <View style={styles.rightSlot}>{right || <View style={{ width: 42 }} />}</View>
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:     { backgroundColor: colors.background, paddingBottom: 14, paddingHorizontal: 20 },
  transparent:   { backgroundColor: 'transparent', borderBottomWidth: 0, position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  row:           { flexDirection: 'row', alignItems: 'center' },
  backBtn:       { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  backBtnTransparent: { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.18)' },
  titleWrap:     { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
  title:         { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  titleWhite:    { color: colors.white },
  subtitle:      { marginTop: 3, fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600' },
  subtitleWhite: { color: 'rgba(255,255,255,0.78)' },
  rightSlot:     { minWidth: 42, alignItems: 'flex-end' },
});
