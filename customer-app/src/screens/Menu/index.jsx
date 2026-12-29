import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity, RefreshControl, ImageBackground } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { addToCart, removeFromCart, selectCartCount } from '../../store/slices/cartSlice';
import { menuAPI, scheduleAPI } from '../../services/api';
import MenuItemCard from '../../components/menu/MenuItemCard';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { Ionicons } from '@expo/vector-icons';

export default function MenuScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const dispatch   = useDispatch();
  const { customer } = useSelector((s) => s.auth);
  const cartItems  = useSelector((s) => s.cart.items);
  const cartCount  = useSelector(selectCartCount);
  const [menu, setMenu]       = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]     = useState(null);
  const [filterVeg, setFilterVeg] = useState(null); // null = all
  const [timeUntilOpen, setTimeUntilOpen] = useState('');
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const insets = useSafeAreaInsets();

  const businessUnitId = customer?.registeredBU?._id || (typeof customer?.registeredBU === 'string' ? customer.registeredBU : null);
  const startTime = schedule?.startTime ? new Date(schedule.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
  const closeTime = schedule?.closeTime ? new Date(schedule.closeTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';

  const loadMenu = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      if (!businessUnitId) {
        setMenu(null);
        setSchedule(null);
        setError('Business unit not found for this account. Please login again.');
        return;
      }
      const r = await menuAPI.getToday(businessUnitId);
      setMenu(r.data?.data || null);

      // Load booking schedule info (time window decides open/close)
      try {
        const windowOpen = (x) => {
          if (!x?.startTime || !x?.closeTime) return false;
          const now = Date.now();
          return now >= new Date(x.startTime).getTime() && now < new Date(x.closeTime).getTime();
        };

        const [todayRes, activeRes] = await Promise.allSettled([
          scheduleAPI.getToday(businessUnitId),
          scheduleAPI.list(businessUnitId), // /schedules/active fallback
        ]);

        const todayData = todayRes.status === 'fulfilled' ? (todayRes.value.data?.data || null) : null;
        const activeData = activeRes.status === 'fulfilled' ? (activeRes.value.data?.data || null) : null;

        // Prefer whichever is actually open right now by real time.
        const picked = [activeData, todayData].find(windowOpen) || activeData || todayData || null;
        setSchedule(picked);
      } catch (err) {
        setSchedule(null);
      }
    } catch (err) {
      setMenu(null);
      setSchedule(null);
      setError(err.response?.data?.message || 'Failed to load menu.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [businessUnitId]);

  useFocusEffect(
    useCallback(() => {
      loadMenu();
    }, [loadMenu])
  );

  React.useEffect(() => {
    if (!schedule?.startTime || !schedule?.closeTime) {
      setIsBookingOpen(false);
      setTimeUntilOpen('');
      return undefined;
    }

    const tick = () => {
      const nowMs = Date.now();
      const startMs = new Date(schedule.startTime).getTime();
      const closeMs = new Date(schedule.closeTime).getTime();

      const openNow = nowMs >= startMs && nowMs < closeMs;
      setIsBookingOpen((prev) => (prev === openNow ? prev : openNow));

      if (nowMs >= closeMs) {
        setTimeUntilOpen('Closed');
        return;
      }
      if (openNow) {
        setTimeUntilOpen('Open now');
        return;
      }

      const diff = startMs - nowMs;
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      if (hours > 0) setTimeUntilOpen(`${hours}h ${minutes}m`);
      else if (minutes > 0) setTimeUntilOpen(`${minutes}m ${seconds}s`);
      else setTimeUntilOpen(`${seconds}s`);
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [schedule?.startTime, schedule?.closeTime]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadMenu({ silent: true });
    setRefreshing(false);
  };

  const getQty = (id) => cartItems.find((i) => i.menuItem === id)?.quantity || 0;
  const items = menu?.items?.filter((i) => {
    if (filterVeg === true)  return i.isVeg === true;
    if (filterVeg === false) return i.isVeg === false;
    return true;
  }) || [];

  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingTitle}>Loading today's menu</Text>
          <Text style={styles.loadingText}>Fresh options are on the way…</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ImageBackground
        source={require('../../../assets/images/mixed_curry.jpg')}
        style={[styles.headerBg, { paddingTop: insets.top + 10 }]}
        imageStyle={styles.headerBgImage}
      >
        <LinearGradient colors={['rgba(17,24,39,0.42)', 'rgba(17,24,39,0.88)']} style={styles.headerOverlay}>
          <View style={styles.headerTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>Curry4U • Today's menu</Text>
              <Text style={styles.headerTitle}>What are you craving?</Text>
              <Text style={styles.headerDate}>{menu?.name || 'Fresh homestyle curries, made for your dinner.'}</Text>
            </View>
            <TouchableOpacity style={styles.refreshBtn} onPress={onRefresh}>
              <Ionicons name="refresh" size={18} color={colors.white} />
            </TouchableOpacity>
          </View>

          <View style={styles.filterRow}>
            {[{ label: 'All', val: null }, { label: 'Veg', val: true }, { label: 'Non-Veg', val: false }].map((f) => {
              const active = filterVeg === f.val;
              return (
                <TouchableOpacity key={String(f.val)} onPress={() => setFilterVeg(f.val)}
                  style={[styles.filterBtn, active && styles.filterBtnActive]} activeOpacity={0.9}>
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </LinearGradient>
      </ImageBackground>

      {schedule && (
        <View style={[styles.statusBanner, isBookingOpen ? styles.statusBannerOpen : styles.statusBannerClosed]}>
          <View style={[styles.statusIconWrap, { backgroundColor: isBookingOpen ? (isDark ? 'rgba(34,197,94,0.14)' : colors.successSoft) : colors.error + '14' }]}>
            <Ionicons name={isBookingOpen ? 'time-outline' : 'lock-closed-outline'} size={18} color={isBookingOpen ? colors.success : colors.error} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.statusBannerTitle}>{isBookingOpen ? 'Orders are open' : 'Orders are closed'}</Text>
            <Text style={styles.statusBannerTime}>
              {isBookingOpen
                ? `Accepting orders until ${closeTime || 'closing time'}`
                : `Opens in ${timeUntilOpen || startTime || 'soon'}`}
            </Text>
          </View>
          <View style={[styles.statusPill, { backgroundColor: isBookingOpen ? colors.success + '20' : colors.error + '18' }]}>
            <Text style={[styles.statusPillText, { color: isBookingOpen ? colors.success : colors.error }]}>{isBookingOpen ? 'OPEN' : 'CLOSED'}</Text>
          </View>
        </View>
      )}

      {!menu ? (
        <FlatList
          data={[]}
          keyExtractor={() => 'empty'}
          renderItem={null}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          contentContainerStyle={styles.emptyWrap}
          ListEmptyComponent={
            <View style={styles.centerContent}>
              <View style={styles.emptyIcon}><Ionicons name="restaurant-outline" size={34} color={colors.primary} /></View>
              <Text style={styles.emptyTitle}>No menu available</Text>
              <Text style={styles.emptySub}>{error || 'The menu is not published yet. Pull down to refresh.'}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={() => loadMenu()}>
                <Text style={styles.retryText}>Refresh menu</Text>
              </TouchableOpacity>
            </View>
          }
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i._id}
          contentContainerStyle={{ padding: 20, paddingBottom: (cartCount > 0 && isBookingOpen ? 190 : 90) + insets.bottom }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={() => (
            <View style={styles.sectionHead}>
              <View>
                <Text style={styles.sectionKicker}>Handpicked for you</Text>
                <Text style={styles.sectionTitle}>Popular curries</Text>
              </View>
              <Text style={styles.countPill}>{items.length} items</Text>
            </View>
          )}
          ListFooterComponent={<View style={{ height: 12 }} />}
          renderItem={({ item }) => (
            <MenuItemCard
              item={item}
              quantity={getQty(item._id)}
              onAdd={() => dispatch(addToCart({ menuItem: item._id, name: item.name, price: item.sellingPrice, isVeg: item.isVeg }))}
              onRemove={() => dispatch(removeFromCart(item._id))}
              disabled={!isBookingOpen}
            />
          )}
          ListEmptyComponent={
            <View style={styles.centerContent}>
              <View style={styles.emptyIcon}><Ionicons name="restaurant-outline" size={34} color={colors.primary} /></View>
              <Text style={styles.emptyTitle}>Nothing in this filter</Text>
              <Text style={styles.emptySub}>Try another filter to see all dishes on tonight's menu.</Text>
            </View>
          }
        />
      )}

      {cartCount > 0 && isBookingOpen && (
        <TouchableOpacity style={[styles.cartFabWrap, { bottom: insets.bottom + 16 }]} onPress={() => navigation.navigate('Cart')} activeOpacity={0.92}>
          <LinearGradient colors={[colors.primary, colors.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cartFab}>
            <View style={styles.cartFabLeft}>
              <View style={styles.cartCountBubble}><Text style={styles.cartCountText}>{cartCount}</Text></View>
              <View>
                <Text style={styles.cartFabText}>View cart</Text>
                <Text style={styles.cartFabMini}>Ready when you are</Text>
              </View>
            </View>
            <View style={styles.cartFabRight}>
              <Text style={styles.cartFabSub}>Checkout</Text>
              <Ionicons name="arrow-forward" size={18} color={colors.white} />
            </View>
          </LinearGradient>
        </TouchableOpacity>
      )}
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:       { flex: 1, backgroundColor: colors.background },
  center:          { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.background },
  loadingCard:     { backgroundColor: colors.surface, borderRadius: 28, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: colors.border, ...SHADOWS.md },
  loadingTitle:    { marginTop: 16, fontSize: SIZES.lg, fontWeight: '900', color: colors.text },
  loadingText:     { marginTop: 6, fontSize: SIZES.sm, color: colors.textLight, textAlign: 'center' },
  centerContent:   { alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyWrap:       { flexGrow: 1, justifyContent: 'center' },
  headerBg:        { borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden' },
  headerBgImage:   { borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  headerOverlay:   { paddingHorizontal: 20, paddingBottom: 20 },
  headerTop:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 },
  eyebrow:         { fontSize: 11, fontWeight: '800', color: '#FCA5A5', textTransform: 'uppercase', letterSpacing: 1.1, marginBottom: 6 },
  headerTitle:     { fontSize: 30, fontWeight: '900', color: colors.white, letterSpacing: -0.5 },
  headerDate:      { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.82)', marginTop: 6, lineHeight: 20, maxWidth: '92%' },
  refreshBtn:      { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  filterRow:       { flexDirection: 'row', gap: 10 },
  filterBtn:       { paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.full, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  filterBtnActive: { backgroundColor: colors.white, borderColor: colors.white },
  filterText:      { fontSize: SIZES.sm, fontWeight: '700', color: 'rgba(255,255,255,0.9)' },
  filterTextActive:{ color: colors.primaryDark, fontWeight: '900' },
  statusBanner:    { marginHorizontal: 20, marginTop: 14, padding: 14, borderRadius: 20, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, ...SHADOWS.sm },
  statusBannerOpen: { borderColor: colors.success + '30' },
  statusBannerClosed: { borderColor: colors.error + '25' },
  statusIconWrap:  { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  statusBannerTitle: { fontSize: SIZES.sm, fontWeight: '800', color: colors.text },
  statusBannerTime: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 3, lineHeight: 18 },
  statusPill:      { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full },
  statusPillText:  { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  sectionHead:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14, marginTop: 4 },
  sectionKicker:   { fontSize: 11, fontWeight: '800', color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 },
  sectionTitle:    { fontSize: SIZES.xl, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  countPill:       { fontSize: SIZES.xs, fontWeight: '800', color: colors.textMid, backgroundColor: colors.surface, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full, borderWidth: 1, borderColor: colors.border },
  emptyIcon:       { width: 76, height: 76, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle:      { fontSize: SIZES.xl, fontWeight: '900', color: colors.text, marginBottom: 8 },
  emptySub:        { fontSize: SIZES.base, color: colors.textLight, textAlign: 'center', lineHeight: 22 },
  retryBtn:        { marginTop: 18, paddingHorizontal: 20, paddingVertical: 12, borderRadius: RADIUS.full, backgroundColor: colors.primary },
  retryText:       { color: colors.white, fontWeight: '900' },
  cartFabWrap:     { position: 'absolute', left: 20, right: 20, ...SHADOWS.lg },
  cartFab:         { borderRadius: 24, paddingVertical: 16, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cartFabLeft:     { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cartCountBubble: { minWidth: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  cartCountText:   { color: colors.white, fontWeight: '900', fontSize: SIZES.sm },
  cartFabText:     { color: colors.white, fontWeight: '900', fontSize: SIZES.md },
  cartFabMini:     { color: 'rgba(255,255,255,0.78)', fontSize: 11, marginTop: 2, fontWeight: '600' },
  cartFabRight:    { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.full },
  cartFabSub:      { color: colors.white, fontWeight: '700', fontSize: SIZES.sm },
});
