import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity, RefreshControl, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import { addToCart, removeFromCart, selectCartCount } from '../../store/slices/cartSlice';
import { menuAPI, scheduleAPI } from '../../services/api';
import MenuItemCard from '../../components/menu/MenuItemCard';
import { SIZES, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { Ionicons } from '@expo/vector-icons';

// Light-gray canvas + elevated white store card, filter chips and dish tiles.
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
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>CURRY4U • KITCHEN</Text>
          <Text style={styles.headerTitle}>Today's Menu</Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={onRefresh} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="refresh" size={19} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.storeCardWrap}>
        <View style={styles.storeCard}>
          <View style={styles.storeMain}>
            <View style={styles.storeThumb}>
              <Image source={require('../../../assets/images/mixed_curry.jpg')} style={styles.storeThumbImg} resizeMode="cover" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.storeTitleRow}>
                <Text style={styles.storeName} numberOfLines={1}>Curry4U Kitchen</Text>
                <View style={[styles.statusChip, { backgroundColor: isBookingOpen ? colors.successSoft : colors.errorSoft }]}>
                  <View style={[styles.statusDot, { backgroundColor: isBookingOpen ? colors.success : colors.error }]} />
                  <Text style={[styles.statusChipText, { color: isBookingOpen ? colors.success : colors.error }]}>
                    {isBookingOpen ? 'OPEN' : 'CLOSED'}
                  </Text>
                </View>
              </View>
              <Text style={styles.storeMeta} numberOfLines={1}>
                {startTime && closeTime ? `${startTime} – ${closeTime}` : 'Dinner service'} • Homestyle curries
              </Text>
              <Text style={styles.storeSub} numberOfLines={1}>
                {menu?.name || 'Fresh homestyle curries, made for your dinner.'}
              </Text>
            </View>
          </View>
          {schedule && (
            <View style={styles.scheduleRow}>
              <Ionicons name={isBookingOpen ? 'time-outline' : 'lock-closed-outline'} size={14} color={isBookingOpen ? colors.success : colors.error} />
              <Text style={styles.scheduleText} numberOfLines={1}>
                {isBookingOpen
                  ? `Accepting orders until ${closeTime || 'closing time'}`
                  : `Orders closed • Opens in ${timeUntilOpen || startTime || 'soon'}`}
              </Text>
            </View>
          )}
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
              <Ionicons name={f.icon} size={14} color={active ? colors.white : colors.textMid} />
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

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
          contentContainerStyle={{ paddingTop: 8, paddingBottom: (cartCount > 0 && isBookingOpen ? 130 : 30) + insets.bottom }}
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

// Slightly deeper light-gray canvas on Menu so white dish tiles pop clearly.
const MENU_CANVAS = '#EAEFF7';
const CARD_EDGE = '#CFC6E6';

const makeStyles = (colors) => StyleSheet.create({
  container:       { flex: 1, backgroundColor: MENU_CANVAS },
  center:          { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: MENU_CANVAS },
  loadingTitle:    { marginTop: 16, fontSize: SIZES.lg, fontWeight: '900', color: colors.text },
  loadingText:     { marginTop: 6, fontSize: SIZES.sm, color: colors.textLight, textAlign: 'center' },
  centerContent:   { alignItems: 'center', justifyContent: 'center', padding: 36, marginTop: 40 },
  emptyWrap:       { flexGrow: 1, justifyContent: 'center' },
  topBar:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 20, paddingBottom: 12, backgroundColor: MENU_CANVAS },
  eyebrow:         { fontSize: 10, fontWeight: '900', color: colors.primary, letterSpacing: 1, marginBottom: 4 },
  headerTitle:     { fontSize: 28, fontWeight: '900', color: colors.text, letterSpacing: -0.6 },
  refreshBtn:      { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', ...SHADOWS.sm },
  storeCardWrap:   { marginHorizontal: 16, borderRadius: 16, ...SHADOWS.md },
  storeCard:       { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1.5, borderColor: CARD_EDGE, overflow: 'hidden' },
  storeMain:       { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  storeThumb:      { width: 52, height: 52, borderRadius: 11, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  storeThumbImg:   { width: '100%', height: '100%' },
  storeTitleRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
  storeName:       { flexShrink: 1, fontSize: SIZES.base, fontWeight: '900', color: colors.text },
  storeMeta:       { fontSize: 10, color: colors.textMid, fontWeight: '700', marginBottom: 2 },
  storeSub:        { fontSize: 10, color: colors.textLight, fontWeight: '600' },
  statusChip:      { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 7 },
  statusDot:       { width: 5, height: 5, borderRadius: 3 },
  statusChipText:  { fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  scheduleRow:     { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: colors.surfaceAlt, borderTopWidth: 1, borderTopColor: colors.border },
  scheduleText:    { flex: 1, fontSize: SIZES.xs, fontWeight: '700', color: colors.textMid },
  filterBar:       { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 14 },
  filterBtn:       { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1.5, borderColor: CARD_EDGE, backgroundColor: colors.surface, ...SHADOWS.sm },
  filterBtnActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  filterText:      { fontSize: SIZES.sm, fontWeight: '800', color: colors.textMid },
  filterTextActive:{ color: colors.white, fontWeight: '900' },
  sectionHead:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10 },
  sectionTitle:    { fontSize: SIZES.md, fontWeight: '900', color: colors.text, letterSpacing: -0.2 },
  countPill:       { fontSize: 11, fontWeight: '800', color: colors.primary, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary + '30', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8 },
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
