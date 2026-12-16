import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../../constants/theme';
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
          <TouchableOpacity onPress={onBack} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="arrow-back" size={20} color={transparent ? colors.white : colors.text} />
          </TouchableOpacity>
        ) : <View style={styles.backBtn} />}

        <View style={styles.titleWrap}>
          <Text style={[styles.title, transparent && styles.titleWhite]} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={[styles.subtitle, transparent && styles.subtitleWhite]} numberOfLines={1}>{subtitle}</Text> : null}
        </View>

        <View style={styles.rightSlot}>{right || null}</View>
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:     { backgroundColor: colors.background, paddingBottom: 14, paddingHorizontal: 20 },
  transparent:   { backgroundColor: 'transparent', borderBottomWidth: 0, position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  row:           { flexDirection: 'row', alignItems: 'center' },
  backBtn:       { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.75)' },
  titleWrap:     { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
  title:         { fontSize: SIZES.lg, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  titleWhite:    { color: colors.white },
  subtitle:      { marginTop: 2, fontSize: SIZES.xs, color: colors.textLight, fontWeight: '500' },
  subtitleWhite: { color: 'rgba(255,255,255,0.75)' },
  rightSlot:     { width: 40, alignItems: 'flex-end' },
});


