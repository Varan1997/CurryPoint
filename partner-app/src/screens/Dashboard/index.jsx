import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl,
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

export default function DashboardScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { partner } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const [wallet, setWallet] = useState(null);
  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);

  const load = async () => {
    try {
      const [wr, gr, ag] = await Promise.all([
        partnerAPI.getWallet(),
        groupAPI.listAvailable(),
        groupAPI.getActiveGroup(),
      ]);
      setWallet(wr.data.data.wallet);
      setGroups(gr.data.data);
      setActiveGroup(ag.data.data);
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

  const statCards = [
    {
      label: 'Earned today',
      value: `₹${wallet?.earnedToday || 0}`,
      icon: 'cash-outline',
      color: colors.primary,
      bg: colors.primarySoft,
    },
    {
      label: 'Deliveries',
      value: wallet?.totalDeliveries || 0,
      icon: 'checkmark-circle-outline',
      color: colors.success,
      bg: colors.successSoft,
    },
  ];

  return (
    <>
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 16, paddingBottom: 30 },
      ]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Partner dashboard</Text>
          <Text style={styles.name}>Hi, {partner?.name?.split(' ')[0]} 👋</Text>
          <Text style={styles.sub}>Ready for today’s deliveries</Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Notifications')}
            style={styles.iconBtn}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => dispatch(toggleTheme())}
            style={styles.iconBtn}
            accessibilityLabel="Toggle theme"
          >
            <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setLogoutVisible(true)} style={[styles.iconBtn, styles.logoutBtn]}>
            <Ionicons name="log-out-outline" size={20} color={colors.error} />
          </TouchableOpacity>
        </View>
      </View>

      <LinearGradient colors={[colors.heroFrom, colors.heroTo]} style={styles.heroCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroLabel}>Wallet balance</Text>
          <Text style={styles.heroAmount}>₹{wallet?.balance || 0}</Text>
          <Text style={styles.heroSub}>Track your earnings and assigned groups in one place.</Text>
        </View>
        <View style={styles.heroIcon}>
          <Ionicons name="wallet-outline" size={28} color={colors.primary} />
        </View>
      </LinearGradient>

      <View style={styles.statRow}>
        {statCards.map((s) => (
          <View key={s.label} style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: s.bg }]}>
              <Ionicons name={s.icon} size={20} color={s.color} />
            </View>
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      {activeGroup && (
        <>
          <View style={[styles.sectionHeader, { marginTop: 20 }]}>
            <Text style={styles.sectionTitle}>🎯 Active Group</Text>
            <Ionicons name="checkmark-circle" size={20} color={colors.success} />
          </View>
          <TouchableOpacity
            style={[styles.groupCard, { borderColor: colors.success, borderWidth: 2, marginBottom: 20 }]}
            onPress={() => navigation.navigate('GroupDetails', { groupId: activeGroup._id })}
          >
            <View style={styles.groupTop}>
              <View style={[styles.groupIcon, { backgroundColor: colors.success }]}>
                <Ionicons name="checkmark-circle" size={18} color={colors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.groupName}>Group #{activeGroup._id.slice(-6).toUpperCase()}</Text>
                <Text style={styles.groupSub}>{activeGroup.orderCount} orders • Status: {activeGroup.status}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
            </View>
          </TouchableOpacity>
        </>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Available Groups</Text>
        <View style={styles.countPill}>
          <Text style={styles.countPillText}>{groups.length}</Text>
        </View>
      </View>

      {groups.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="cube-outline" size={24} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>No groups available</Text>
          <Text style={styles.emptyText}>New delivery groups will appear here when they’re ready.</Text>
        </View>
      ) : (
        groups.map((g) => (
          <TouchableOpacity
            key={g._id}
            style={styles.groupCard}
            onPress={() => navigation.navigate('Groups')}
          >
            <View style={styles.groupTop}>
              <View style={styles.groupIcon}>
                <Ionicons name="location-outline" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.groupName}>{g.name || `Group #${g._id.slice(-6).toUpperCase()}`}</Text>
                <Text style={styles.groupSub}>
                  {g.orders?.length || 0} orders • ₹{g.estimatedEarning || 0} earning
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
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
      message="You’ll need to sign in again before taking new deliveries."
      confirmTitle="Logout"
      cancelTitle="Stay"
      icon="log-out-outline"
      tone="danger"
    />
    </>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20 },
  topRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 22,
  },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border,
    ...SHADOWS.sm,
  },
  logoutBtn: { backgroundColor: colors.errorSoft, borderColor: colors.errorSoft },
  eyebrow: {
    fontSize: 11, fontWeight: '800', color: colors.primary,
    textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6,
  },
  name: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
  sub: { fontSize: SIZES.sm, color: colors.textMid, marginTop: 4 },
  heroCard: {
    borderRadius: RADIUS.xxl, padding: 22, flexDirection: 'row', alignItems: 'center',
    marginBottom: 18, ...SHADOWS.md,
  },
  heroLabel: { fontSize: SIZES.sm, color: colors.heroMid, marginBottom: 6 },
  heroAmount: {
    fontSize: 40, fontWeight: '800', color: colors.heroText, letterSpacing: -1,
  },
  heroSub: {
    fontSize: SIZES.sm, color: colors.heroMid, marginTop: 8, lineHeight: 20, maxWidth: '90%',
  },
  heroIcon: {
    width: 58, height: 58, borderRadius: 18, backgroundColor: colors.heroIconBg,
    alignItems: 'center', justifyContent: 'center',
  },
  statRow: { flexDirection: 'row', gap: 12, marginBottom: 26 },
  statCard: {
    flex: 1, backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 18,
    borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm,
  },
  statIcon: {
    width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  statValue: { fontSize: SIZES.xxl, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 4, fontWeight: '600' },
  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14,
  },
  sectionTitle: { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  countPill: {
    minWidth: 28, paddingHorizontal: 8, height: 28, borderRadius: 14,
    backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center',
  },
  countPillText: { color: colors.primaryDark, fontWeight: '800', fontSize: SIZES.xs },
  groupCard: {
    backgroundColor: colors.surface, borderRadius: RADIUS.lg, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm,
  },
  groupTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  groupIcon: {
    width: 40, height: 40, borderRadius: 14, backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  groupName: { fontSize: SIZES.base, fontWeight: '700', color: colors.text, marginBottom: 3 },
  groupSub: { fontSize: SIZES.xs, color: colors.textMid },
  emptyCard: {
    backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 28, alignItems: 'center',
    borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm,
  },
  emptyIcon: {
    width: 56, height: 56, borderRadius: 18, backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  emptyTitle: { fontSize: SIZES.md, fontWeight: '800', color: colors.text, marginBottom: 6 },
  emptyText: { fontSize: SIZES.sm, color: colors.textLight, textAlign: 'center', lineHeight: 20 },
});
