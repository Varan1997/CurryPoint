import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Image, ImageBackground, Dimensions, FlatList, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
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

  const slides = useMemo(() => ([
    {
      id: 'chicken',
      image: require('../../../assets/images/chicken_curry.jpg'),
      tag: "Today's special",
      title: 'Spicy Chicken Curry',
      sub: 'Rich, hot & full of flavour.',
    },
    {
      id: 'egg',
      image: require('../../../assets/images/egg_curry.jpg'),
      tag: 'Customer favourite',
      title: 'Classic Egg Curry',
      sub: 'Homely taste, freshly prepared.',
    },
    {
      id: 'mixed',
      image: require('../../../assets/images/mixed_curry.jpg'),
      tag: 'Chef special',
      title: 'Mixed Veg Curry',
      sub: 'Fresh vegetables, rich gravy.',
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

  const deliverTo = customer?.formattedAddress
    || [customer?.houseNumber, customer?.addressLine].filter(Boolean).join(', ')
    || 'KPHB, Hyderabad';

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: 32 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
          <View style={styles.addressBlock}>
            <Ionicons name="location" size={16} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.deliverLabel}>DELIVER TO</Text>
              <Text style={styles.deliverText} numberOfLines={1}>{deliverTo}</Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity onPress={() => navigation.navigate('Notifications')} style={styles.iconBtn} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
              <Ionicons name="notifications-outline" size={21} color={colors.text} />
              {unreadCount > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={toggleActions} style={[styles.iconBtn, actionsOpen && styles.iconBtnActive]} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
              <Ionicons name={actionsOpen ? 'close' : 'ellipsis-vertical'} size={20} color={actionsOpen ? colors.white : colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        <Animated.View
          pointerEvents={actionsOpen ? 'auto' : 'none'}
          style={[styles.actionsMenu, { opacity: actionsAnim, transform: [{ translateY: actionsAnim.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }] }]}
        >
          <MenuAction icon="person-outline" label="Profile" onPress={() => { toggleActions(); navigation.navigate('Profile'); }} colors={colors} />
          <MenuAction icon="help-circle-outline" label="Support" onPress={() => { toggleActions(); navigation.navigate('Support'); }} colors={colors} />
          <MenuAction icon={isDark ? 'sunny-outline' : 'moon-outline'} label={isDark ? 'Light mode' : 'Dark mode'} onPress={() => { toggleActions(); dispatch(toggleTheme()); }} colors={colors} />
          <MenuAction icon="log-out-outline" label="Logout" onPress={() => { toggleActions(); handleLogout(); }} colors={colors} danger />
        </Animated.View>

        <View style={styles.greetRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>{greeting},</Text>
            <Text style={styles.name} numberOfLines={1}>{customer?.name || 'there'} 👋</Text>
            <Text style={styles.sub}>What are you craving for dinner?</Text>
          </View>
          <View style={styles.brandMini}>
            <Image source={logo} style={styles.brandLogo} resizeMode="contain" />
            <Text style={styles.brandText}>Curry4U</Text>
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
              <TouchableOpacity activeOpacity={0.95} onPress={() => navigation.navigate('Menu')} style={{ width: cardW }}>
                <ImageBackground source={item.image} style={styles.heroBanner} imageStyle={styles.heroImageStyle}>
                  <View style={styles.heroShade} />
                  <View style={styles.heroCopy}>
                    <View style={styles.heroPill}><Text style={styles.heroPillText}>{item.tag}</Text></View>
                    <Text style={styles.heroBannerTitle}>{item.title}</Text>
                    <Text style={styles.heroBannerSub}>{item.sub}</Text>
                    <View style={styles.heroCta}>
                      <Text style={styles.heroCtaText}>Order now</Text>
                      <Ionicons name="arrow-forward" size={14} color={colors.white} />
                    </View>
                  </View>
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

        <View style={styles.quickRow}>
          <QuickTile icon="restaurant-outline" title="Browse menu" sub="Fresh curries" onPress={() => navigation.navigate('Menu')} colors={colors} />
          <QuickTile icon="receipt-outline" title="My orders" sub="Track & history" onPress={() => navigation.navigate('Orders')} colors={colors} />
          <QuickTile icon="headset-outline" title="Help" sub="We're here" onPress={() => navigation.navigate('Support')} colors={colors} />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent orders</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Orders')}><Text style={styles.sectionLink}>See all</Text></TouchableOpacity>
        </View>

        {recentOrders.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}><Ionicons name="bag-handle-outline" size={26} color={colors.primary} /></View>
            <Text style={styles.emptyTitle}>{orders.length === 0 ? 'No orders yet' : 'No completed orders yet'}</Text>
            <Text style={styles.emptyText}>{orders.length === 0 ? 'Your recent orders will show up here after your first meal.' : 'Complete payment to see your order here'}</Text>
            <TouchableOpacity style={styles.orderNowBtn} onPress={() => navigation.navigate('Menu')}>
              <Text style={styles.orderNowText}>Order now</Text>
            </TouchableOpacity>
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

function MenuAction({ icon, label, onPress, colors, danger }) {
  return (
    <TouchableOpacity style={stylesAction.row} onPress={onPress}>
      <Ionicons name={icon} size={17} color={danger ? colors.error : colors.text} />
      <Text style={[stylesAction.text, danger && { color: colors.error }]}>{label}</Text>
    </TouchableOpacity>
  );
}
const stylesAction = {
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#EDE5DC' },
  text: { fontSize: SIZES.sm, fontWeight: '700', color: '#2E2219' },
};

function QuickTile({ icon, title, sub, onPress, colors }) {
  return (
    <TouchableOpacity style={[stylesTile.box, { borderColor: colors.border, backgroundColor: colors.surface }]} onPress={onPress} activeOpacity={0.9}>
      <View style={stylesTile.icon}><Ionicons name={icon} size={20} color={colors.primary} /></View>
      <Text style={[stylesTile.title, { color: colors.text }]} numberOfLines={1}>{title}</Text>
      <Text style={[stylesTile.sub, { color: colors.textLight }]} numberOfLines={1}>{sub}</Text>
    </TouchableOpacity>
  );
}
const stylesTile = {
  box: { flex: 1, alignItems: 'center', paddingVertical: 15, paddingHorizontal: 6, borderRadius: 14, borderWidth: 1, marginRight: 10, ...SHADOWS.sm },
  icon: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#E7F7F7', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  title: { fontSize: 11, fontWeight: '900', marginBottom: 3 },
  sub: { fontSize: 10, fontWeight: '600' },
};

const makeStyles = (colors, isDark, cardW) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14, paddingTop: 4, backgroundColor: colors.background },
  addressBlock: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, paddingRight: 12 },
  deliverLabel: { fontSize: 9, fontWeight: '900', color: colors.primary, letterSpacing: 0.9, marginBottom: 2 },
  deliverText: { fontSize: SIZES.sm, fontWeight: '800', color: colors.text },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  iconBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  notifBadge: { position: 'absolute', top: -5, right: -5, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: colors.surface },
  notifBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900', lineHeight: 11 },
  actionsMenu: { position: 'absolute', top: 62, right: 20, width: 190, backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, zIndex: 20, elevation: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 16 },
  greetRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, marginBottom: 16 },
  greeting: { fontSize: SIZES.sm, color: colors.textMid, fontWeight: '600', marginBottom: 2 },
  name: { fontSize: 26, fontWeight: '900', color: colors.text, letterSpacing: -0.5 },
  sub: { fontSize: SIZES.xs, color: colors.textLight, marginTop: 4, fontWeight: '600' },
  brandMini: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, ...SHADOWS.sm },
  brandLogo: { width: 22, height: 22 },
  brandText: { fontSize: 11, fontWeight: '900', color: colors.text },
  sliderWrap: { marginBottom: 22 },
  heroBanner: { borderRadius: 18, overflow: 'hidden', height: 192, width: cardW, backgroundColor: colors.surfaceAlt, ...SHADOWS.md },
  heroImageStyle: { borderRadius: 18 },
  heroShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(17,24,39,0.45)' },
  heroCopy: { padding: 18, flex: 1, justifyContent: 'flex-end', maxWidth: '82%' },
  heroPill: { alignSelf: 'flex-start', backgroundColor: colors.surface, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7, marginBottom: 8 },
  heroPillText: { color: colors.primary, fontSize: 9, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.7 },
  heroBannerTitle: { fontSize: 24, fontWeight: '900', color: colors.white, marginBottom: 4, lineHeight: 28, letterSpacing: -0.4 },
  heroBannerSub: { fontSize: SIZES.xs, color: 'rgba(255,255,255,0.85)', marginBottom: 12 },
  heroCta: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 9 },
  heroCtaText: { color: colors.white, fontWeight: '900', fontSize: 11 },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 11 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotActive: { width: 20, backgroundColor: colors.primary },
  quickRow: { flexDirection: 'row', marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  sectionLink: { fontSize: SIZES.sm, fontWeight: '800', color: colors.primary },
  emptyCard: { backgroundColor: colors.surface, borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  emptyIcon: { width: 54, height: 54, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginBottom: 6 },
  emptyText: { fontSize: SIZES.sm, color: colors.textLight, textAlign: 'center', lineHeight: 19 },
  orderNowBtn: { marginTop: 14, backgroundColor: colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  orderNowText: { color: colors.white, fontWeight: '900', fontSize: SIZES.sm },
  orderCard: { backgroundColor: colors.surface, borderRadius: 16, padding: 15, marginBottom: 10, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  orderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10, gap: 12 },
  orderId: { fontSize: SIZES.sm, fontWeight: '900', color: colors.text, marginBottom: 2 },
  orderDate: { fontSize: SIZES.xs, color: colors.textLight },
  orderItems: { fontSize: SIZES.sm, color: colors.textMid, marginBottom: 12, lineHeight: 19 },
  orderBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  orderTotal: { fontSize: SIZES.md, fontWeight: '900', color: colors.text },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  trackText: { fontSize: SIZES.sm, fontWeight: '800', color: colors.primary },
});
