import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { notificationAPI } from '../../services/api';
import Header from '../../components/common/Header';
import { COLORS, SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { format } from 'date-fns';

const TYPE_CONFIG = {
  ORDER_CONFIRMED:    { emoji: '✅', bg: '#d1fae5' },
  ORDER_DELIVERED:    { emoji: '🎉', bg: '#d1fae5' },
  PAYMENT_SUCCESS:    { emoji: '💳', bg: '#dbeafe' },
  INCOMING_CALL:      { emoji: '📞', bg: '#fef3c7' },
  BOOKING_OPEN:       { emoji: '🔔', bg: '#ede9fe' },
  GROUP_AVAILABLE:    { emoji: '📦', bg: '#fff7ed' },
  DEFAULT:            { emoji: '📢', bg: '#f1f5f9' },
};

export default function NotificationsScreen({ navigation }) {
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

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Header title="Notifications" onBack={() => navigation.goBack()} />
      <FlatList
        data={items}
        keyExtractor={(i) => i._id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 80 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={COLORS.primary} />}
        renderItem={({ item }) => {
          const cfg = TYPE_CONFIG[item.type] || TYPE_CONFIG.DEFAULT;
          return (
            <TouchableOpacity onPress={() => markRead(item._id)} style={[styles.card, !item.isRead && styles.cardUnread]} activeOpacity={0.8}>
              <View style={[styles.iconBox, { backgroundColor: cfg.bg }]}>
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
            <Text style={styles.emptyEmoji}>🔔</Text>
            <Text style={styles.emptyText}>No notifications yet</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: COLORS.background },
  list:         { padding: 16 },
  card:         { flexDirection: 'row', backgroundColor: COLORS.white, borderRadius: RADIUS.xl, padding: 16, marginBottom: 10, alignItems: 'flex-start', gap: 12, ...SHADOWS.sm },
  cardUnread:   { backgroundColor: '#fff7ed', borderLeftWidth: 3, borderLeftColor: COLORS.primary },
  iconBox:      { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  icon:         { fontSize: 22 },
  text:         { flex: 1, gap: 3 },
  ntitle:       { fontSize: SIZES.base, fontWeight: '500', color: COLORS.text },
  ntitleUnread: { fontWeight: '700' },
  nbody:        { fontSize: SIZES.sm, color: COLORS.textMid, lineHeight: 18 },
  ntime:        { fontSize: SIZES.xs, color: COLORS.textLight },
  dot:          { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary, marginTop: 4 },
  empty:        { alignItems: 'center', paddingTop: 80 },
  emptyEmoji:   { fontSize: 56, marginBottom: 16 },
  emptyText:    { fontSize: SIZES.base, color: COLORS.textLight },
});
