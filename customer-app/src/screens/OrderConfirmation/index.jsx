import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Platform, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../utils/theme';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import Button from '../../components/common/Button';

const nativeDriver = Platform.OS !== 'web';

export default function OrderConfirmationScreen({ navigation, route }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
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
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Animated.View style={[styles.checkCircle, { transform: [{ scale: scaleAnim }] }]}>
          <LinearGradient colors={[colors.primary, colors.primaryDark]} style={styles.checkGradient}>
            <Ionicons name="checkmark" size={52} color={colors.white} />
          </LinearGradient>
        </Animated.View>

        <Animated.View style={{ opacity: opacAnim, alignItems: 'center', width: '100%' }}>
          <Text style={styles.eyebrow}>PAYMENT SUCCESSFUL</Text>
          <Text style={styles.title}>Order Confirmed!</Text>
          <Text style={styles.subtitle}>Your food is being prepared with care.</Text>
          <View style={styles.idPill}>
            <Text style={styles.orderId}>#{order?._id?.slice(-8).toUpperCase()}</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Ionicons name="receipt-outline" size={20} color={colors.primary} />
              <Text style={styles.cardTitle}>Order summary</Text>
            </View>
            <View style={styles.row}><Text style={styles.label}>Amount Paid</Text><Text style={[styles.value, styles.paid]}>₹{order?.totalAmount}</Text></View>
            <View style={styles.row}><Text style={styles.label}>Items</Text><Text style={styles.value}>{order?.items?.length}</Text></View>
            <View style={styles.row}><Text style={styles.label}>Delivery to</Text><Text style={styles.value}>Your Location</Text></View>
          </View>

          <View style={styles.note}>
            <View style={styles.noteIcon}><Ionicons name="notifications-outline" size={18} color={colors.primary} /></View>
            <Text style={styles.noteText}>
              We'll notify you as soon as your delivery partner picks up your order. You can track them live on the map.
            </Text>
          </View>
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Button title="Track Order" onPress={() => navigation.replace('OrderTracking', { orderId: order?._id })} size="full" />
        <Button title="Back to Home" onPress={() => navigation.replace('MainTabs')} variant="ghost" size="full" style={{ marginTop: 8 }} />
      </View>
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  content:     { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  checkCircle: { width: 116, height: 116, borderRadius: 58, marginBottom: 26, ...SHADOWS.lg },
  checkGradient: { flex: 1, borderRadius: 58, alignItems: 'center', justifyContent: 'center' },
  eyebrow:     { fontSize: 11, fontWeight: '900', color: colors.success, letterSpacing: 1.1, marginBottom: 8 },
  title:       { fontSize: SIZES.xxxl, fontWeight: '900', color: colors.text, marginBottom: 8, letterSpacing: -0.6, textAlign: 'center' },
  subtitle:    { fontSize: SIZES.base, color: colors.textMid, marginBottom: 14, textAlign: 'center' },
  idPill:      { backgroundColor: colors.primarySoft, paddingHorizontal: 16, paddingVertical: 8, borderRadius: RADIUS.full, marginBottom: 26 },
  orderId:     { fontSize: SIZES.sm, fontWeight: '900', color: colors.primary, letterSpacing: 1.2 },
  card:        { backgroundColor: colors.surface, borderRadius: 24, padding: 20, width: '100%', borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm, marginBottom: 20 },
  cardHead:    { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 12, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  cardTitle:   { fontSize: SIZES.md, fontWeight: '900', color: colors.text },
  row:         { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 },
  label:       { fontSize: SIZES.sm, color: colors.textMid, fontWeight: '600' },
  value:       { fontSize: SIZES.sm, fontWeight: '800', color: colors.text },
  paid:        { color: colors.success },
  note:        { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: colors.primarySoft, borderRadius: 18, padding: 14, width: '100%' },
  noteIcon:    { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  noteText:    { flex: 1, fontSize: SIZES.xs, color: colors.textMid, lineHeight: 18, fontWeight: '600' },
  footer:      { padding: 24, paddingTop: 0 },
});
