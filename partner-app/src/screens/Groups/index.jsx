import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { groupAPI } from '../../services/api';
import { showPopup } from '../../components/common/Popup';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { Ionicons } from '@expo/vector-icons';

const ACTIVE_GROUP_NOT_POSSIBLE = 'You already have an active delivery group. Complete and deliver that group first — claiming another group is not possible.';

export default function GroupsScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [groups, setGroups]         = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [loading, setLoading]       = useState(true);
  const [claiming, setClaiming]     = useState(null);
  const partnerActiveGroupId = useSelector((s) => s.auth?.partner?.activeGroupId);
  const insets = useSafeAreaInsets();

  const hasActiveGroup = !!(activeGroup?._id || partnerActiveGroupId);

  const load = async () => {
    setLoading(true);
    try {
      const [available, active] = await Promise.all([
        groupAPI.listAvailable(),
        groupAPI.getActiveGroup().catch(() => null),
      ]);
      setGroups(available.data.data || []);
      setActiveGroup(active?.data?.data || null);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const showNotPossible = () => {
    showPopup(
      'Not possible',
      ACTIVE_GROUP_NOT_POSSIBLE,
      [
        { text: 'OK', style: 'cancel' },
        ...(activeGroup?._id ? [{
          text: 'Go to my group',
          style: 'default',
          onPress: () => navigation.navigate('GroupDetails', { groupId: activeGroup._id }),
        }] : []),
      ],
      { tone: 'warning', icon: 'lock-closed-outline' }
    );
  };

  const handleClaim = async (group) => {
    if (hasActiveGroup) { showNotPossible(); return; }

    showPopup(
      'Claim Group',
      `Claim Group ${group._id.slice(-6).toUpperCase()} with ${group.orderCount} orders?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Claim', onPress: async () => {
            setClaiming(group._id);
            try {
              await groupAPI.claim(group._id);
              const full = await groupAPI.get(group._id);
              const claimedGroup = full.data.data || group;
              navigation.navigate('GroupDetails', { groupId: claimedGroup._id });
              load();
            } catch (err) {
              const msg = err?.response?.data?.message || '';
              if (/active group/i.test(msg) || err?.response?.status === 409) {
                showNotPossible();
              } else {
                showPopup('Not possible', msg || 'Could not claim this group. Please try again.', null, { tone: 'warning' });
              }
              load();
            }
            setClaiming(null);
          }
        }
      ],
      { tone: 'primary', icon: 'layers-outline' }
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Available Groups</Text>
        <TouchableOpacity onPress={load} style={styles.refreshBtn}>
          <Ionicons name="refresh-outline" size={22} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {hasActiveGroup && (
        <View style={styles.activeBanner}>
          <View style={styles.activeIcon}>
            <Ionicons name="lock-closed" size={18} color={colors.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.activeBannerTitle}>Finish your active delivery first</Text>
            <Text style={styles.activeBannerSub}>Claiming another group is not possible until it is delivered.</Text>
          </View>
          {activeGroup?._id && (
            <TouchableOpacity style={styles.activeGoBtn} onPress={() => navigation.navigate('GroupDetails', { groupId: activeGroup._id })}>
              <Text style={styles.activeGoText}>Go</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <FlatList
        data={groups}
        keyExtractor={(i) => i._id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 80 }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View>
                <Text style={styles.groupId}>Group #{item._id.slice(-6).toUpperCase()}</Text>
                {item.isReturnedGroup && <View style={styles.returnBadge}><Text style={styles.returnBadgeText}>Returned</Text></View>}
              </View>
              <View style={styles.orderCount}>
                <Text style={styles.orderCountNum}>{item.orderCount}</Text>
                <Text style={styles.orderCountLabel}>orders</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="business-outline" size={14} color={colors.textMid} />
              <Text style={styles.infoText}>{item.businessUnit?.name || '-'}</Text>
            </View>
            {item.foodPoint && (
              <View style={styles.infoRow}>
                <Ionicons name="restaurant-outline" size={14} color={colors.textMid} />
                <Text style={styles.infoText}>{item.foodPoint.name}</Text>
              </View>
            )}
            {item.deliveryArea && (
              <View style={styles.infoRow}>
                <Ionicons name="location-outline" size={14} color={colors.textMid} />
                <Text style={styles.infoText}>{item.deliveryArea}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.claimBtn, hasActiveGroup && styles.claimBtnLocked, claiming === item._id && styles.claimBtnDisabled]}
              onPress={() => handleClaim(item)}
              disabled={claiming === item._id}
            >
              <Ionicons
                name={hasActiveGroup ? 'lock-closed-outline' : 'bicycle-outline'}
                size={17}
                color={colors.white}
                style={{ marginRight: 8 }}
              />
              <Text style={styles.claimBtnText}>
                {claiming === item._id ? 'Claiming...' : hasActiveGroup ? 'Complete active group first' : 'Claim & Start Delivering'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>📦</Text>
            <Text style={styles.emptyText}>No groups available right now</Text>
            <Text style={styles.emptySub}>Pull down to refresh</Text>
          </View>
        )}
      />
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#EAEFF7' },
  header:          { paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#EAEFF7' },
  title:           { fontSize: SIZES.xl, fontWeight: '900', color: colors.text },
  refreshBtn:      { width: 40, height: 40, borderRadius: RADIUS.full, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.sm },
  activeBanner:    { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 12, backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 13, borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.md },
  activeIcon:      { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.warning, alignItems: 'center', justifyContent: 'center' },
  activeBannerTitle: { fontSize: SIZES.sm, fontWeight: '900', color: colors.text },
  activeBannerSub: { fontSize: 10, color: colors.textMid, fontWeight: '600', marginTop: 2, lineHeight: 14 },
  activeGoBtn:     { backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 8 },
  activeGoText:    { color: colors.white, fontWeight: '900', fontSize: SIZES.xs },
  list:            { padding: 16 },
  card:            { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 20, marginBottom: 14, borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.md },
  cardTop:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  groupId:         { fontSize: SIZES.base, fontWeight: '900', color: colors.text },
  returnBadge:     { backgroundColor: `${colors.warning}20`, borderRadius: RADIUS.sm, paddingHorizontal: 8, paddingVertical: 3, marginTop: 4 },
  returnBadgeText: { fontSize: SIZES.xs, color: colors.warning, fontWeight: '700' },
  orderCount:      { alignItems: 'center', backgroundColor: `${colors.primary}18`, borderRadius: RADIUS.lg, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#DCD5EE' },
  orderCountNum:   { fontSize: SIZES.xxl, fontWeight: '900', color: colors.primary },
  orderCountLabel: { fontSize: SIZES.xs, color: colors.textMid, fontWeight: '700' },
  infoRow:         { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  infoText:        { fontSize: SIZES.sm, color: colors.textMid, fontWeight: '600' },
  claimBtn:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderRadius: RADIUS.xl, padding: 14, marginTop: 12, ...SHADOWS.sm },
  claimBtnLocked:  { backgroundColor: colors.textMid },
  claimBtnDisabled:{ opacity: 0.6 },
  claimBtnText:    { color: colors.white, fontWeight: '900', fontSize: SIZES.base },
  empty:           { alignItems: 'center', paddingTop: 80 },
  emptyEmoji:      { fontSize: 56, marginBottom: 16 },
  emptyText:       { fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  emptySub:        { fontSize: SIZES.sm, color: colors.textMid, marginTop: 6 },
});
