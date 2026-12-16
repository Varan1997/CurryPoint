import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { orderAPI } from '../../services/api';
import { logoutCustomer } from '../../store/slices/authSlice';
import { toggleTheme } from '../../store/slices/themeSlice';
import { COLORS, SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import { format } from 'date-fns';

export default function HomeScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const dispatch = useDispatch();
  const { customer } = useSelector((s) => s.auth);
  const [recentOrders, setRecentOrders] = useState([]);
  const [refreshing, setRefreshing]     = useState(false);
  const insets = useSafeAreaInsets();

  const load = async () => {
    try {
      const r = await orderAPI.myOrders();
      setRecentOrders(r.data.data.slice(0, 3));
    } catch {}
  };

  useEffect(() => { load(); }, []);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handleLogout = () => {
    const doLogout = async () => {
      await dispatch(logoutCustomer());
      const rootNav = navigation.getParent?.() || navigation;
      rootNav.reset({ index: 0, routes: [{ name: 'Register' }] });
    };

    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      if (window.confirm('Logout from this account?')) doLogout();
      return;
    }

    Alert.alert('Logout', 'Logout from this account?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: doLogout },
    ]);
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: 32 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      <View style={styles.greetRow}>
        <View>
          <Text style={styles.greeting}>{greeting}</Text>
          <Text style={styles.name}>{customer?.name?.split(' ')[0] || 'there'} 👋</Text>
          <Text style={styles.sub}>What would you like for dinner?</Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={() => dispatch(toggleTheme())} style={styles.iconBtn}>
            <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Notifications')} style={styles.iconBtn}>
            <Ionicons name="notifications-outline" size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleLogout} style={[styles.iconBtn, styles.logoutBtn]}>
            <Ionicons name="log-out-outline" size={20} color={colors.error} />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity activeOpacity={0.92} onPress={() => navigation.navigate('Menu')}>
        <LinearGradient colors={['#1D2438', '#141826']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroBanner}>
          <View style={styles.heroCopy}>
            <View style={styles.heroPill}><Text style={styles.heroPillText}>Tonight's special</Text></View>
            <Text style={styles.heroBannerTitle}>Fresh dinner,{'\n'}delivered hot.</Text>
            <Text style={styles.heroBannerSub}>Browse the menu and place your order in minutes.</Text>
            <View style={styles.heroCta}>
              <Text style={styles.heroCtaText}>Explore menu</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.white} />
            </View>
          </View>
          <View style={styles.heroArt}>
            <Text style={styles.heroEmoji}>🍲</Text>
          </View>
        </LinearGradient>
      </TouchableOpacity>

      <View style={styles.quickRow}>
        {[
          { icon: 'restaurant-outline', label: 'Menu',   screen: 'Menu' },
          { icon: 'receipt-outline',    label: 'Orders', screen: 'Orders' },
          { icon: 'cart-outline',       label: 'Cart',   screen: 'Cart' },
          { icon: 'notifications-outline', label: 'Alerts', screen: 'Notifications' },
        ].map((q) => (
          <TouchableOpacity key={q.label} style={styles.quickCard} onPress={() => navigation.navigate(q.screen)}>
            <View style={styles.quickIcon}>
              <Ionicons name={q.icon} size={20} color={colors.primary} />
            </View>
            <Text style={styles.quickLabel}>{q.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recent orders</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Orders')}><Text style={styles.sectionLink}>See all</Text></TouchableOpacity>
      </View>

      {recentOrders.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}><Ionicons name="bag-handle-outline" size={28} color={colors.primary} /></View>
          <Text style={styles.emptyTitle}>No orders yet</Text>
          <Text style={styles.emptyText}>Your recent orders will show up here after your first meal.</Text>
        </View>
      ) : (
        recentOrders.map((order) => (
          <TouchableOpacity key={order._id} style={styles.orderCard} activeOpacity={0.9} onPress={() => navigation.navigate('OrderTracking', { orderId: order._id })}>
            <View style={styles.orderTop}>
              <View>
                <Text style={styles.orderId}>Order #{order._id.slice(-8).toUpperCase()}</Text>
                <Text style={styles.orderDate}>{format(new Date(order.createdAt), 'dd MMM, hh:mm a')}</Text>
              </View>
              <OrderStatusBadge status={order.status} />
            </View>
            <Text style={styles.orderItems} numberOfLines={2}>{order.items?.map((i) => i.name).join(', ')}</Text>
            <View style={styles.orderBottom}>
              <Text style={styles.orderTotal}>₹{order.totalAmount}</Text>
              <View style={styles.trackRow}><Text style={styles.trackText}>Track order</Text><Ionicons name="chevron-forward" size={14} color={colors.primary} /></View>
            </View>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:       { flex: 1, backgroundColor: colors.background },
  content:         { paddingHorizontal: 20 },
  greetRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 22 },
  greeting:        { fontSize: SIZES.sm, color: colors.textMid, marginBottom: 4, fontWeight: '500' },
  name:            { fontSize: 30, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  sub:             { fontSize: SIZES.sm, color: colors.textLight, marginTop: 4 },
  headerActions:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn:         { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  logoutBtn:       { backgroundColor: '#FFF7F7' },
  heroBanner:      { borderRadius: 28, padding: 22, marginBottom: 22, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', ...SHADOWS.md },
  heroCopy:        { flex: 1, paddingRight: 10 },
  heroPill:        { alignSelf: 'flex-start', backgroundColor: 'rgba(249,115,22,0.18)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full, marginBottom: 14 },
  heroPillText:    { color: '#FDBA8C', fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
  heroBannerTitle: { fontSize: 28, fontWeight: '800', color: colors.white, marginBottom: 8, lineHeight: 34, letterSpacing: -0.4 },
  heroBannerSub:   { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.72)', lineHeight: 20, marginBottom: 18 },
  heroCta:         { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.full },
  heroCtaText:     { color: colors.white, fontWeight: '800', fontSize: SIZES.sm },
  heroArt:         { width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  heroEmoji:       { fontSize: 50 },
  quickRow:        { flexDirection: 'row', gap: 12, marginBottom: 28 },
  quickCard:       { flex: 1, backgroundColor: colors.white, borderRadius: 20, paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  quickIcon:       { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  quickLabel:      { fontSize: SIZES.xs, fontWeight: '700', color: colors.textMid },
  sectionHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle:    { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  sectionLink:     { fontSize: SIZES.sm, fontWeight: '700', color: colors.primary },
  emptyCard:       { backgroundColor: colors.white, borderRadius: 24, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  emptyIcon:       { width: 60, height: 60, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle:      { fontSize: SIZES.md, fontWeight: '800', color: colors.text, marginBottom: 6 },
  emptyText:       { fontSize: SIZES.sm, color: colors.textLight, textAlign: 'center', lineHeight: 20 },
  orderCard:       { backgroundColor: colors.white, borderRadius: 22, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  orderTop:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10, gap: 12 },
  orderId:         { fontSize: SIZES.sm, fontWeight: '800', color: colors.text, marginBottom: 3 },
  orderDate:       { fontSize: SIZES.xs, color: colors.textLight },
  orderItems:      { fontSize: SIZES.sm, color: colors.textMid, marginBottom: 14, lineHeight: 20 },
  orderBottom:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderTotal:      { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  trackRow:        { flexDirection: 'row', alignItems: 'center', gap: 2 },
  trackText:       { fontSize: SIZES.sm, fontWeight: '700', color: colors.primary },
});



