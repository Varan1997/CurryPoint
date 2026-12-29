import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Image, ImageBackground, Dimensions, FlatList, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { orderAPI, notificationAPI } from '../../services/api';
import { logoutCustomer } from '../../store/slices/authSlice';
import { toggleTheme } from '../../store/slices/themeSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import ConfirmModal from '../../components/common/ConfirmModal';
import { format } from 'date-fns';

const { width: SCREEN_W } = Dimensions.get('window');

export default function HomeScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const dispatch = useDispatch();
  const { customer } = useSelector((s) => s.auth);
  const { orders } = useSelector((s) => s.order);
  const logo = require('../../../assets/images/curry4u_logo_no_yellow.png');
  const curryThumb = require('../../../assets/images/curry3.jpg');
  const slides = useMemo(() => ([
    {
      id: 'chicken',
      image: require('../../../assets/images/chicken_curry.jpg'),
      tag: "Today's special",
      title: "Spicy Chicken\nCurry",
      sub: 'Rich, hot & full of flavour. Order now.',
    },
    {
      id: 'egg',
      image: require('../../../assets/images/egg_curry.jpg'),
      tag: 'Customer favourite',
      title: "Classic Egg\nCurry",
      sub: 'Homely taste, freshly prepared for you.',
    },
    {
      id: 'mixed',
      image: require('../../../assets/images/mixed_curry.jpg'),
      tag: 'Chef special',
      title: "Mixed Veg\nCurry",
      sub: 'Fresh vegetables, rich gravy, homely taste.',
    },
  ]), []);

  const [recentOrders, setRecentOrders] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const sliderRef = useRef(null);
  const actionsAnim = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();

  const loadUnread = useCallback(async () => {
    try {
      const r = await notificationAPI.unreadCount();
      setUnreadCount(Number(r.data?.data?.count || 0));
    } catch {}
  }, []);

  useFocusEffect(useCallback(() => {
    loadUnread();
    const t = setInterval(loadUnread, 20000);
    return () => clearInterval(t);
  }, [loadUnread]));
  const cardW = SCREEN_W - 40;

  const toggleActions = () => {
    const next = !actionsOpen;
    setActionsOpen(next);
    Animated.spring(actionsAnim, {
      toValue: next ? 1 : 0,
      useNativeDriver: true,
      tension: 70,
      friction: 10,
    }).start();
  };

  const styles = useMemo(() => makeStyles(colors, isDark, cardW), [colors, isDark, cardW]);

  const load = async () => {
    try {
      const r = await orderAPI.myOrders();
      const allOrders = r.data.data;
      const completedOrders = allOrders.filter((order) => order.status !== 'pending_payment');
      setRecentOrders(completedOrders.slice(0, 3));
    } catch {}
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => {
        const next = (prev + 1) % slides.length;
        sliderRef.current?.scrollToOffset({ offset: next * cardW, animated: true });
        return next;
      });
    }, 2800);
    return () => clearInterval(timer);
  }, [slides.length, cardW]);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const doLogout = async () => {
    await dispatch(logoutCustomer());
    const rootNav = navigation.getParent?.() || navigation;
    rootNav.reset({ index: 0, routes: [{ name: 'Register' }] });
  };

  const handleLogout = () => setLogoutVisible(true);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const onSlideScroll = (e) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / cardW);
    if (idx !== activeSlide) setActiveSlide(idx);
  };

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: 32 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <View style={styles.greetRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>{greeting}</Text>
            <Text style={styles.name} numberOfLines={1}>{customer?.name || 'there'} </Text>
            <Text style={styles.sub}>What would you like for dinner?</Text>
          </View>
          <View style={styles.headerActions}>
            <Animated.View
              pointerEvents={actionsOpen ? 'auto' : 'none'}
              style={[
                styles.actionsReveal,
                {
                  opacity: actionsAnim,
                  transform: [
                    { translateX: actionsAnim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
                    { scale: actionsAnim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
                  ],
                },
              ]}
            >
              <TouchableOpacity onPress={() => { dispatch(toggleTheme()); }} style={styles.iconBtn}>
                <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { toggleActions(); navigation.navigate('Notifications'); }} style={styles.iconBtn}>
                <Ionicons name="notifications-outline" size={20} color={colors.text} />
                {unreadCount > 0 && (
                  <View style={styles.notifBadge}>
                    <Text style={styles.notifBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { toggleActions(); navigation.navigate('Profile'); }} style={styles.iconBtn}>
                <Ionicons name="person-outline" size={20} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { toggleActions(); navigation.navigate('Support'); }} style={styles.iconBtn}>
                <Ionicons name="help-circle-outline" size={20} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { toggleActions(); handleLogout(); }} style={styles.iconBtn}>
                <Ionicons name="log-out-outline" size={20} color={colors.text} />
              </TouchableOpacity>
            </Animated.View>
            <TouchableOpacity onPress={toggleActions} style={[styles.iconBtn, styles.menuBtn, actionsOpen && styles.menuBtnActive]}>
              <Ionicons name={actionsOpen ? 'close' : 'grid-outline'} size={20} color={actionsOpen ? colors.white : colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.sliderWrap}>
          <FlatList
            ref={sliderRef}
            data={slides}
            keyExtractor={(item) => item.id}
            horizontal
            pagingEnabled
            snapToInterval={cardW}
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onSlideScroll}
            getItemLayout={(_, index) => ({ length: cardW, offset: cardW * index, index })}
            renderItem={({ item }) => (
              <TouchableOpacity activeOpacity={0.94} onPress={() => navigation.navigate('Menu')} style={{ width: cardW }}>
                <ImageBackground source={item.image} style={styles.heroBanner} imageStyle={styles.heroImageStyle}>
                  <LinearGradient colors={['rgba(17,24,39,0.10)', 'rgba(17,24,39,0.78)']} start={{ x: 0, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.heroOverlay}>
                    <View style={styles.heroCopy}>
                      <View style={styles.heroBrandRow}>
                        <View style={styles.heroLogoWrap}><Image source={logo} style={styles.heroLogo} resizeMode="contain" /></View>
                        <Text style={styles.heroBrand}>Curry4U</Text>
                      </View>
                      <View style={styles.heroPill}><Text style={styles.heroPillText}>{item.tag}</Text></View>
                      <Text style={styles.heroBannerTitle}>{item.title}</Text>
                      <Text style={styles.heroBannerSub}>{item.sub}</Text>
                      <View style={styles.heroCta}>
                        <Text style={styles.heroCtaText}>Order now</Text>
                        <Ionicons name="arrow-forward" size={16} color={colors.white} />
                      </View>
                    </View>
                  </LinearGradient>
                </ImageBackground>
              </TouchableOpacity>
            )}
          />
          <View style={styles.dotsRow}>
            {slides.map((s, i) => (
              <View key={s.id} style={[styles.dot, i === activeSlide && styles.dotActive]} />
            ))}
          </View>
        </View>

        <View style={styles.promoRow}>
          <Image source={curryThumb} style={styles.promoImage} />
          <View style={{ flex: 1 }}>
            <Text style={styles.promoTitle}>Curry picks for you</Text>
            <Text style={styles.promoSub}>Freshly prepared meals with homely taste.</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent orders</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Orders')}><Text style={styles.sectionLink}>See all</Text></TouchableOpacity>
        </View>

        {recentOrders.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}><Ionicons name="bag-handle-outline" size={28} color={colors.primary} /></View>
            <Text style={styles.emptyTitle}>{orders.length === 0 ? 'No orders yet' : 'No completed orders yet'}</Text>
            <Text style={styles.emptyText}>{orders.length === 0 ? 'Your recent orders will show up here after your first meal.' : 'Complete payment to see your order here'}</Text>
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
      <ConfirmModal
        visible={logoutVisible}
        onClose={() => setLogoutVisible(false)}
        onConfirm={doLogout}
        title="Logout?"
        message="You'll need to sign in again to place or track orders."
        confirmTitle="Logout"
        cancelTitle="Stay"
        icon="log-out-outline"
        tone="danger"
      />
    </>
  );
}

const makeStyles = (colors, isDark, cardW) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20 },
  greetRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 22 },
  greeting: { fontSize: SIZES.sm, color: colors.textMid, marginBottom: 4, fontWeight: '500' },
  name: { fontSize: 30, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  sub: { fontSize: SIZES.sm, color: colors.textLight, marginTop: 4 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionsReveal: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuBtn: { backgroundColor: colors.primarySoft, borderColor: `${colors.primary}33` },
  menuBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  iconBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  notifBadge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: colors.surface },
  notifBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900', lineHeight: 11 },
  sliderWrap: { marginBottom: 16 },
  heroBanner: { borderRadius: RADIUS.xl, overflow: 'hidden', minHeight: 230, width: cardW, ...SHADOWS.md },
  heroImageStyle: { borderRadius: RADIUS.xl },
  heroOverlay: { padding: 22, minHeight: 230, justifyContent: 'flex-end' },
  heroCopy: { maxWidth: '82%' },
  heroPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(220,38,38,0.28)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full, marginBottom: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  heroPillText: { color: '#FECACA', fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
  heroBannerTitle: { fontSize: 30, fontWeight: '900', color: colors.white, marginBottom: 8, lineHeight: 36, letterSpacing: -0.4 },
  heroBannerSub: { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.82)', lineHeight: 20, marginBottom: 18 },
  heroCta: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.full },
  heroCtaText: { color: colors.white, fontWeight: '800', fontSize: SIZES.sm },
  heroBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  heroLogoWrap: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.white, padding: 4 },
  heroLogo: { width: '100%', height: '100%' },
  heroBrand: { color: colors.white, fontWeight: '900', fontSize: SIZES.sm },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 12 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { width: 22, backgroundColor: colors.primary },
  promoRow: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 12, marginBottom: 24, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  promoImage: { width: 74, height: 74, borderRadius: 18 },
  promoTitle: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginBottom: 4 },
  promoSub: { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 20 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  sectionLink: { fontSize: SIZES.sm, fontWeight: '700', color: colors.primary },
  emptyCard: { backgroundColor: colors.surface, borderRadius: 24, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  emptyIcon: { width: 60, height: 60, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontSize: SIZES.md, fontWeight: '800', color: colors.text, marginBottom: 6 },
  emptyText: { fontSize: SIZES.sm, color: colors.textLight, textAlign: 'center', lineHeight: 20 },
  orderCard: { backgroundColor: colors.surface, borderRadius: 22, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  orderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10, gap: 12 },
  orderId: { fontSize: SIZES.sm, fontWeight: '800', color: colors.text, marginBottom: 3 },
  orderDate: { fontSize: SIZES.xs, color: colors.textLight },
  orderItems: { fontSize: SIZES.sm, color: colors.textMid, marginBottom: 14, lineHeight: 20 },
  orderBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderTotal: { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  trackText: { fontSize: SIZES.sm, fontWeight: '700', color: colors.primary },
});



