import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { partnerAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { format } from 'date-fns';

export default function WalletScreen() {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const [data, setData]       = useState({ wallet: null, transactions: [] });
  const [loading, setLoading] = useState(true);
  const insets = useSafeAreaInsets();

  const load = async () => {
    setLoading(true);
    try { const r = await partnerAPI.getWallet(); setData(r.data.data); } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>My Wallet</Text>
      </View>

      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Available Balance</Text>
        <Text style={styles.balanceAmount}>₹{data.wallet?.balance ?? 0}</Text>
        <Text style={styles.balanceNote}>Credited by 7 AM every morning for previous day's deliveries</Text>
      </View>

            <View style={styles.earnInfo}>
        <View style={styles.earnItem}>
          <Text style={styles.earnNum}>{data.earningPerOrder != null ? `Rs.${data.earningPerOrder}` : (data.transactions?.[0]?.amount != null ? `Rs.${data.transactions[0].amount}` : 'Rs.?')}</Text>
          <Text style={styles.earnLabel}>Per delivery (admin rate)</Text>
        </View>
        <View style={styles.earnDivider} />
        <View style={styles.earnItem}>
          <Text style={styles.earnNum}>{data.transactions.length}</Text>
          <Text style={styles.earnLabel}>Total credited</Text>
        </View>
        <View style={styles.earnDivider} />
        <View style={styles.earnItem}>
          <Text style={styles.earnNum}>₹{data.transactions.reduce((s, t) => s + t.amount, 0)}</Text>
          <Text style={styles.earnLabel}>All time</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Transaction History</Text>
      <FlatList
        data={data.transactions}
        keyExtractor={(i) => i._id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 80 }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
        renderItem={({ item }) => (
          <View style={styles.txCard}>
            <View style={styles.txIcon}><Text style={{ fontSize: 20 }}>💰</Text></View>
            <View style={styles.txInfo}>
              <Text style={styles.txDesc}>{item.description}</Text>
              <Text style={styles.txDate}>{item.creditedAt ? format(new Date(item.creditedAt), 'dd MMM yyyy, hh:mm a') : 'Pending'}</Text>
            </View>
            <Text style={styles.txAmount}>+₹{item.amount}</Text>
          </View>
        )}
        ListEmptyComponent={() => (
          <View style={styles.empty}><Text style={styles.emptyText}>No transactions yet</Text></View>
        )}
      />
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:     { flex: 1, backgroundColor: colors.background },
  header:        { paddingHorizontal: 20, paddingVertical: 16 },
  title:         { fontSize: SIZES.xl, fontWeight: '800', color: colors.text },
  balanceCard:   { margin: 20, marginTop: 0, backgroundColor: colors.primary, borderRadius: RADIUS.xxl, padding: 28, alignItems: 'center' },
  balanceLabel:  { fontSize: SIZES.sm, color: colors.heroMid, marginBottom: 8 },
  balanceAmount: { fontSize: 48, fontWeight: '800', color: colors.white, marginBottom: 8 },
  balanceNote:   { fontSize: SIZES.xs, color: colors.heroMid, textAlign: 'center' },
  earnInfo:      { flexDirection: 'row', backgroundColor: colors.surface, marginHorizontal: 20, borderRadius: RADIUS.xl, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: colors.border },
  earnItem:      { flex: 1, alignItems: 'center' },
  earnNum:       { fontSize: SIZES.xl, fontWeight: '800', color: colors.text },
  earnLabel:     { fontSize: SIZES.xs, color: colors.textMid, marginTop: 4 },
  earnDivider:   { width: 1, backgroundColor: colors.border, marginHorizontal: 8 },
  sectionTitle:  { fontSize: SIZES.base, fontWeight: '700', color: colors.textMid, paddingHorizontal: 20, marginBottom: 12 },
  list:          { paddingHorizontal: 20 },
  txCard:        { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 16, marginBottom: 10, gap: 12, borderWidth: 1, borderColor: colors.border },
  txIcon:        { width: 44, height: 44, borderRadius: RADIUS.full, backgroundColor: `${colors.success}20`, alignItems: 'center', justifyContent: 'center' },
  txInfo:        { flex: 1 },
  txDesc:        { fontSize: SIZES.sm, fontWeight: '600', color: colors.text },
  txDate:        { fontSize: SIZES.xs, color: colors.textMid, marginTop: 2 },
  txAmount:      { fontSize: SIZES.md, fontWeight: '800', color: colors.success },
  empty:         { alignItems: 'center', paddingTop: 40 },
  emptyText:     { color: colors.textMid },
});

