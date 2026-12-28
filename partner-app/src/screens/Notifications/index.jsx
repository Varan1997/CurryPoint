import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Swipeable } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { useTheme } from '../../utils/theme';
import { notificationAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';

const TYPE_CONFIG = {
  GROUP_AVAILABLE:          { emoji: '??', bg: 'primary' },
  GROUP_CLAIMED:            { emoji: '?', bg: 'success' },
  BOOKING_CLOSE:            { emoji: '?', bg: 'primary' },
  AVAILABILITY_REQUEST:     { emoji: '??', bg: 'warning' },
  RETURNED_GROUP_AVAILABLE: { emoji: '??', bg: 'info' },
  RETURN_REQUEST_SUBMITTED: { emoji: '??', bg: 'warning' },
  RETURN_CONFIRMED:         { emoji: '?', bg: 'success' },
  ORDER_DELIVERED:          { emoji: '??', bg: 'success' },
  WALLET_CREDITED:          { emoji: '??', bg: 'success' },
  INCOMING_CALL:            { emoji: '??', bg: 'warning' },
  ADMIN_BROADCAST:          { emoji: '??', bg: 'primary' },
  DEFAULT:                  { emoji: '??', bg: 'textLight' },
};

export default function NotificationsScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const r = await notificationAPI.list();
      setItems(r.data?.data || []);
    } catch {
      // Keep previous items on failure.
    }
  };

  useEffect(() => { load(); }, []);

  const markRead = async (id) => {
    try {
      await notificationAPI.markRead(id);
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    } catch {
      // Ignore offline failures.
    }
  };

  const markAllRead = async () => {
    try {
      await notificationAPI.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Ignore offline failures.
    }
  };

  const deleteNotification = async (id) => {
    const prev = items;
    setItems((cur) => cur.filter((n) => n._id !== id));
    try {
      await notificationAPI.remove(id);
    } catch {
      setItems(prev);
      Alert.alert('Error', 'Could not delete notification. Please try again.');
    }
  };

  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{unreadCount > 0 ? `Notifications (${unreadCount})` : 'Notifications'}</Text>
        <TouchableOpacity onPress={markAllRead} style={styles.readBtn} activeOpacity={0.8}>
          <Text style={styles.readText}>Read all</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item._id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        renderItem={({ item }) => {
          const cfg = TYPE_CONFIG[item.type] || TYPE_CONFIG.DEFAULT;
          const renderRightActions = () => (
            <View style={styles.deleteAction}>
              <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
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
              <TouchableOpacity
                onPress={() => markRead(item._id)}
                style={[styles.card, !item.isRead && styles.cardUnread]}
                activeOpacity={0.8}
              >
                <View style={[styles.iconBox, { backgroundColor: (colors[cfg.bg] || colors.textLight) + (isDark ? '28' : '18') }]}>
                  <Text style={styles.icon}>{cfg.emoji}</Text>
                </View>
                <View style={styles.text}>
                  <Text style={[styles.title, !item.isRead && styles.titleUnread]}>{item.title}</Text>
                  <Text style={styles.body}>{item.body}</Text>
                  <Text style={styles.time}>{item.sentAt ? format(new Date(item.sentAt), 'dd MMM, hh:mm a') : ''}</Text>
                </View>
                {!item.isRead && <View style={styles.dot} />}
              </TouchableOpacity>
            </Swipeable>
          );
        }}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>??</Text>
            <Text style={styles.emptyText}>No notifications yet</Text>
            <Text style={styles.emptyHint}>Swipe left on a notification to delete it permanently</Text>
          </View>
        )}
      />
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border,
  },
  headerTitle: { flex: 1, fontSize: SIZES.lg, fontWeight: '800', color: colors.text },
  readBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.md, backgroundColor: colors.primarySoft },
  readText: { color: colors.primary, fontWeight: '700', fontSize: SIZES.xs },
  list: { padding: 16 },
  card: {
    flexDirection: 'row', backgroundColor: colors.surface, borderRadius: RADIUS.xl,
    padding: 16, marginBottom: 10, alignItems: 'flex-start', gap: 12, ...SHADOWS.sm,
  },
  cardUnread: { backgroundColor: colors.primarySoft, borderLeftWidth: 3, borderLeftColor: colors.primary },
  iconBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 22 },
  text: { flex: 1, gap: 3 },
  title: { fontSize: SIZES.base, fontWeight: '500', color: colors.text },
  titleUnread: { fontWeight: '800' },
  body: { fontSize: SIZES.sm, color: colors.textMid, lineHeight: 18 },
  time: { fontSize: SIZES.xs, color: colors.textLight },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 4 },
  deleteAction: { width: 88, marginBottom: 10, marginLeft: 8, borderRadius: RADIUS.xl, backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center', gap: 4 },
  deleteActionText: { color: '#FFFFFF', fontSize: SIZES.xs, fontWeight: '800' },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyEmoji: { fontSize: 56, marginBottom: 16 },
  emptyText: { fontSize: SIZES.base, color: colors.textLight, fontWeight: '700' },
  emptyHint: { fontSize: SIZES.xs, color: colors.textLight, marginTop: 8, textAlign: 'center' },
});
