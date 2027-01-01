import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Platform, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../utils/theme';
import { SIZES, SHADOWS } from '../../constants/theme';
import Button from '../../components/common/Button';

const nativeDriver = Platform.OS !== 'web';

// Swiggy-style clean confirmation: flat white success state, crisp order summary.
export default function OrderConfirmationScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { order }  = route.params;
  const insets     = useSafeAreaInsets();
  const scaleAnim  = useRef(new Animated.Value(0)).current;
  const opacAnim   = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: nativeDriver, tension: 80, friction: 6 }),
      Animated.timing(opacAnim,  { toValue: 1, duration: 400, useNativeDriver: nativeDriver }),
    ]).start();
  }, []);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 30, paddingBottom: 24 }]} showsVerticalScrollIndicator={false}>
        <Animated.View style={[styles.checkCircle, { transform: [{ scale: scaleAnim }] }]}>
          <Ionicons name="checkmark" size={46} color={colors.white} />
        </Animated.View>

        <Animated.View style={{ opacity: opacAnim, alignItems: 'center', width: '100%' }}>
          <Text style={styles.eyebrow}>PAYMENT SUCCESSFUL</Text>
          <Text style={styles.title}>Order Confirmed</Text>
          <Text style={styles.subtitle}>Your food is being prepared with care.</Text>
          <View style={styles.idPill}>
            <Text style={styles.orderId}>#{order?._id?.slice(-8).toUpperCase()}</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Ionicons name="receipt-outline" size={18} color={colors.primary} />
              <Text style={styles.cardTitle}>Order summary</Text>
            </View>
            <View style={styles.row}><Text style={styles.label}>Amount paid</Text><Text style={[styles.value, styles.paid]}>₹{order?.totalAmount}</Text></View>
            <View style={styles.divider} />
            <View style={styles.row}><Text style={styles.label}>Items</Text><Text style={styles.value}>{order?.items?.length}</Text></View>
            <View style={styles.divider} />
            <View style={styles.row}><Text style={styles.label}>Delivery to</Text><Text style={styles.value} numberOfLines={2}>
              {order?.deliveryAddress?.addressLine || order?.deliveryAddress?.formattedAddress || 'Your location'}
            </Text></View>
          </View>

          <View style={styles.note}>
            <Ionicons name="notifications-outline" size={18} color={colors.primary} />
            <Text style={styles.noteText}>
              We'll notify you as soon as your delivery partner picks up your order. Track them live on the map.
            </Text>
          </View>
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>
        <Button title="Track Order" onPress={() => navigation.replace('OrderTracking', { orderId: order?._id })} size="full" />
        <Button title="Back to Home" onPress={() => navigation.replace('MainTabs')} variant="ghost" size="full" style={{ marginTop: 8 }} />
      </View>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  content:     { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  checkCircle: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  eyebrow:     { fontSize: 10, fontWeight: '900', color: colors.success, letterSpacing: 1.1, marginBottom: 8 },
  title:       { fontSize: 30, fontWeight: '900', color: colors.text, marginBottom: 8, letterSpacing: -0.6, textAlign: 'center' },
  subtitle:    { fontSize: SIZES.sm, color: colors.textMid, marginBottom: 16, textAlign: 'center' },
  idPill:      { backgroundColor: colors.primarySoft, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, marginBottom: 26 },
  orderId:     { fontSize: SIZES.sm, fontWeight: '900', color: colors.primary, letterSpacing: 1 },
  card:        { backgroundColor: colors.surface, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, paddingHorizontal: 18, width: '100%', marginBottom: 20 },
  cardHead:    { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  cardTitle:   { fontSize: SIZES.base, fontWeight: '900', color: colors.text },
  row:         { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12 },
  divider:     { height: 1, backgroundColor: colors.border },
  label:       { fontSize: SIZES.sm, color: colors.textMid, fontWeight: '600' },
  value:       { fontSize: SIZES.sm, fontWeight: '800', color: colors.text },
  paid:        { color: colors.success },
  note:        { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: colors.surfaceAlt, padding: 14, borderRadius: 10, width: '100%', borderWidth: 1, borderColor: colors.border },
  noteText:    { flex: 1, fontSize: SIZES.xs, color: colors.textMid, lineHeight: 18, fontWeight: '600' },
  footer:      { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
});
