import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { groupAPI } from '../../services/api';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import { useTheme } from '../../utils/theme';
import { Ionicons } from '@expo/vector-icons';

export default function GroupDetailsScreen({ route, navigation }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { groupId } = route.params;
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    loadGroupDetails();
  }, [groupId]);

  const loadGroupDetails = async () => {
    setLoading(true);
    try {
      const response = await groupAPI.get(groupId);
      setGroup(response.data.data);
    } catch (err) {
      console.warn('Load group details failed:', err?.message || err);
      navigation.goBack();
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!group) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>Group not found</Text>
      </View>
    );
  }

  const calculateTotalAmount = () => {
    return group.orderIds?.reduce((sum, order) => sum + (order.totalAmount || 0), 0) || 0;
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Group Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Group Summary Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.label}>Group ID</Text>
            <Text style={styles.value}>{groupId.slice(-6).toUpperCase()}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.label}>Orders</Text>
            <Text style={styles.valueLarge}>{group.orderCount}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.label}>Total Value</Text>
            <Text style={styles.valueLarge}>₹{calculateTotalAmount()}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.label}>Status</Text>
            <View style={[styles.statusBadge, styles[`status_${group.status}`]]}>
              <Text style={styles.statusBadgeText}>{group.status.toUpperCase()}</Text>
            </View>
          </View>
        </View>

        {/* Orders List */}
        <View style={styles.ordersSection}>
          <Text style={styles.sectionTitle}>Orders in Group</Text>
          
          {group.orderIds && group.orderIds.length > 0 ? (
            group.orderIds.map((order, index) => (
              <View key={order._id || index} style={styles.orderCard}>
                <View style={styles.orderHeader}>
                  <Text style={styles.orderNumber}>Order #{index + 1}</Text>
                  <Text style={styles.orderAmount}>₹{order.totalAmount}</Text>
                </View>
                
                <View style={styles.orderDetails}>
                  <View style={styles.detailRow}>
                    <Ionicons name="person-outline" size={14} color={colors.textMid} />
                    <Text style={styles.detailText}>{order.customerId?.name || 'Unknown'}</Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Ionicons name="list-outline" size={14} color={colors.textMid} />
                    <Text style={styles.detailText}>{order.items?.length || 0} items</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Ionicons name="location-outline" size={14} color={colors.textMid} />
                    <Text style={styles.detailText} numberOfLines={1}>
                      {order.deliveryLocation?.addressLabel || 'Delivery Location'}
                    </Text>
                  </View>
                </View>

                <View style={styles.itemsList}>
                  {order.items?.map((item, idx) => (
                    <Text key={idx} style={styles.itemText}>
                      • {item.name} x{item.quantity}
                    </Text>
                  ))}
                </View>

                <View style={styles.orderStatus}>
                  <Text style={[styles.statusText, { color: colors.textMid }]}>
                    Status: <Text style={{ color: colors.primary, fontWeight: '700' }}>{order.status || 'pending'}</Text>
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.noOrdersText}>No orders in this group</Text>
          )}
        </View>

        <View style={{ height: insets.bottom + 20 }} />
      </ScrollView>

      {/* Action Button */}
      {['available', 'claimed', 'in_progress', 'returned_available'].includes(group.status) && (
        <View style={[styles.actionBar, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => {
              console.log('[GroupDetails] Start -> Map', group?._id, group?.status);
              navigation.navigate('MainTabs', { screen: 'Map', params: { group } });
            }}
          >
            <Ionicons name="navigate" size={18} color={colors.white} style={{ marginRight: 8 }} />
            <Text style={styles.primaryBtnText}>{group.status === 'available' ? 'Start Delivering' : 'Start'}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EAEFF7',
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: '#CFC6E6',
    ...SHADOWS.sm,
  },
  headerTitle: {
    fontSize: SIZES.lg,
    fontWeight: '900',
    color: colors.text,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#CFC6E6',
    ...SHADOWS.sm,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: RADIUS.xl,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: '#CFC6E6',
    ...SHADOWS.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  label: {
    fontSize: SIZES.sm,
    color: colors.textMid,
    fontWeight: '500',
  },
  value: {
    fontSize: SIZES.base,
    fontWeight: '700',
    color: colors.text,
  },
  valueLarge: {
    fontSize: SIZES.lg,
    fontWeight: '800',
    color: colors.primary,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.lg,
    backgroundColor: `${colors.primary}20`,
  },
  status_available: {
    backgroundColor: `${colors.success}20`,
  },
  status_claimed: {
    backgroundColor: `${colors.primary}20`,
  },
  status_in_progress: {
    backgroundColor: `${colors.primary}20`,
  },
  status_completed: {
    backgroundColor: `${colors.success}20`,
  },
  status_returned_available: {
    backgroundColor: `${colors.warning}20`,
  },
  statusBadgeText: {
    fontWeight: '700',
    fontSize: SIZES.xs,
    color: colors.primary,
  },
  ordersSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: SIZES.lg,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 12,
  },
  orderCard: {
    backgroundColor: colors.surface,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#CFC6E6',
    ...SHADOWS.md,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  orderNumber: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: colors.text,
  },
  orderAmount: {
    fontSize: SIZES.base,
    fontWeight: '800',
    color: colors.primary,
  },
  orderDetails: {
    marginBottom: 10,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  detailText: {
    fontSize: SIZES.sm,
    color: colors.textMid,
    flex: 1,
  },
  itemsList: {
    backgroundColor: `${colors.primary}10`,
    borderRadius: RADIUS.md,
    padding: 10,
    marginBottom: 10,
  },
  itemText: {
    fontSize: SIZES.xs,
    color: colors.text,
    marginBottom: 4,
  },
  orderStatus: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statusText: {
    fontSize: SIZES.xs,
  },
  noOrdersText: {
    textAlign: 'center',
    color: colors.textMid,
    paddingVertical: 20,
  },
  actionBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#CFC6E6',
    backgroundColor: colors.surface,
    ...SHADOWS.sm,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: RADIUS.xl,
    paddingVertical: 14,
    alignItems: 'center',
    ...SHADOWS.md,
  },
  primaryBtnText: {
    color: colors.white,
    fontWeight: '800',
    fontSize: SIZES.base,
  },
  errorText: {
    fontSize: SIZES.lg,
    color: colors.textMid,
  },
});

