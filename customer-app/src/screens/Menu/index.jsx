import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity, RefreshControl } from 'react-native';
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
      const nowMs = Date.now(); // present time
      const startMs = new Date(schedule.startTime).getTime(); // open time
      const closeMs = new Date(schedule.closeTime).getTime(); // close time

      // present time tho open/close compare chesi variable set chestunnam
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

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

  return (
    <View style={styles.container}>
      <LinearGradient colors={[colors.primarySoft, colors.background]} style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.eyebrow}>Freshly prepared</Text>
            <Text style={styles.headerTitle}>Tonight's Menu</Text>
            <Text style={styles.headerDate}>{menu?.name || 'Handpicked dinner options for you'}</Text>
          </View>
          <TouchableOpacity style={styles.refreshBtn} onPress={() => loadMenu()}>
            <Ionicons name="refresh" size={18} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.filterRow}>
          {[{ label: 'All', val: null }, { label: 'Veg', val: true }, { label: 'Non-Veg', val: false }].map((f) => {
            const active = filterVeg === f.val;
            return (
              <TouchableOpacity key={String(f.val)} onPress={() => setFilterVeg(f.val)}
                style={[styles.filterBtn, active && styles.filterBtnActive]}>
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </LinearGradient>

      {schedule && (
        <View style={[styles.statusBanner, isBookingOpen ? styles.statusBannerOpen : styles.statusBannerClosed]}>
          <View style={[styles.statusIconWrap, { backgroundColor: isBookingOpen ? colors.success + '18' : colors.error + '12' }]}>
            <Ionicons name={isBookingOpen ? 'time-outline' : 'lock-closed-outline'} size={18} color={isBookingOpen ? colors.success : colors.error} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.statusBannerTitle}>{isBookingOpen ? 'Bookings are open' : 'Bookings are closed'}</Text>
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
          ListEmptyComponent={<Text style={styles.emptySub}>No items match your filter.</Text>}
        />
      )}

      {cartCount > 0 && isBookingOpen && (
        <TouchableOpacity style={[styles.cartFabWrap, { bottom: insets.bottom + 16 }]} onPress={() => navigation.navigate('Cart')} activeOpacity={0.92}>
          <LinearGradient colors={[colors.primary, colors.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cartFab}>
            <View style={styles.cartFabLeft}>
              <View style={styles.cartCountBubble}><Text style={styles.cartCountText}>{cartCount}</Text></View>
              <Text style={styles.cartFabText}>View cart</Text>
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
  centerContent:   { alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyWrap:       { flexGrow: 1, justifyContent: 'center' },
  header:          { paddingHorizontal: 20, paddingBottom: 18 },
  headerTop:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 },
  eyebrow:         { fontSize: SIZES.xs, fontWeight: '700', color: colors.primary, textTransform: 'uppercase', letterSpacing: 1.1, marginBottom: 6 },
  headerTitle:     { fontSize: 30, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  headerDate:      { fontSize: SIZES.sm, color: colors.textMid, marginTop: 4 },
  refreshBtn:      { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...SHADOWS.sm },
  filterRow:       { flexDirection: 'row', gap: 10 },
  filterBtn:       { paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.full, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  filterBtnActive: { borderColor: colors.primary + '55', backgroundColor: colors.primarySoft },
  filterText:      { fontSize: SIZES.sm, fontWeight: '600', color: colors.textMid },
  filterTextActive:{ color: colors.primaryDark, fontWeight: '700' },
  statusBanner:    { marginHorizontal: 20, marginTop: 6, marginBottom: 4, padding: 14, borderRadius: RADIUS.lg, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface },
  statusBannerOpen: { borderColor: colors.success + '40' },
  statusBannerClosed: { borderColor: colors.error + '35' },
  statusIconWrap:  { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  statusBannerTitle: { fontSize: SIZES.sm, fontWeight: '700', color: colors.text },
  statusBannerTime: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2 },
  statusPill:      { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full },
  statusPillText:  { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  emptyIcon:       { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle:      { fontSize: SIZES.xl, fontWeight: '800', color: colors.text, marginBottom: 8 },
  emptySub:        { fontSize: SIZES.base, color: colors.textLight, textAlign: 'center', lineHeight: 22 },
  retryBtn:        { marginTop: 18, paddingHorizontal: 20, paddingVertical: 12, borderRadius: RADIUS.full, backgroundColor: colors.secondary },
  retryText:       { color: colors.white, fontWeight: '700' },
  cartFabWrap:     { position: 'absolute', left: 20, right: 20, ...SHADOWS.lg },
  cartFab:         { borderRadius: 22, paddingVertical: 16, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cartFabLeft:     { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cartCountBubble: { minWidth: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  cartCountText:   { color: colors.white, fontWeight: '800', fontSize: SIZES.sm },
  cartFabText:     { color: colors.white, fontWeight: '800', fontSize: SIZES.md },
  cartFabRight:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cartFabSub:      { color: 'rgba(255,255,255,0.9)', fontWeight: '600', fontSize: SIZES.sm },
});


