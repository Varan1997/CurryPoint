import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Image, Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { logoutPartner } from '../../store/slices/authSlice';
import { toggleTheme } from '../../store/slices/themeSlice';
import { groupAPI, partnerAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import ConfirmModal from '../../components/common/ConfirmModal';

const logo = require('../../../assets/images/curry4u_scooter_transparent.png');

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

  useEffect(() => { load(); }, []);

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

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: 40 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header — icon buttons placed like the customer app */}
        <View style={styles.greetRow}>
          <View style={styles.brandRow}>
            <View style={styles.logoWrap}>
              <Image source={logo} style={styles.logo} resizeMode="contain" />
            </View>
            <View style={styles.brandTextWrap}>
              <Text style={styles.appTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Curry4U Delivery</Text>
              <Text style={styles.greetSmall} numberOfLines={1}>{timeGreeting()}, {partner?.name?.split(' ')[0] || 'Partner'}</Text>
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

        {/* Wallet hero card ── */}
        <LinearGradient
          colors={[colors.heroFrom, colors.heroTo]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={styles.walletCard}
        >
          <View style={styles.walletTop}>
            <View>
              <Text style={styles.walletLabel}>Wallet Balance</Text>
              <Text style={styles.walletAmount}>₹{balance}</Text>
              <Text style={styles.walletNote}>Credited by 7 AM every morning</Text>
            </View>
            <TouchableOpacity
              style={styles.walletIconBtn}
              onPress={() => navigation.navigate('Wallet')}
            >
              <Ionicons name="wallet" size={26} color={colors.white} />
              <Text style={styles.walletIconLbl}>View</Text>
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
        </LinearGradient>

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
  greetRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 22 },
  brandRow:        { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  brandTextWrap:   { flex: 1, minWidth: 0 },
  logoWrap:        { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: 5, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  logo:            { width: '100%', height: '100%' },
  appTitle:        { fontSize: 20, fontWeight: '900', color: colors.text, letterSpacing: -0.2 },
  greetSmall:      { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '600', marginTop: 3 },
  greeting:        { fontSize: SIZES.xl, fontWeight: '900', color: colors.text },
  headerActions:   { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  actionsReveal:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuBtn:         { backgroundColor: colors.primarySoft, borderColor: `${colors.primary}33` },
  menuBtnActive:   { backgroundColor: colors.primary, borderColor: colors.primary },
  iconBtn:         { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },

  // Wallet card
  walletCard:      { borderRadius: 24, padding: 20, marginBottom: 20, ...SHADOWS.lg },
  walletTop:       { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  walletLabel:     { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.7)', fontWeight: '600', marginBottom: 4 },
  walletAmount:    { fontSize: 42, fontWeight: '900', color: colors.white, letterSpacing: -1 },
  walletNote:      { fontSize: 10, color: 'rgba(255,255,255,0.55)', marginTop: 4, fontWeight: '500' },
  walletIconBtn:   { alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 14, padding: 12 },
  walletIconLbl:   { fontSize: 10, color: 'rgba(255,255,255,0.8)', fontWeight: '700' },
  walletDivider:   { height: 1, backgroundColor: 'rgba(255,255,255,0.15)', marginVertical: 16 },
  walletStats:     { flexDirection: 'row', alignItems: 'center' },
  walletStat:      { flex: 1, alignItems: 'center' },
  walletStatVal:   { fontSize: SIZES.lg, fontWeight: '900', color: colors.white },
  walletStatLbl:   { fontSize: 10, color: 'rgba(255,255,255,0.65)', marginTop: 3, fontWeight: '600' },
  walletStatDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.15)' },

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
  claimCard:       { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  claimIconWrap:   { width: 50, height: 50, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  claimTitle:      { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginBottom: 3 },
  claimSub:        { fontSize: SIZES.xs, color: colors.textMid, lineHeight: 18 },

  // Quick actions - removed

  // Available groups
  countPill:       { minWidth: 28, paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  countPillText:   { color: colors.primary, fontWeight: '900', fontSize: SIZES.xs },
  groupCard:       { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm, marginBottom: 10 },
  groupIconWrap:   { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  groupName:       { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginBottom: 3 },
  groupSub:        { fontSize: SIZES.xs, color: colors.textMid },
  claimBadge:      { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.full },
  claimBadgeText:  { color: colors.white, fontWeight: '800', fontSize: SIZES.xs },
  emptyCard:       { backgroundColor: colors.surface, borderRadius: 18, padding: 28, alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.border, marginBottom: 16 },
  emptyTitle:      { fontSize: SIZES.base, fontWeight: '800', color: colors.text },
  emptySub:        { fontSize: SIZES.sm, color: colors.textLight, textAlign: 'center', lineHeight: 20 },

  // Info banner
  infoBanner:      { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: colors.primarySoft, borderRadius: 16, padding: 14 },
  infoText:        { flex: 1, fontSize: SIZES.xs, color: colors.textMid, lineHeight: 18 },
  infoHighlight:   { color: colors.primary, fontWeight: '800' },
});
