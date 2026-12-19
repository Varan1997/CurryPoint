import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { notificationAPI } from '../../services/api';
import Header from '../../components/common/Header';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { format } from 'date-fns';

const TYPE_CONFIG = {
  ORDER_PLACED:          { emoji: '??', bg: 'primary' },
  ORDER_CONFIRMED:       { emoji: '?', bg: 'success' },
  ORDER_OUT_FOR_DELIVERY:{ emoji: '??', bg: 'info' },
  ORDER_DELIVERED:       { emoji: '??', bg: 'success' },
  ORDER_RETURNED:        { emoji: '??', bg: 'warning' },
  PAYMENT_SUCCESS:       { emoji: '??', bg: 'info' },
  PAYMENT_FAILED:        { emoji: '??', bg: 'error' },
  INCOMING_CALL:         { emoji: '??', bg: 'warning' },
  BOOKING_OPEN:          { emoji: '??', bg: 'primary' },
  GROUP_AVAILABLE:       { emoji: '??', bg: 'primary' },
  ADMIN_BROADCAST:       { emoji: '??', bg: 'primary' },
  DEFAULT:               { emoji: '??', bg: 'textLight' },
};
export default function NotificationsScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const [items, setItems]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  const load = async () => {
    try { const r = await notificationAPI.list(); setItems(r.data.data); } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const markRead = async (id) => {
    try {
      await notificationAPI.markRead(id);
      setItems((prev) => prev.map((n) => n._id === id ? { ...n, isRead: true } : n));
    } catch {}
  };

  const markAllRead = async () => {
    try {
      await notificationAPI.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {}
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Header
        title="Notifications"
        onBack={() => navigation.goBack()}
        right={(
          <TouchableOpacity onPress={markAllRead} style={styles.readAllBtn} activeOpacity={0.8}>
            <Text style={styles.readAllText}>Read all</Text>
          </TouchableOpacity>
        )}
      />
      <FlatList
        data={items}
        keyExtractor={(i) => i._id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 80 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.primary} colors={[colors.primary]} />}
        renderItem={({ item }) => {
          const cfg = TYPE_CONFIG[item.type] || TYPE_CONFIG.DEFAULT;
          return (
            <TouchableOpacity onPress={() => markRead(item._id)} style={[styles.card, !item.isRead && styles.cardUnread]} activeOpacity={0.8}>
              <View style={[styles.iconBox, { backgroundColor: colors[cfg.bg] + (isDark ? '28' : '18') }]}>
                <Text style={styles.icon}>{cfg.emoji}</Text>
              </View>
              <View style={styles.text}>
                <Text style={[styles.ntitle, !item.isRead && styles.ntitleUnread]}>{item.title}</Text>
                <Text style={styles.nbody}>{item.body}</Text>
                <Text style={styles.ntime}>{format(new Date(item.sentAt), 'dd MMM, hh:mm a')}</Text>
              </View>
              {!item.isRead && <View style={styles.dot} />}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>ðŸ””</Text>
            <Text style={styles.emptyText}>No notifications yet</Text>
          </View>
        )}
      />
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: colors.background },
  readAllBtn:   { paddingHorizontal: 10, paddingVertical: 8, borderRadius: RADIUS.md, backgroundColor: colors.primarySoft },
  readAllText:  { fontSize: SIZES.xs, fontWeight: '700', color: colors.primary },
  list:         { padding: 16 },
  card:         { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: RADIUS.xl, padding: 16, marginBottom: 10, alignItems: 'flex-start', gap: 12, ...SHADOWS.sm },
  cardUnread:   { backgroundColor: colors.primarySoft, borderLeftWidth: 3, borderLeftColor: colors.primary },
  iconBox:      { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  icon:         { fontSize: 22 },
  text:         { flex: 1, gap: 3 },
  ntitle:       { fontSize: SIZES.base, fontWeight: '500', color: colors.text },
  ntitleUnread: { fontWeight: '700' },
  nbody:        { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 18 },
  ntime:        { fontSize: SIZES.xs, color: colors.textLight },
  dot:          { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 4 },
  empty:        { alignItems: 'center', paddingTop: 80 },
  emptyEmoji:   { fontSize: 56, marginBottom: 16 },
  emptyText:    { fontSize: SIZES.base, color: colors.textLight },
});


