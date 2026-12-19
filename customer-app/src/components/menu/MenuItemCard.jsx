import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SIZES, SHADOWS, RADIUS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import VegBadge from '../common/VegBadge';

export default function MenuItemCard({ item, quantity, onAdd, onRemove, disabled = false }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  return (
    <View style={[styles.card, disabled && styles.cardDisabled]}>
      <View style={styles.imageWrap}>
        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} style={[styles.image, disabled && styles.imageDisabled]} resizeMode="cover" />
        ) : (
          <View style={[styles.imagePlaceholder, disabled && styles.imagePlaceholderDisabled]}>
            <Ionicons name="restaurant" size={30} color={colors.primary} />
          </View>
        )}
        <View style={styles.badgeFloat}>
          <VegBadge isVeg={item.isVeg} size={14} />
        </View>
      </View>

      <View style={styles.info}>
        <View style={styles.topRow}>
          <Text style={[styles.name, disabled && styles.nameDisabled]} numberOfLines={2}>{item.name}</Text>
          {item.portionSize ? <Text style={styles.portion}>{item.portionSize}</Text> : null}
        </View>
        <Text style={styles.desc} numberOfLines={2}>{item.description || 'Freshly prepared and delivered hot.'}</Text>
        <View style={styles.bottom}>
          <View>
            <Text style={styles.priceLabel}>Price</Text>
            <Text style={[styles.price, disabled && styles.priceDisabled]}>₹{item.sellingPrice}</Text>
          </View>
          {quantity === 0 ? (
            <TouchableOpacity
              style={[styles.addBtn, disabled && styles.addBtnDisabled]}
              onPress={onAdd}
              activeOpacity={disabled ? 1 : 0.85}
              disabled={disabled}
            >
              <Text style={[styles.addBtnText, disabled && styles.addBtnTextDisabled]}>Add</Text>
              <Ionicons name="add" size={16} color={disabled ? colors.textLight : colors.primaryDark} />
            </TouchableOpacity>
          ) : (
            <View style={[styles.qtyControl, disabled && styles.qtyControlDisabled]}>
              <TouchableOpacity onPress={onRemove} style={styles.qtyBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} disabled={disabled}>
                <Ionicons name="remove" size={16} color={colors.white} />
              </TouchableOpacity>
              <Text style={styles.qtyText}>{quantity}</Text>
              <TouchableOpacity onPress={onAdd} style={styles.qtyBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} disabled={disabled}>
                <Ionicons name="add" size={16} color={colors.white} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  card:         { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 22, marginBottom: 14, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm, overflow: 'hidden', minHeight: 150 },
  cardDisabled: { opacity: 0.72 },
  imageWrap:    { width: 118, height: 150, backgroundColor: colors.surfaceAlt },
  image:        { width: '100%', height: '100%' },
  imageDisabled:{ opacity: 0.5 },
  imagePlaceholder: { flex: 1, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  imagePlaceholderDisabled: { backgroundColor: colors.surfaceAlt },
  badgeFloat:   { position: 'absolute', top: 10, left: 10, backgroundColor: colors.surface, borderRadius: 999, padding: 4 },
  info:         { flex: 1, padding: 14, justifyContent: 'space-between' },
  topRow:       { gap: 4 },
  name:         { fontSize: SIZES.md, fontWeight: '800', color: colors.text, lineHeight: 22 },
  nameDisabled: { color: colors.textLight },
  portion:      { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600' },
  desc:         { fontSize: SIZES.xs, color: colors.textMid, marginTop: 8, lineHeight: 18, minHeight: 36 },
  bottom:       { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 12 },
  priceLabel:   { fontSize: 10, color: colors.textLight, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  price:        { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  priceDisabled:{ color: colors.textLight },
  addBtn:       { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary + '55', borderRadius: RADIUS.full, paddingHorizontal: 16, paddingVertical: 9, gap: 4 },
  addBtnDisabled:{ borderColor: colors.border, backgroundColor: colors.surfaceAlt },
  addBtnText:   { fontSize: SIZES.sm, fontWeight: '800', color: colors.primaryDark },
  addBtnTextDisabled:{ color: colors.textLight },
  qtyControl:   { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.secondary, borderRadius: RADIUS.full, paddingHorizontal: 4, paddingVertical: 4 },
  qtyControlDisabled: { backgroundColor: colors.secondary },
  qtyBtn:       { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  qtyText:      { minWidth: 28, textAlign: 'center', fontSize: SIZES.base, fontWeight: '800', color: colors.white },
});


