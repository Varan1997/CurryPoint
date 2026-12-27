import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { logoutPartner } from '../../store/slices/authSlice';
import { toggleTheme } from '../../store/slices/themeSlice';
import { groupAPI, partnerAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import ConfirmModal from '../../components/common/ConfirmModal';

const logo = require('../../../assets/images/curry4u_scooter_white_square.png');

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

  const load = async () => {
    try {
      const [wr, ag, gr] = await Promise.all([
        partnerAPI.getWallet(),
        groupAPI.getActiveGroup(),
        groupAPI.listAvailable(),
      ]);
      setWallet(wr.data?.data?.wallet || null);
      setActiveGroup(ag.data?.data || null);
      setAvailableGroups(gr.data?.data || []);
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
  const earnedToday = wallet?.earnedToday ?? 0;
  const balance = wallet?.balance ?? 0;
  const thisWeek = wallet?.earnedThisWeek ?? 0;

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: 36 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Brand row */}
        <View style={styles.brandRow}>
          <View style={styles.logoWrap}>
            <Image source={logo} style={styles.logo} resizeMode="contain" />
          </View>
          <View style={styles.brandTextWrap}>
            <Text style={styles.appTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              Curry4U Delivery
            </Text>
            <Text style={styles.brandTag} numberOfLines={1}>Partner Dashboard</Text>
          </View>
        </View>

        {/* Greeting + action icons */}
        <View style={styles.actionRow}>
          <View style={styles.greetingWrap}>
            <Text style={styles.greetSmall}>{timeGreeting()},</Text>
            <Text style={styles.greeting} numberOfLines={1}>{partner?.name?.split(' ')[0] || 'Partner'}</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => navigation.navigate('Notifications')}
              style={styles.iconBtn}
              accessibilityLabel="Notifications"
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => dispatch(toggleTheme())}
              style={styles.iconBtn}
              accessibilityLabel="Theme"
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setLogoutVisible(true)}
              style={[styles.iconBtn, styles.logoutBtn]}
              accessibilityLabel="Logout"
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Ionicons name="log-out-outline" size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Wallet card - clean white with crimson accent */}
        <View style={styles.walletCard}>
          <View style={styles.walletTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.walletLabel}>Wallet Balance</Text>
              <Text style={styles.walletAmount}>₹{balance}</Text>
              <Text style={styles.walletNote}>Credited by 7 AM every morning</Text>
            </View>
            <TouchableOpacity style={styles.viewBtn} onPress={() => navigation.navigate('Wallet')}>
              <Text style={styles.viewBtnText}>View</Text>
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

        {/* Quick stats */}
        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <View style={styles.statIconWrap}>
              <Ionicons name="bicycle-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.statVal}>{totalDeliveries}</Text>
            <Text style={styles.statLbl}>Deliveries</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.statIconWrap}>
              <Ionicons name="cash-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.statVal}>₹{earnedToday}</Text>
            <Text style={styles.statLbl}>Earned Today</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.statIconWrap}>
              <Ionicons name="layers-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.statVal}>{availableGroups.length}</Text>
            <Text style={styles.statLbl}>Open Groups</Text>
          </View>
          <View style={styles.statBox}>
            <View style={styles.statIconWrap}>
              <Ionicons name="pricetag-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.statVal}>₹7</Text>
            <Text style={styles.statLbl}>Per Delivery</Text>
          </View>
        </View>

        {/* Current delivery */}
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
            activeOpacity={0.9}
          >
            <View style={styles.activeIconWrap}>
              <Ionicons name="navigate" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Group #{activeGroup._id.slice(-6).toUpperCase()}</Text>
              <Text style={styles.cardSub}>
                {activeGroup.orderCount} orders · {String(activeGroup.status || '').replace(/_/g, ' ')}
              </Text>
            </View>
            <View style={styles.crimsonPill}>
              <Text style={styles.crimsonPillText}>Continue</Text>
            </View>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.claimCard}
            onPress={() => navigation.navigate('Groups')}
            activeOpacity={0.9}
          >
            <View style={styles.activeIconWrap}>
              <Ionicons name="bicycle-outline" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>No active delivery</Text>
              <Text style={styles.cardSub}>
                {availableGroups.length > 0
                  ? `${availableGroups.length} group${availableGroups.length > 1 ? 's' : ''} ready to claim`
                  : 'Check the Groups tab for new orders'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.primary} />
          </TouchableOpacity>
        )}

        {/* Available groups */}
        <View style={[styles.sectionHeader, { marginTop: 24 }]}>
          <Text style={styles.sectionTitle}>Available Groups</Text>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{availableGroups.length}</Text>
          </View>
        </View>

        {availableGroups.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="cube-outline" size={28} color={colors.textLight} />
            <Text style={styles.emptyTitle}>No groups available right now</Text>
            <Text style={styles.emptySub}>Pull down to refresh. New groups appear here automatically.</Text>
          </View>
        ) : (
          availableGroups.map((g) => (
            <TouchableOpacity
              key={g._id}
              style={styles.groupCard}
              onPress={() => navigation.navigate('Groups')}
              activeOpacity={0.9}
            >
              <View style={styles.groupIconWrap}>
                <Ionicons name="location-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{g.name || `Group #${g._id.slice(-6).toUpperCase()}`}</Text>
                <Text style={styles.cardSub}>
                  {g.orders?.length || g.orderCount || 0} orders · {g.businessUnit?.name || 'Ready for pickup'}
                </Text>
              </View>
              <View style={styles.crimsonPill}>
                <Text style={styles.crimsonPillText}>Claim</Text>
              </View>
            </TouchableOpacity>
          ))
        )}

        {/* Earning note */}
        <View style={styles.infoBanner}>
          <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
          <Text style={styles.infoText}>
            You earn <Text style={styles.infoHighlight}>₹7 per delivery</Text>. Wallet is credited every morning by 7 AM.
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
  container:       { flex: 1, backgroundColor: colors.surface },
  content:         { paddingHorizontal: 18, backgroundColor: colors.surface },

  brandRow:        { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logoWrap:        { width: 50, height: 50, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: 4, borderWidth: 1, borderColor: '#F1E1E1' },
  logo:            { width: '100%', height: '100%' },
  brandTextWrap:   { flex: 1, minWidth: 0 },
  appTitle:        { fontSize: 21, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  brandTag:        { fontSize: SIZES.xs, color: colors.textLight, fontWeight: '600', marginTop: 2 },

  actionRow:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 20 },
  greetingWrap:    { flex: 1, paddingRight: 10 },
  greetSmall:      { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '600' },
  greeting:        { fontSize: 17, fontWeight: '800', color: colors.text, marginTop: 1 },
  headerActions:   { flexDirection: 'row', gap: 8, flexShrink: 0 },
  iconBtn:         { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#F3DADA' },
  logoutBtn:       { backgroundColor: colors.primarySoft, borderColor: '#FECACA' },

  // Wallet card
  walletCard:      { backgroundColor: colors.surface, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: '#F0E4E4', borderLeftWidth: 4, borderLeftColor: colors.primary, ...SHADOWS.sm, marginBottom: 16 },
  walletTop:       { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  walletLabel:     { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  walletAmount:    { fontSize: 38, fontWeight: '900', color: colors.primary, letterSpacing: -1, marginTop: 2 },
  walletNote:      { fontSize: 11, color: colors.textLight, marginTop: 2 },
  viewBtn:         { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.full, marginTop: 4 },
  viewBtnText:     { color: colors.white, fontWeight: '800', fontSize: SIZES.xs },
  walletDivider:   { height: 1, backgroundColor: '#F3EAEA', marginVertical: 14 },
  walletStats:     { flexDirection: 'row', alignItems: 'center' },
  walletStat:      { flex: 1, alignItems: 'center' },
  walletStatVal:   { fontSize: 16, fontWeight: '900', color: colors.text },
  walletStatLbl:   { fontSize: 10, color: colors.textLight, marginTop: 3, fontWeight: '600' },
  walletStatDivider: { width: 1, height: 24, backgroundColor: '#F3EAEA' },

  // Quick stats
  statsGrid:       { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 22 },
  statBox:         { width: '47%', backgroundColor: colors.surface, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#F0E4E4', alignItems: 'flex-start', gap: 6 },
  statIconWrap:    { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  statVal:         { fontSize: 20, fontWeight: '900', color: colors.text, marginTop: 2 },
  statLbl:         { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '600' },

  // Sections
  sectionHeader:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle:    { fontSize: SIZES.md, fontWeight: '900', color: colors.text },
  livePill:        { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.full },
  liveDot:         { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  livePillText:    { color: colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  countPill:       { backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.full },
  countPillText:   { color: colors.primary, fontSize: SIZES.xs, fontWeight: '800' },

  // Cards
  activeCard:      { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#F0C9C9', ...SHADOWS.sm },
  claimCard:       { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#F0E4E4', ...SHADOWS.sm },
  activeIconWrap:  { width: 44, height: 44, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  groupIconWrap:   { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  cardTitle:       { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginBottom: 2 },
  cardSub:         { fontSize: SIZES.xs, color: colors.textMid, lineHeight: 17 },
  crimsonPill:     { backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.full },
  crimsonPillText: { color: colors.white, fontWeight: '800', fontSize: SIZES.xs },

  groupCard:       { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: '#F0E4E4', marginBottom: 10 },
  emptyCard:       { backgroundColor: colors.surface, borderRadius: 16, padding: 24, borderWidth: 1, borderColor: '#F0E4E4', alignItems: 'center', gap: 6 },
  emptyTitle:      { fontSize: SIZES.base, fontWeight: '800', color: colors.text, marginTop: 4 },
  emptySub:        { fontSize: SIZES.xs, color: colors.textMid, textAlign: 'center', lineHeight: 18 },

  infoBanner:      { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: colors.primarySoft, borderRadius: 14, padding: 14, marginTop: 8 },
  infoText:        { flex: 1, fontSize: SIZES.xs, color: colors.textMid, lineHeight: 18 },
  infoHighlight:   { color: colors.primary, fontWeight: '800' },
});
