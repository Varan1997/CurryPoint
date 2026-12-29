import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity, RefreshControl, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import { addToCart, removeFromCart, selectCartCount } from '../../store/slices/cartSlice';
import { menuAPI, scheduleAPI } from '../../services/api';
import MenuItemCard from '../../components/menu/MenuItemCard';
import { SIZES } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { Ionicons } from '@expo/vector-icons';

// Swiggy-style clean menu: flat white store header, segmented filters, hairline list rows.
export default function MenuScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors);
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
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingTitle}>Loading today's menu</Text>
        <Text style={styles.loadingText}>Fresh options are on the way…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>CURRY4U • KITCHEN</Text>
            <Text style={styles.headerTitle}>Today's Menu</Text>
            <Text style={styles.headerDate} numberOfLines={1}>{menu?.name || 'Fresh homestyle curries, made for your dinner.'}</Text>
          </View>
          <TouchableOpacity style={styles.refreshBtn} onPress={onRefresh} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="refresh" size={19} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.storeStrip}>
          <View style={styles.storeThumb}>
            <Image source={require('../../../assets/images/mixed_curry.jpg')} style={styles.storeThumbImg} resizeMode="cover" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.storeName} numberOfLines={1}>Curry4U Kitchen</Text>
            <Text style={styles.storeMeta}>
              {startTime && closeTime ? `${startTime} – ${closeTime}` : 'Dinner service'} • Homestyle curries
            </Text>
          </View>
          <View style={[styles.statusChip, { backgroundColor: isBookingOpen ? colors.successSoft : colors.errorSoft }]}>
            <View style={[styles.statusDot, { backgroundColor: isBookingOpen ? colors.success : colors.error }]} />
            <Text style={[styles.statusChipText, { color: isBookingOpen ? colors.success : colors.error }]}>
              {isBookingOpen ? 'OPEN' : 'CLOSED'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.filterBar}>
        {[
          { label: 'All', val: null, icon: 'grid-outline' },
          { label: 'Veg', val: true, icon: 'leaf-outline' },
          { label: 'Non-Veg', val: false, icon: 'flame-outline' },
        ].map((f) => {
          const active = filterVeg === f.val;
          return (
            <TouchableOpacity key={String(f.val)} onPress={() => setFilterVeg(f.val)}
              style={[styles.filterBtn, active && styles.filterBtnActive]} activeOpacity={0.9}>
              <Ionicons name={f.icon} size={14} color={active ? colors.primary : colors.textMid} />
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {schedule && (
        <View style={styles.scheduleStrip}>
          <Ionicons name={isBookingOpen ? 'time-outline' : 'lock-closed-outline'} size={15} color={isBookingOpen ? colors.success : colors.error} />
          <Text style={styles.scheduleText}>
            {isBookingOpen
              ? `Accepting orders until ${closeTime || 'closing time'}`
              : `Orders closed • Opens in ${timeUntilOpen || startTime || 'soon'}`}
          </Text>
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
          contentContainerStyle={{ paddingBottom: (cartCount > 0 && isBookingOpen ? 130 : 30) + insets.bottom }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={() => (
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Recommended for you</Text>
              <Text style={styles.countPill}>{items.length} items</Text>
            </View>
          )}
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
        <TouchableOpacity style={[styles.cartBar, { bottom: insets.bottom + 12 }]} onPress={() => navigation.navigate('Cart')} activeOpacity={0.94}>
          <View style={styles.cartBarLeft}>
            <View style={styles.cartCountBubble}><Text style={styles.cartCountText}>{cartCount}</Text></View>
            <View>
              <Text style={styles.cartBarText}>{cartCount} item{cartCount > 1 ? 's' : ''} in cart</Text>
              <Text style={styles.cartBarMini}>View cart & checkout</Text>
            </View>
          </View>
          <View style={styles.cartBarRight}>
            <Text style={styles.cartFabSub}>View cart</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.white} />
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container:       { flex: 1, backgroundColor: colors.surface },
  center:          { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.surface },
  loadingTitle:    { marginTop: 16, fontSize: SIZES.lg, fontWeight: '900', color: colors.text },
  loadingText:     { marginTop: 6, fontSize: SIZES.sm, color: colors.textLight, textAlign: 'center' },
  centerContent:   { alignItems: 'center', justifyContent: 'center', padding: 36, marginTop: 40 },
  emptyWrap:       { flexGrow: 1, justifyContent: 'center' },
  header:          { backgroundColor: colors.surface, paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerTop:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  eyebrow:         { fontSize: 10, fontWeight: '900', color: colors.primary, letterSpacing: 1, marginBottom: 5 },
  headerTitle:     { fontSize: 28, fontWeight: '900', color: colors.text, letterSpacing: -0.6 },
  headerDate:      { fontSize: SIZES.sm, color: colors.textMid, marginTop: 4 },
  refreshBtn:      { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  storeStrip:      { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surfaceAlt, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: colors.border },
  storeThumb:      { width: 44, height: 44, borderRadius: 9, overflow: 'hidden' },
  storeThumbImg:   { width: '100%', height: '100%' },
  storeName:       { fontSize: SIZES.base, fontWeight: '900', color: colors.text, marginBottom: 3 },
  storeMeta:       { fontSize: 10, color: colors.textMid, fontWeight: '600' },
  statusChip:      { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7 },
  statusDot:       { width: 6, height: 6, borderRadius: 3 },
  statusChipText:  { fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  filterBar:       { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  filterBtn:       { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 9, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  filterBtnActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  filterText:      { fontSize: SIZES.sm, fontWeight: '700', color: colors.textMid },
  filterTextActive:{ color: colors.primary, fontWeight: '900' },
  scheduleStrip:   { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 10, backgroundColor: colors.surfaceAlt, borderBottomWidth: 1, borderBottomColor: colors.border },
  scheduleText:    { flex: 1, fontSize: SIZES.xs, fontWeight: '700', color: colors.textMid },
  sectionHead:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6 },
  sectionTitle:    { fontSize: SIZES.md, fontWeight: '900', color: colors.text, letterSpacing: -0.2 },
  countPill:       { fontSize: 11, fontWeight: '800', color: colors.textMid, backgroundColor: colors.surfaceAlt, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7 },
  emptyIcon:       { width: 72, height: 72, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle:      { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, marginBottom: 8 },
  emptySub:        { fontSize: SIZES.sm, color: colors.textLight, textAlign: 'center', lineHeight: 20 },
  retryBtn:        { marginTop: 18, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10, backgroundColor: colors.primary },
  retryText:       { color: colors.white, fontWeight: '900' },
  cartBar:         { position: 'absolute', left: 16, right: 16, backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', elevation: 6, shadowColor: colors.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 12 },
  cartBarLeft:     { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cartCountBubble: { minWidth: 28, height: 28, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  cartCountText:   { color: colors.white, fontWeight: '900', fontSize: SIZES.sm },
  cartBarText:     { color: colors.white, fontWeight: '900', fontSize: SIZES.base },
  cartBarMini:     { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2, fontWeight: '600' },
  cartBarRight:    { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 8 },
  cartFabSub:      { color: colors.white, fontWeight: '900', fontSize: SIZES.sm },
});
