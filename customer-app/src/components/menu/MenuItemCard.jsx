import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SIZES, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import VegBadge from '../common/VegBadge';

// Elevated dish tile: details left, square dish photo right, ADD / stepper overlapping photo.
export default function MenuItemCard({ item, quantity, onAdd, onRemove, disabled = false }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  return (
    <View style={[styles.row, disabled && styles.rowDisabled]}>
      <View style={styles.info}>
        <View style={styles.badgeRow}>
          <VegBadge isVeg={item.isVeg} size={13} />
          {item.portionSize ? <Text style={styles.portion}>{item.portionSize}</Text> : null}
        </View>
        <Text style={[styles.name, disabled && styles.nameDisabled]} numberOfLines={2}>{item.name}</Text>
        <Text style={styles.price}>₹{item.sellingPrice}</Text>
        <Text style={styles.desc} numberOfLines={2}>
          {item.description || 'Homestyle taste, cooked fresh and packed hot.'}
        </Text>
      </View>

      <View style={styles.imageCol}>
        <View style={styles.imageWrap}>
          {item.imageUrl ? (
            <Image source={{ uri: item.imageUrl }} style={[styles.image, disabled && styles.imageDisabled]} resizeMode="cover" />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="restaurant-outline" size={28} color={colors.primary} />
            </View>
          )}
        </View>

        {quantity === 0 ? (
          <TouchableOpacity
            style={[styles.addBtn, disabled && styles.addBtnDisabled]}
            onPress={onAdd}
            activeOpacity={disabled ? 1 : 0.85}
            disabled={disabled}
          >
            <Text style={[styles.addText, disabled && styles.addTextDisabled]}>
              {disabled ? 'CLOSED' : 'ADD'}
            </Text>
            {!disabled && <Ionicons name="add" size={14} color={colors.primary} />}
          </TouchableOpacity>
        ) : (
          <View style={[styles.stepper, disabled && styles.stepperDisabled]}>
            <TouchableOpacity onPress={onRemove} style={styles.stepBtn} disabled={disabled} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
              <Ionicons name="remove" size={15} color={colors.white} />
            </TouchableOpacity>
            <Text style={styles.stepQty}>{quantity}</Text>
            <TouchableOpacity onPress={onAdd} style={styles.stepBtn} disabled={disabled} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
              <Ionicons name="add" size={15} color={colors.white} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  row:         { flexDirection: 'row', backgroundColor: colors.surface, marginHorizontal: 16, marginBottom: 12, paddingVertical: 14, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  rowDisabled: { opacity: 0.68 },
  info:        { flex: 1, paddingRight: 10, justifyContent: 'flex-start' },
  badgeRow:    { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  portion:     { fontSize: 10, color: colors.textLight, fontWeight: '700' },
  name:        { fontSize: SIZES.md, fontWeight: '900', color: colors.text, lineHeight: 21, letterSpacing: -0.2, marginBottom: 5 },
  nameDisabled:{ color: colors.textMid },
  price:       { fontSize: 15, fontWeight: '900', color: colors.primary, marginBottom: 6 },
  desc:        { fontSize: 11, color: colors.textLight, lineHeight: 16 },
  imageCol:    { width: 100, alignItems: 'center' },
  imageWrap:   { width: 100, height: 100, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  image:       { width: '100%', height: '100%' },
  imageDisabled:{ opacity: 0.5 },
  imagePlaceholder: { flex: 1, backgroundColor: isDark ? colors.surfaceAlt : colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  addBtn:      { marginTop: -17, height: 36, minWidth: 84, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.primary, borderRadius: 10, paddingHorizontal: 10, ...SHADOWS.sm },
  addBtnDisabled: { borderColor: colors.border, backgroundColor: colors.surfaceAlt },
  addText:     { color: colors.primary, fontWeight: '900', fontSize: 12, letterSpacing: 0.5 },
  addTextDisabled: { color: colors.textLight },
  stepper:     { marginTop: -17, height: 36, minWidth: 92, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 4, ...SHADOWS.sm },
  stepperDisabled: { backgroundColor: colors.textLight },
  stepBtn:     { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  stepQty:     { fontSize: 14, fontWeight: '900', color: colors.white, minWidth: 22, textAlign: 'center' },
});
