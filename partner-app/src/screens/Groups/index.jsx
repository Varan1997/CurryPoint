import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { groupAPI } from '../../services/api';
import { showPopup } from '../../components/common/Popup';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { Ionicons } from '@expo/vector-icons';

export default function GroupsScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const [groups, setGroups]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [claiming, setClaiming] = useState(null);
  const insets = useSafeAreaInsets();

  const load = async () => {
    setLoading(true);
    try { const r = await groupAPI.listAvailable(); setGroups(r.data.data); } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleClaim = async (group) => {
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
              navigation.navigate('Map', { group: claimedGroup });
              load();
            } catch (err) {
              console.warn('Claim group failed:', err?.message || err);
              load();
            }
            setClaiming(null);
          }
        }
      ]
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
              style={[styles.claimBtn, claiming === item._id && styles.claimBtnDisabled]}
              onPress={() => handleClaim(item)}
              disabled={claiming === item._id}
            >
              <Text style={styles.claimBtnText}>{claiming === item._id ? 'Claiming...' : 'Claim & Start Delivering'}</Text>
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

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#EAEFF7' },
  header:          { paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#EAEFF7' },
  title:           { fontSize: SIZES.xl, fontWeight: '900', color: colors.text },
  refreshBtn:      { width: 40, height: 40, borderRadius: RADIUS.full, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.sm },
  list:            { padding: 16 },
  card:            { backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 20, marginBottom: 14, borderWidth: 1.5, borderColor: '#CFC6E6', ...SHADOWS.md },
  cardTop:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  groupId:         { fontSize: SIZES.base, fontWeight: '700', color: colors.text },
  returnBadge:     { backgroundColor: `${colors.warning}20`, borderRadius: RADIUS.sm, paddingHorizontal: 8, paddingVertical: 3, marginTop: 4 },
  returnBadgeText: { fontSize: SIZES.xs, color: colors.warning, fontWeight: '600' },
  orderCount:      { alignItems: 'center', backgroundColor: `${colors.primary}20`, borderRadius: RADIUS.lg, paddingHorizontal: 14, paddingVertical: 8 },
  orderCountNum:   { fontSize: SIZES.xxl, fontWeight: '800', color: colors.primary },
  orderCountLabel: { fontSize: SIZES.xs, color: colors.textMid },
  infoRow:         { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  infoText:        { fontSize: SIZES.sm, color: colors.textMid },
  claimBtn:        { backgroundColor: colors.primary, borderRadius: RADIUS.xl, padding: 14, alignItems: 'center', marginTop: 12 },
  claimBtnDisabled:{ opacity: 0.6 },
  claimBtnText:    { color: colors.white, fontWeight: '800', fontSize: SIZES.base },
  empty:           { alignItems: 'center', paddingTop: 80 },
  emptyEmoji:      { fontSize: 56, marginBottom: 16 },
  emptyText:       { fontSize: SIZES.lg, fontWeight: '700', color: colors.text },
  emptySub:        { fontSize: SIZES.sm, color: colors.textMid, marginTop: 6 },
});
