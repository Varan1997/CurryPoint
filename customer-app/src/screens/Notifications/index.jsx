import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Swipeable } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../utils/theme';
import { notificationAPI } from '../../services/api';
import Header from '../../components/common/Header';
import { SIZES, SHADOWS } from '../../constants/theme';
import { format } from 'date-fns';

const TYPE_CONFIG = {
  ORDER_PLACED:          { icon: 'bag-check-outline', color: '#1DAAAA' },
  ORDER_CONFIRMED:       { icon: 'checkmark-circle-outline', color: '#16A34A' },
  ORDER_OUT_FOR_DELIVERY:{ icon: 'bicycle-outline', color: '#57371E' },
  ORDER_DELIVERED:       { icon: 'home-outline', color: '#16A34A' },
  ORDER_RETURNED:        { icon: 'return-down-back-outline', color: '#C77700' },
  PAYMENT_SUCCESS:       { icon: 'card-outline', color: '#16A34A' },
  PAYMENT_FAILED:        { icon: 'alert-circle-outline', color: '#C83E2B' },
  INCOMING_CALL:         { icon: 'call-outline', color: '#1DAAAA' },
  BOOKING_OPEN:          { icon: 'restaurant-outline', color: '#1DAAAA' },
  GROUP_AVAILABLE:       { icon: 'people-outline', color: '#57371E' },
  ADMIN_BROADCAST:       { icon: 'megaphone-outline', color: '#1DAAAA' },
  DEFAULT:               { icon: 'notifications-outline', color: '#9A8C80' },
};

// Swiggy-style clean notification list: flat hairline rows, unread dot, permanent swipe-delete.
export default function NotificationsScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const [items, setItems]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  const load = async () => {
    try { const r = await notificationAPI.list(); setItems(r.data.data || []); } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const markRead = async (id) => {
    try {
      await notificationAPI.markRead(id);
      setItems((prev) => prev.map((n) => n._id === id ? { ...n, isRead: true } : n));
    } catch {}
  };

  const deleteNotification = async (id) => {
    const prev = items;
    setItems((cur) => cur.filter((n) => n._id !== id));
    try {
      await notificationAPI.remove(id);
    } catch (e) {
      console.warn('Notification delete failed:', e?.message || e);
      setItems(prev);
    }
  };

  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <View style={styles.container}>
      <Header
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} new update${unreadCount > 1 ? 's' : ''}` : 'You’re all caught up'}
        onBack={() => navigation.goBack()}
      />
      <FlatList
        data={items}
        keyExtractor={(i) => i._id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 40 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.primary} colors={[colors.primary]} />}
        renderItem={({ item }) => {
          const cfg = TYPE_CONFIG[item.type] || TYPE_CONFIG.DEFAULT;
          const renderRightActions = () => (
            <View style={styles.deleteAction}>
              <Ionicons name="trash-outline" size={19} color="#FFFFFF" />
              <Text style={styles.deleteActionText}>Delete</Text>
            </View>
          );
          return (
            <Swipeable
              renderRightActions={renderRightActions}
              overshootRight={false}
              rightThreshold={70}
              onSwipeableOpen={(direction) => { if (direction === 'right') deleteNotification(item._id); }}
            >
              <TouchableOpacity onPress={() => markRead(item._id)} style={[styles.card, !item.isRead && styles.cardUnread]} activeOpacity={0.85}>
                <View style={[styles.iconBox, { backgroundColor: cfg.color + (isDark ? '22' : '14') }]}>
                  <Ionicons name={cfg.icon} size={20} color={cfg.color} />
                </View>
                <View style={styles.text}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.ntitle, !item.isRead && styles.ntitleUnread]} numberOfLines={1}>{item.title}</Text>
                    {!item.isRead && <View style={styles.dot} />}
                  </View>
                  <Text style={styles.nbody}>{item.body}</Text>
                  <Text style={styles.ntime}>{item.sentAt ? format(new Date(item.sentAt), 'dd MMM, hh:mm a') : ''}</Text>
                </View>
              </TouchableOpacity>
            </Swipeable>
          );
        }}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}><Ionicons name="notifications-outline" size={28} color={colors.primary} /></View>
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptyText}>Order updates, offers and important alerts will show up here.</Text>
            <Text style={styles.emptyHint}>Tip: swipe left on a notification to remove it.</Text>
          </View>
        )}
      />
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: colors.background },
  list:         { paddingHorizontal: 16, paddingTop: 12 },
  card:         { flexDirection: 'row', backgroundColor: colors.surface, paddingVertical: 14, paddingHorizontal: 12, marginBottom: 10, borderRadius: 12, alignItems: 'flex-start', gap: 12, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  cardUnread:   { backgroundColor: colors.primarySoft, borderColor: colors.primary + '40' },
  iconBox:      { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  text:         { flex: 1, gap: 4 },
  titleRow:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ntitle:       { flex: 1, fontSize: SIZES.base, fontWeight: '600', color: colors.text },
  ntitleUnread: { fontWeight: '900' },
  nbody:        { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 19 },
  ntime:        { fontSize: 10, color: colors.textLight, marginTop: 2, fontWeight: '600' },
  dot:          { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
  deleteAction: { width: 84, marginVertical: 10, marginLeft: 10, borderRadius: 12, backgroundColor: '#C83E2B', alignItems: 'center', justifyContent: 'center', gap: 4 },
  deleteActionText: { color: '#FFFFFF', fontSize: SIZES.xs, fontWeight: '800' },
  empty:        { paddingTop: 54, alignItems: 'center' },
  emptyIcon:    { width: 66, height: 66, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle:   { fontSize: SIZES.lg, fontWeight: '900', color: colors.text, marginBottom: 8 },
  emptyText:    { fontSize: SIZES.sm, color: colors.textMid, textAlign: 'center', lineHeight: 20 },
  emptyHint:    { fontSize: SIZES.xs, color: colors.textLight, marginTop: 14, textAlign: 'center' },
});
