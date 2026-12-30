import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Image, ImageBackground, Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { logoutPartner } from '../../store/slices/authSlice';
import { toggleTheme } from '../../store/slices/themeSlice';
import { groupAPI, partnerAPI, notificationAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import ConfirmModal from '../../components/common/ConfirmModal';

const logo = require('../../../assets/images/curry4u_scooter_transparent.png');
const deliveryBg = require('../../../assets/images/delivery-bg.jpg');
const mealPic = require('../../../assets/images/curry3.jpg');

const timeGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

export default function DashboardScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors);
  const { partner } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const [wallet, setWallet] = useState(null);
  const [activeGroup, setActiveGroup] = useState(null);
  const [availableGroups, setAvailableGroups] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsAnim = useRef(new Animated.Value(0)).current;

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

  const load = async () => {
    try {
      const [wr, ag, gr] = await Promise.all([
        partnerAPI.getWallet(),
        groupAPI.getActiveGroup(),
        groupAPI.listAvailable(),
      ]);
      setWallet(wr.data.data.wallet);
      setActiveGroup(ag.data.data);
      setAvailableGroups(gr.data.data || []);
    } catch {}
  };

  const loadUnread = useCallback(async () => {
    try { const r = await notificationAPI.unreadCount(); setUnreadCount(Number(r.data?.data?.count || 0)); } catch {}
  }, []);

  useFocusEffect(useCallback(() => {
    load();
    loadUnread();
    const t = setInterval(loadUnread, 20000);
    return () => clearInterval(t);
  }, [load, loadUnread]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const doLogout = async () => {
    setLogoutVisible(false);
    await dispatch(logoutPartner());
    const rootNav = navigation.getParent?.() || navigation;
    rootNav.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  const totalDeliveries = wallet?.totalDeliveries ?? 0;
  const earnedToday    = wallet?.earnedToday ?? 0;
  const balance        = wallet?.balance ?? 0;
  const thisWeek       = wallet?.earnedThisWeek ?? 0;
  const firstName      = partner?.name?.split(' ')[0] || 'Partner';
  const unitName       = partner?.businessUnit?.name || 'Curry4U Kitchen';
  const verified       = partner?.verificationStatus === 'verified';

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: 40 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header — logo with white background + customer app toggle */}
        <View style={styles.greetRow}>
          <View style={styles.brandRow}>
            <View style={styles.logoWrap}>
              <Image source={logo} style={styles.logo} resizeMode="contain" />
            </View>
            <View style={styles.brandTextWrap}>
              <Text style={styles.appTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Curry4U Delivery</Text>
              <Text style={styles.greetSmall} numberOfLines={1}>{timeGreeting()}, {firstName}</Text>
            </View>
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
                    <Text style={styles.notifBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { toggleActions(); navigation.navigate('Support'); }} style={styles.iconBtn}>
                <Ionicons name="help-circle-outline" size={20} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { toggleActions(); setLogoutVisible(true); }} style={styles.iconBtn}>
                <Ionicons name="log-out-outline" size={20} color={colors.text} />
              </TouchableOpacity>
            </Animated.View>
            <TouchableOpacity onPress={toggleActions} style={[styles.iconBtn, styles.menuBtn, actionsOpen && styles.menuBtnActive]}>
              <Ionicons name={actionsOpen ? 'close' : 'grid-outline'} size={20} color={actionsOpen ? colors.white : colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Delivery hero banner */}
        <ImageBackground source={deliveryBg} style={styles.heroBanner} imageStyle={styles.heroBgImage}>
          <LinearGradient colors={['rgba(31,41,55,0.55)', 'rgba(153,27,27,0.92)']} style={styles.heroOverlay}>
            <View style={styles.heroTop}>
              <View style={styles.heroLogoBox}>
                <Image source={logo} style={styles.heroLogo} resizeMode="contain" />
              </View>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>DELIVERY PARTNER</Text>
              </View>
            </View>
            <Text style={styles.heroTitle} numberOfLines={2}>
              {activeGroup ? `On the road, ${firstName}!` : `Ready to ride, ${firstName}?`}
            </Text>
            <Text style={styles.heroSub} numberOfLines={2}>
              {unitName} · Earn ₹7 for every completed delivery
            </Text>
            <TouchableOpacity
              style={styles.heroCta}
              onPress={() => activeGroup
                ? navigation.navigate('GroupDetails', { groupId: activeGroup._id })
                : navigation.navigate('Groups')}
            >
              <Ionicons name={activeGroup ? 'navigate' : 'bicycle-outline'} size={16} color={colors.white} />
              <Text style={styles.heroCtaText}>{activeGroup ? 'Continue Delivery' : 'Claim a Group'}</Text>
            </TouchableOpacity>
          </LinearGradient>
        </ImageBackground>

        {/* Partner duty card */}
        <View style={styles.dutyCard}>
          <View style={styles.dutyIconWrap}>
            <Ionicons name="bicycle" size={22} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.dutyName}>{partner?.name || 'Delivery Partner'}</Text>
            <Text style={styles.dutySub} numberOfLines={1}>{unitName}</Text>
          </View>
          <View style={[styles.dutyStatus, { backgroundColor: verified ? colors.successSoft : colors.primarySoft }]}>
            <View style={[styles.dutyDot, { backgroundColor: verified ? colors.success : colors.primary }]} />
            <Text style={[styles.dutyStatusText, { color: verified ? colors.success : colors.primary }]}>
              {verified ? 'Verified' : 'On duty'}
            </Text>
          </View>
        </View>

        {/* Wallet card — same data, clean white look */}
        <View style={styles.walletCard}>
          <View style={styles.walletTop}>
            <View style={{ flex: 1 }}>
              <View style={styles.walletLabelRow}>
                <View style={styles.walletIconChip}>
                  <Ionicons name="wallet-outline" size={15} color={colors.primary} />
                </View>
                <Text style={styles.walletLabel}>Wallet Balance</Text>
              </View>
              <Text style={styles.walletAmount}>₹{balance}</Text>
              <Text style={styles.walletNote}>Credited by 7 AM every morning</Text>
            </View>
            <TouchableOpacity
              style={styles.walletIconBtn}
              onPress={() => navigation.navigate('Wallet')}
            >
              <Text style={styles.walletIconLbl}>View</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.white} />
            </TouchableOpacity>
          </View>

          <View style={styles.walletDivider} />

          <View style={styles.walletStats}>
            <View style={styles.walletStat}>
              <Text style={styles.walletStatVal}>₹{earnedToday}</Text>
              <Text style={styles.walletStatLbl}>Today</Text>
            </View>
            <View style={styles.walletStatDivider} />
            <View style={styles.walletStat}>
              <Text style={styles.walletStatVal}>₹{thisWeek}</Text>
              <Text style={styles.walletStatLbl}>This Week</Text>
            </View>
            <View style={styles.walletStatDivider} />
            <View style={styles.walletStat}>
              <Text style={styles.walletStatVal}>{totalDeliveries}</Text>
              <Text style={styles.walletStatLbl}>Deliveries</Text>
            </View>
          </View>
        </View>

        {/* ── Stats grid ── */}
        <View style={styles.statsGrid}>
          <View style={[styles.statBox, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="bicycle" size={22} color={colors.primary} />
            <Text style={[styles.statVal, { color: colors.primary }]}>{totalDeliveries}</Text>
            <Text style={styles.statLbl}>Total{'\n'}Deliveries</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: `${colors.success}18` }]}>
            <Ionicons name="trending-up" size={22} color={colors.success} />
            <Text style={[styles.statVal, { color: colors.success }]}>₹{earnedToday}</Text>
            <Text style={styles.statLbl}>Earned{'\n'}Today</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: `${colors.warning}18` }]}>
            <Ionicons name="layers" size={22} color={colors.warning} />
            <Text style={[styles.statVal, { color: colors.warning }]}>{availableGroups.length}</Text>
            <Text style={styles.statLbl}>Available{'\n'}Groups</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: `${colors.secondary}18` }]}>
            <Ionicons name="star" size={22} color={colors.secondary} />
            <Text style={[styles.statVal, { color: colors.secondary }]}>₹7</Text>
            <Text style={styles.statLbl}>Per{'\n'}Delivery</Text>
          </View>
        </View>

        {/* ── Active delivery / claim group ── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Current Delivery</Text>
          {activeGroup && (
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.livePillText}>ACTIVE</Text>
            </View>
          )}
        </View>

        {activeGroup ? (
          <TouchableOpacity
            style={styles.activeCard}
            onPress={() => navigation.navigate('GroupDetails', { groupId: activeGroup._id })}
            activeOpacity={0.88}
          >
            <LinearGradient colors={[colors.primary, colors.primaryDark]} style={styles.activeIconWrap}>
              <Ionicons name="navigate" size={24} color={colors.white} />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={styles.activeName}>Group #{activeGroup._id.slice(-6).toUpperCase()}</Text>
              <Text style={styles.activeSub}>{activeGroup.orderCount} orders · {String(activeGroup.status || '').replace(/_/g, ' ')}</Text>
              <Text style={styles.activeTip}>Tap to view route and deliveries</Text>
            </View>
            <View style={styles.continueBtn}>
              <Text style={styles.continueBtnText}>Continue</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.white} />
            </View>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.claimCard}
            onPress={() => navigation.navigate('Groups')}
            activeOpacity={0.88}
          >
            <View style={styles.claimIconWrap}>
              <Ionicons name="bicycle-outline" size={28} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.claimTitle}>No active delivery</Text>
              <Text style={styles.claimSub}>
                {availableGroups.length > 0
                  ? `${availableGroups.length} group${availableGroups.length > 1 ? 's' : ''} available — tap to claim`
                  : 'Check Groups tab for available orders'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.primary} />
          </TouchableOpacity>
        )}

        {/* ── Available groups ── */}
        <View style={[styles.sectionHeader, { marginTop: 24 }]}>
          <Text style={styles.sectionTitle}>Available Groups</Text>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{availableGroups.length}</Text>
          </View>
        </View>

        {availableGroups.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="cube-outline" size={32} color={colors.textLight} />
            <Text style={styles.emptyTitle}>No groups available</Text>
            <Text style={styles.emptySub}>New delivery groups will appear here. Pull down to refresh.</Text>
          </View>
        ) : (
          availableGroups.map((g) => (
            <TouchableOpacity
              key={g._id}
              style={styles.groupCard}
              onPress={() => navigation.navigate('Groups')}
              activeOpacity={0.88}
            >
              <View style={styles.groupIconWrap}>
                <Ionicons name="location" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.groupName}>{g.name || `Group #${g._id.slice(-6).toUpperCase()}`}</Text>
                <Text style={styles.groupSub}>
                  {g.orders?.length || g.orderCount || 0} orders · {g.businessUnit?.name || 'Ready for pickup'}
                </Text>
              </View>
              <View style={styles.claimBadge}>
                <Text style={styles.claimBadgeText}>Claim</Text>
              </View>
            </TouchableOpacity>
          ))
        )}

        {/* ── Delivery guide with images ── */}
        <View style={[styles.sectionHeader, { marginTop: 24 }]}>
          <Text style={styles.sectionTitle}>Your Delivery Flow</Text>
        </View>
        <View style={styles.guideRow}>
          <View style={styles.guideCard}>
            <Image source={mealPic} style={styles.guideImage} resizeMode="cover" />
            <Text style={styles.guideStep}>1. Pick up</Text>
            <Text style={styles.guideText}>Hot meals from the kitchen</Text>
          </View>
          <View style={styles.guideCard}>
            <View style={styles.guideImageBox}>
              <Image source={logo} style={styles.guideLogo} resizeMode="contain" />
            </View>
            <Text style={styles.guideStep}>2. Call & ride</Text>
            <Text style={styles.guideText}>Direct phone call to customer</Text>
          </View>
          <View style={styles.guideCard}>
            <Image source={deliveryBg} style={styles.guideImage} resizeMode="cover" />
            <Text style={styles.guideStep}>3. Deliver</Text>
            <Text style={styles.guideText}>Hand over, customer taps Taken</Text>
          </View>
        </View>

        {/* ── Earning info banner ── */}
        <View style={styles.infoBanner}>
          <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
          <Text style={styles.infoText}>
            You earn <Text style={styles.infoHighlight}>₹7 per delivery</Text>. Wallet is credited every morning by 7 AM for the previous day's completed deliveries.
          </Text>
        </View>

      </ScrollView>

      <ConfirmModal
        visible={logoutVisible}
        onClose={() => setLogoutVisible(false)}
        onConfirm={doLogout}
        title="Logout?"
        message="You'll need to sign in again before taking new deliveries."
        confirmTitle="Logout"
        cancelTitle="Stay"
        icon="log-out-outline"
        tone="danger"
      />
    </>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container:       { flex: 1, backgroundColor: colors.background },
  content:         { paddingHorizontal: 20 },

  // Header — matches customer app icon buttons
  greetRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 16 },
  brandRow:        { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  brandTextWrap:   { flex: 1, minWidth: 0 },
  logoWrap:        { width: 48, height: 48, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 5, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  logo:            { width: '100%', height: '100%' },
  appTitle:        { fontSize: 20, fontWeight: '900', color: colors.text, letterSpacing: -0.2 },
  greetSmall:      { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '600', marginTop: 3 },
  greeting:        { fontSize: SIZES.xl, fontWeight: '900', color: colors.text },
  headerActions:   { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  actionsReveal:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuBtn:         { backgroundColor: colors.primarySoft, borderColor: `${colors.primary}33` },
  menuBtnActive:   { backgroundColor: colors.primary, borderColor: colors.primary },
  iconBtn:         { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  notifBadge:      { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: colors.surface },
  notifBadgeText:  { color: '#FFFFFF', fontSize: 9, fontWeight: '900', lineHeight: 11 },

  // Delivery hero
  heroBanner:      { width: '100%', height: 210, borderRadius: RADIUS.xl, overflow: 'hidden', marginBottom: 14, ...SHADOWS.md },
  heroBgImage:     { borderRadius: RADIUS.xl, resizeMode: 'cover' },
  heroOverlay:     { flex: 1, borderRadius: RADIUS.xl, padding: 18, justifyContent: 'flex-end' },
  heroTop:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', position: 'absolute', top: 16, left: 18, right: 18 },
  heroLogoBox:     { width: 44, height: 44, borderRadius: 12, backgroundColor: '#FFFFFF', padding: 4 },
  heroLogo:        { width: '100%', height: '100%' },
  heroBadge:       { backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.full },
  heroBadgeText:   { color: '#FFFFFF', fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  heroTitle:       { fontSize: 24, fontWeight: '900', color: '#FFFFFF', marginBottom: 4, letterSpacing: -0.4 },
  heroSub:         { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.85)', marginBottom: 12 },
  heroCta:         { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 9, borderRadius: RADIUS.full },
  heroCtaText:     { color: colors.white, fontSize: SIZES.xs, fontWeight: '800' },

  // Partner duty card
  dutyCard:        { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm, marginBottom: 18 },
  dutyIconWrap:    { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  dutyName:        { fontSize: SIZES.base, fontWeight: '800', color: colors.text },
  dutySub:         { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2 },
  dutyStatus:      { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full },
  dutyDot:         { width: 6, height: 6, borderRadius: 3 },
  dutyStatusText:  { fontSize: 10, fontWeight: '800' },

  // Wallet card
  walletCard:      { backgroundColor: colors.surface, borderRadius: 22, padding: 18, marginBottom: 20, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 4, borderLeftColor: colors.primary, ...SHADOWS.sm },
  walletTop:       { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  walletLabelRow:  { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 },
  walletIconChip:  { width: 24, height: 24, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  walletLabel:     { fontSize: SIZES.sm, color: colors.textMid, fontWeight: '700' },
  walletAmount:    { fontSize: 40, fontWeight: '900', color: colors.primary, letterSpacing: -1 },
  walletNote:      { fontSize: 11, color: colors.textLight, marginTop: 4, fontWeight: '500' },
  walletIconBtn:   { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: colors.primary, borderRadius: RADIUS.full, paddingHorizontal: 12, paddingVertical: 9, marginTop: 4 },
  walletIconLbl:   { fontSize: SIZES.xs, color: colors.white, fontWeight: '800' },
  walletDivider:   { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  walletStats:     { flexDirection: 'row', alignItems: 'center' },
  walletStat:      { flex: 1, alignItems: 'center' },
  walletStatVal:   { fontSize: SIZES.lg, fontWeight: '900', color: colors.text },
  walletStatLbl:   { fontSize: 10, color: colors.textMid, marginTop: 3, fontWeight: '600' },
  walletStatDivider: { width: 1, height: 26, backgroundColor: colors.border },

  // Stats grid
  statsGrid:       { flexDirection: 'row', gap: 10, marginBottom: 24 },
  statBox:         { flex: 1, borderRadius: 16, padding: 14, alignItems: 'center', gap: 6 },
  statVal:         { fontSize: SIZES.lg, fontWeight: '900' },
  statLbl:         { fontSize: 10, color: colors.textMid, fontWeight: '600', textAlign: 'center', lineHeight: 14 },

  // Section header
  sectionHeader:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle:    { fontSize: SIZES.md, fontWeight: '900', color: colors.text },
  livePill:        { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: `${colors.primary}18`, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.full },
  liveDot:         { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  livePillText:    { color: colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },

  // Active delivery card
  activeCard:      { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: 20, padding: 16, borderWidth: 1.5, borderColor: colors.primary, ...SHADOWS.md, marginBottom: 4 },
  activeIconWrap:  { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  activeName:      { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginBottom: 2 },
  activeSub:       { fontSize: SIZES.xs, color: colors.textMid, marginBottom: 2 },
  activeTip:       { fontSize: 10, color: colors.primary, fontWeight: '600' },
  continueBtn:     { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 8, borderRadius: RADIUS.md },
  continueBtnText: { color: colors.white, fontWeight: '800', fontSize: SIZES.xs },

  // Claim card
  claimCard:       { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: 20, padding: 16, borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.md },
  claimIconWrap:   { width: 50, height: 50, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  claimTitle:      { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginBottom: 3 },
  claimSub:        { fontSize: SIZES.xs, color: colors.textMid, lineHeight: 18 },

  // Available groups
  countPill:       { minWidth: 28, paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  countPillText:   { color: colors.primary, fontWeight: '900', fontSize: SIZES.xs },
  groupCard:       { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 18, padding: 16, borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.md, marginBottom: 12 },
  groupIconWrap:   { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  groupName:       { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginBottom: 3 },
  groupSub:        { fontSize: SIZES.xs, color: colors.textMid },
  claimBadge:      { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.full },
  claimBadgeText:  { color: colors.white, fontWeight: '800', fontSize: SIZES.xs },
  emptyCard:       { backgroundColor: colors.surface, borderRadius: 18, padding: 28, alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.md, marginBottom: 16 },
  emptyTitle:      { fontSize: SIZES.base, fontWeight: '800', color: colors.text },
  emptySub:        { fontSize: SIZES.sm, color: colors.textLight, textAlign: 'center', lineHeight: 20 },

  // Delivery flow with images
  guideRow:        { flexDirection: 'row', gap: 8, marginBottom: 20 },
  guideCard:       { flex: 1, backgroundColor: colors.surface, borderRadius: 16, padding: 8, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm, alignItems: 'center' },
  guideImage:      { width: '100%', height: 66, borderRadius: 10, marginBottom: 8 },
  guideImageBox:   { width: '100%', height: 66, borderRadius: 10, marginBottom: 8, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 6 },
  guideLogo:       { width: '100%', height: '100%' },
  guideStep:       { fontSize: 11, fontWeight: '900', color: colors.text, textAlign: 'center', marginBottom: 3 },
  guideText:       { fontSize: 9, color: colors.textMid, textAlign: 'center', lineHeight: 13 },

  // Info banner
  infoBanner:      { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: colors.primarySoft, borderRadius: 16, padding: 14 },
  infoText:        { flex: 1, fontSize: SIZES.xs, color: colors.textMid, lineHeight: 18 },
  infoHighlight:   { color: colors.primary, fontWeight: '800' },
});
