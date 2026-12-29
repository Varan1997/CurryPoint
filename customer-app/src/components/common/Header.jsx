import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SIZES, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';

// Swiggy-style flat white app bar: left-aligned back + title, hairline divider.
export default function Header({ title, subtitle, onBack, right, transparent = false }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.container, { paddingTop: insets.top }, transparent && styles.transparent]}>
      <View style={styles.row}>
        {onBack ? (
          <TouchableOpacity
            onPress={onBack}
            style={styles.backBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
        ) : <View style={{ width: 24 }} />}

        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
        </View>

        <View style={styles.rightSlot}>{right || null}</View>
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { backgroundColor: colors.surface, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border, ...SHADOWS.sm },
  transparent: { backgroundColor: 'transparent', borderBottomWidth: 0, position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  row: { flexDirection: 'row', alignItems: 'center', height: 48, gap: 12 },
  backBtn: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  titleWrap: { flex: 1 },
  title: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  subtitle: { marginTop: 2, fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600' },
  rightSlot: { minWidth: 32, alignItems: 'flex-end' },
});
