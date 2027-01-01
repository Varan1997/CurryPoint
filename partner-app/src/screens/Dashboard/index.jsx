import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { logoutPartner } from '../../store/slices/authSlice';
import { toggleTheme } from '../../store/slices/themeSlice';
import { groupAPI, partnerAPI, notificationAPI } from '../../services/api';
import { SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import ConfirmModal from '../../components/common/ConfirmModal';

const logo = require('../../../assets/images/curry4u_scooter_transparent.png');

const timeGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const statusLabel = (v) => String(v || '').replace(/_/g, ' ').trim() || 'active';

export default function DashboardScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors);
  const { partner } = useSelector((st) => st.auth);
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();

  const [wallet, setWallet] = useState(null);
  const [activeGroup, setActiveGroup] = useState(null);
  const [availableGroups, setAvailableGroups] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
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
      setAvailableGroups(Array.isArray(gr.data?.data) ? gr.data.data : []);
    } catch {}
  };

  const loadUnread = useCallback(async () => {
    try {
      const r = await notificationAPI.unreadCount();
      setUnreadCount(Number(r.data?.data?.count || 0));
    } catch {}
  }, []);

  useFocusEffect(useCallback(() => {
    load();
    loadUnread();
    const t = setInterval(loadUnread, 20000);
    return () => clearInterval(t);
  }, [loadUnread]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    await loadUnread();
    setRefreshing(false);
  };

  const doLogout = async () => {
    setLogoutVisible(false);
    await dispatch(logoutPartner());
    const rootNav = navigation.getParent?.() || navigation;
    rootNav.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  const earnedToday = wallet?.earnedToday ?? 0;
  const firstName = partner?.name?.split(' ')?.[0] || 'Partner';
  const unitName = partner?.businessUnit?.name || 'Curry4U';
  const verified = partner?.verificationStatus === 'verified';

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: 36, paddingHorizontal: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.logoWrap}>
              <Image source={logo} style={styles.logo} resizeMode="contain" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.greetText}>{timeGreeting()}</Text>
              <Text style={styles.brandName}>{firstName}</Text>
              <Text style={styles.unitText}>{unitName}</Text>
            </View>
          </View>
          <View style={styles.topActions}>
            <TouchableOpacity style={styles.iconBtn} onPress={() => dispatch(toggleTheme())}>
              <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('Notifications')}>
              <Ionicons name="notifications-outline" size={20} color={colors.text} />
              {unreadCount > 0 && <View style={styles.badgeDot} />}
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={() => setLogoutVisible(true)}>
              <Ionicons name="log-out-outline" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        <LinearGradient colors={[colors.primary, colors.primaryDark || '#4B2990']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroLabel}>Today's earnings</Text>
              <Text style={styles.heroBalance}>Rs.{earnedToday}</Text>
            </View>
            <View style={styles.heroStatus}>
              <View style={[styles.heroDot, { backgroundColor: verified ? '#86EFAC' : '#FDE68A' }]} />
              <Text style={styles.heroStatusText}>{verified ? 'Verified' : 'Active'}</Text>
            </View>
          </View>

          <Text style={styles.heroHint}>{activeGroup ? 'You have an active delivery right now.' : 'Ready to pick up your next delivery group.'}</Text>

          <TouchableOpacity
            style={styles.heroBtn}
            activeOpacity={0.9}
            onPress={() => activeGroup ? navigation.navigate('GroupDetails', { groupId: activeGroup._id }) : navigation.navigate('Groups')}
          >
            <Ionicons name={activeGroup ? 'navigate' : 'bicycle-outline'} size={18} color={colors.primary} />
            <Text style={styles.heroBtnText}>{activeGroup ? 'Continue active delivery' : 'Find available groups'}</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.primary} />
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Current delivery</Text>
          {activeGroup ? <View style={styles.livePill}><View style={styles.liveDot} /><Text style={styles.livePillText}>Active</Text></View> : null}
        </View>

        <TouchableOpacity
          style={styles.currentCard}
          activeOpacity={activeGroup ? 0.88 : 1}
          onPress={() => activeGroup ? navigation.navigate('GroupDetails', { groupId: activeGroup._id }) : null}
        >
          <LinearGradient
            colors={['#F6F2FC', '#FFFFFF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.currentCardInner}
          >
            <View style={styles.currentCardDecor} />
            <View style={styles.activeRow}>
              <View style={[styles.activeIcon, !activeGroup && styles.activeIconMuted]}>
                <Ionicons name={activeGroup ? 'cube-outline' : 'bicycle-outline'} size={22} color={activeGroup ? colors.primary : colors.textMid} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.activeTitle}>{activeGroup ? `Group #${String(activeGroup._id || '').slice(-6).toUpperCase()}` : 'No active delivery'}</Text>
                <Text style={styles.activeSub}>
                  {activeGroup
                    ? `${activeGroup.orderCount || activeGroup.orders?.length || 0} orders ? ${statusLabel(activeGroup.status)}`
                    : (availableGroups.length > 0
                      ? `${availableGroups.length} group${availableGroups.length > 1 ? 's' : ''} ready to claim`
                      : 'New groups will appear here')}
                </Text>
              </View>
              {activeGroup ? <Ionicons name="chevron-forward" size={20} color={colors.textLight} /> : null}
            </View>
          </LinearGradient>
        </TouchableOpacity>


        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Available groups</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Groups')}>
            <Text style={styles.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.surfaceCard}>
          {availableGroups.length === 0 ? (
            <View style={styles.emptyList}>
              <Ionicons name="cube-outline" size={28} color={colors.textLight} />
              <Text style={styles.emptyListTitle}>No groups right now</Text>
              <Text style={styles.emptyListSub}>Pull down to refresh for new orders.</Text>
            </View>
          ) : (
            availableGroups.slice(0, 4).map((g, idx) => (
              <TouchableOpacity
                key={g._id || idx}
                style={[styles.groupRow, idx < Math.min(availableGroups.length, 4) - 1 && styles.groupRowBorder]}
                activeOpacity={0.75}
                onPress={() => navigation.navigate('Groups')}
              >
                <View style={styles.groupIcon}>
                  <Ionicons name="location-outline" size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupTitle} numberOfLines={1}>{g.name || `Group #${String(g._id || '').slice(-6).toUpperCase()}`}</Text>
                  <Text style={styles.groupSub}>{g.orders?.length || g.orderCount || 0} orders · {g.businessUnit?.name || 'Ready for pickup'}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
              </TouchableOpacity>
            ))
          )}
        </View>

        <Text style={styles.footerNote}>Per-delivery rate is set by admin. Wallet credited by 7 AM for previous day&apos;s deliveries.</Text>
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
  container: { flex: 1, backgroundColor: colors.background },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  logoWrap: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 5, borderWidth: 1, borderColor: '#ECE7F3', ...SHADOWS.sm },
  logo: { width: '100%', height: '100%' },
  greetText: { fontSize: 12, color: colors.textMid, fontWeight: '600', marginBottom: 2 },
  brandName: { fontSize: 22, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  unitText: { fontSize: 11, color: colors.textLight, fontWeight: '700', marginTop: 2 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  iconBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECE7F3' },
  badgeDot: { position: 'absolute', top: 8, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, borderWidth: 1.5, borderColor: '#FFFFFF' },

  heroCard: { borderRadius: 24, padding: 20, marginBottom: 22, ...SHADOWS.md },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  heroLabel: { fontSize: 13, color: 'rgba(255,255,255,0.82)', fontWeight: '600', marginBottom: 4 },
  heroBalance: { fontSize: 36, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.5 },
  heroStatus: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999 },
  heroDot: { width: 7, height: 7, borderRadius: 4 },
  heroStatusText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  heroHint: { marginTop: 14, fontSize: 12, color: 'rgba(255,255,255,0.8)', fontWeight: '600', lineHeight: 18 },
  heroBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16 },
  heroBtnText: { color: colors.primary, fontSize: 14, fontWeight: '900', flex: 1 },

  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, marginTop: 2 },
  sectionTitle: { fontSize: 17, fontWeight: '900', color: colors.text },
  seeAll: { fontSize: 13, fontWeight: '800', color: colors.primary },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EEF8F0', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#3FA046' },
  livePillText: { fontSize: 11, fontWeight: '800', color: '#2E7D32' },

  surfaceCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#ECE7F3', overflow: 'hidden', marginBottom: 20, ...SHADOWS.sm },
  currentCard: { borderRadius: 20, borderWidth: 1, borderColor: '#DDD1EE', overflow: 'hidden', marginBottom: 20, ...SHADOWS.sm },
  currentCardInner: { padding: 0, position: 'relative', overflow: 'hidden' },
  currentCardDecor: { position: 'absolute', right: -20, top: -20, width: 110, height: 110, borderRadius: 55, backgroundColor: 'rgba(95,60,173,0.08)' },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  activeIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#F3EEFB', alignItems: 'center', justifyContent: 'center' },
  activeIconMuted: { backgroundColor: '#F6F7F9' },
  activeTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 3 },
  activeSub: { fontSize: 12, color: colors.textMid, fontWeight: '600', lineHeight: 18, textTransform: 'capitalize' },

  groupRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  groupRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F0EDF5' },
  groupIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#F3EEFB', alignItems: 'center', justifyContent: 'center' },
  groupTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 3 },
  groupSub: { fontSize: 12, color: colors.textMid, fontWeight: '600' },

  emptyList: { paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center' },
  emptyListTitle: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 8, marginBottom: 4 },
  emptyListSub: { fontSize: 12, color: colors.textMid, fontWeight: '600', textAlign: 'center' },

  footerNote: { marginTop: -4, fontSize: 11, color: colors.textLight, fontWeight: '600', textAlign: 'center', lineHeight: 17, paddingHorizontal: 10 },
});
