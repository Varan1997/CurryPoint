import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { useRoute, useNavigation } from '@react-navigation/native';
import { orderAPI } from '../../services/api';
import { SIZES, RADIUS } from '../../constants/theme';
import Button from '../../components/common/Button';

export default function OrderConfirmationScreen() {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const route = useRoute();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { orderId } = route.params;

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchOrder();
  }, []);

  const fetchOrder = async () => {
    try {
      setLoading(true);
      const response = await orderAPI.get(orderId);
      setOrder(response.data?.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load order');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.subtitle, { marginTop: 16 }]}>Loading order details...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: 'center' }]}>
        <Text style={styles.errorText}>{error}</Text>
        <Button
          title="Retry"
          onPress={fetchOrder}
          style={{ marginTop: 16 }}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={styles.content}
    >
      {/* Success Header */}
      <View style={styles.successBox}>
        <Text style={styles.successIcon}>✅</Text>
        <Text style={styles.successTitle}>Payment Successful!</Text>
        <Text style={styles.successSubtitle}>Your order has been confirmed</Text>
      </View>

      {/* Order Details */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Order Details</Text>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Order ID</Text>
          <Text style={styles.detailValue}>{orderId.slice(-8).toUpperCase()}</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Status</Text>
          <View style={[styles.badge, { backgroundColor: colors.success + '15', borderColor: colors.success + '45' }]}>
            <Text style={[styles.badgeText, { color: colors.success }]}>
              🟢 {order?.status || 'Confirmed'}
            </Text>
          </View>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Total Amount</Text>
          <Text style={[styles.detailValue, { color: colors.primary }]}>
            ₹{order?.totalAmount?.toFixed(2) || '0.00'}
          </Text>
        </View>

        {order?.discount && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Discount</Text>
            <Text style={[styles.detailValue, { color: colors.success }]}>
              -₹{order.discount.toFixed(2)}
            </Text>
          </View>
        )}
      </View>

      {/* Items */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Items</Text>
        {order?.items && order.items.length > 0 ? (
          order.items.map((item, index) => (
            <View key={index}>
              <View style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemQty}>Qty: {item.quantity}</Text>
                </View>
                <Text style={styles.itemPrice}>₹{(item.price * item.quantity).toFixed(2)}</Text>
              </View>
              {index < order.items.length - 1 && <View style={styles.divider} />}
            </View>
          ))
        ) : (
          <Text style={styles.noItems}>No items in this order</Text>
        )}
      </View>

      {/* Delivery Info */}
      {order?.deliveryLocation && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Delivery Address</Text>
          <Text style={styles.addressText}>
            {order.deliveryLocation.name}
          </Text>
          <Text style={styles.addressDetail}>
            {order.deliveryLocation.address}
          </Text>
          <TouchableOpacity
            style={styles.mapLink}
            onPress={() => {
              const lat = order.deliveryLocation.coordinates?.[1];
              const lng = order.deliveryLocation.coordinates?.[0];
              if (lat && lng) {
                Linking.openURL(`https://maps.google.com/?q=${lat},${lng}`);
              }
            }}
          >
            <Text style={styles.mapLinkText}>📍 View on Map</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* What's Next */}
      <View style={[styles.card, { backgroundColor: colors.info + '10', borderColor: colors.info + '35' }]}>
        <Text style={styles.sectionTitle}>What's Next?</Text>
        <View style={styles.stepRow}>
          <View style={styles.stepNumber}>
            <Text style={styles.stepNumberText}>1</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle}>Order Confirmed</Text>
            <Text style={styles.stepDesc}>Your payment has been received</Text>
          </View>
        </View>
        <View style={styles.stepConnector} />
        <View style={styles.stepRow}>
          <View style={[styles.stepNumber, { backgroundColor: colors.info + '25' }]}>
            <Text style={[styles.stepNumberText, { color: colors.info }]}>2</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle}>Being Prepared</Text>
            <Text style={styles.stepDesc}>Your meal is being prepared</Text>
          </View>
        </View>
        <View style={styles.stepConnector} />
        <View style={styles.stepRow}>
          <View style={[styles.stepNumber, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.stepNumberText, { color: colors.primary }]}>3</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle}>On the Way</Text>
            <Text style={styles.stepDesc}>Delivery partner assigned</Text>
          </View>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.buttonGroup}>
        <Button
          title="Track Order"
          onPress={() => navigation.navigate('OrderTracking', { orderId })}
          size="full"
        />
        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => navigation.replace('MainTabs')}
        >
          <Text style={styles.secondaryBtnText}>Continue Shopping</Text>
        </TouchableOpacity>
      </View>

      {/* Help */}
      <View style={styles.helpBox}>
        <Text style={styles.helpTitle}>Need Help?</Text>
        <TouchableOpacity>
          <Text style={styles.helpLink}>📞 Contact Support</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  successBox: {
    backgroundColor: colors.success + '12',
    borderRadius: RADIUS.lg,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: colors.success + '45',
  },
  successIcon: {
    fontSize: SIZES.xxxl * 1.5,
    marginBottom: 12,
  },
  successTitle: {
    fontSize: SIZES.xl,
    fontWeight: '800',
    color: colors.success,
    marginBottom: 4,
  },
  successSubtitle: {
    fontSize: SIZES.sm,
    color: colors.success,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    fontSize: SIZES.base,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: SIZES.sm,
    color: colors.textLight,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: SIZES.sm,
    color: colors.text,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: SIZES.xs,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 12,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  itemName: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: colors.text,
  },
  itemQty: {
    fontSize: SIZES.xs,
    color: colors.textLight,
    marginTop: 2,
  },
  itemPrice: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: colors.primary,
  },
  noItems: {
    fontSize: SIZES.sm,
    color: colors.textLight,
    textAlign: 'center',
    padding: 12,
  },
  addressText: {
    fontSize: SIZES.base,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  addressDetail: {
    fontSize: SIZES.sm,
    color: colors.textLight,
    marginBottom: 12,
    lineHeight: 18,
  },
  mapLink: {
    padding: 10,
    backgroundColor: colors.primary + '10',
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  mapLinkText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: SIZES.sm,
  },
  stepRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  stepNumber: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.success + '25',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  stepNumberText: {
    color: colors.success,
    fontWeight: '700',
    fontSize: SIZES.base,
  },
  stepTitle: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: colors.text,
  },
  stepDesc: {
    fontSize: SIZES.xs,
    color: colors.textLight,
    marginTop: 2,
  },
  stepConnector: {
    position: 'absolute',
    left: 19,
    top: 40,
    width: 2,
    height: 30,
    backgroundColor: colors.border,
  },
  buttonGroup: {
    gap: 12,
    marginBottom: 24,
  },
  secondaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: SIZES.base,
  },
  helpBox: {
    backgroundColor: colors.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  helpTitle: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },
  helpLink: {
    fontSize: SIZES.sm,
    color: colors.primary,
    fontWeight: '600',
  },
  errorText: {
    fontSize: SIZES.base,
    color: colors.error,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: SIZES.sm,
    color: colors.textLight,
    textAlign: 'center',
  },
});
