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
import { useRoute, useNavigation } from '@react-navigation/native';
import { orderAPI } from '../../services/api';
import { COLORS, SIZES, RADIUS } from '../../constants/theme';
import Button from '../../components/common/Button';

export default function OrderConfirmationScreen() {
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
        <ActivityIndicator size="large" color={COLORS.primary} />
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
          <View style={[styles.badge, { backgroundColor: '#dcfce7', borderColor: '#86efac' }]}>
            <Text style={[styles.badgeText, { color: '#166534' }]}>
              🟢 {order?.status || 'Confirmed'}
            </Text>
          </View>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Total Amount</Text>
          <Text style={[styles.detailValue, { color: COLORS.primary }]}>
            ₹{order?.totalAmount?.toFixed(2) || '0.00'}
          </Text>
        </View>

        {order?.deliveryCharge && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Delivery Charge</Text>
            <Text style={styles.detailValue}>₹{order.deliveryCharge.toFixed(2)}</Text>
          </View>
        )}

        {order?.discount && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Discount</Text>
            <Text style={[styles.detailValue, { color: COLORS.success }]}>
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
      <View style={[styles.card, { backgroundColor: '#f0f9ff', borderColor: '#bfdbfe' }]}>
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
          <View style={[styles.stepNumber, { backgroundColor: '#e0e7ff' }]}>
            <Text style={[styles.stepNumberText, { color: '#4f46e5' }]}>2</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle}>Being Prepared</Text>
            <Text style={styles.stepDesc}>Your meal is being prepared</Text>
          </View>
        </View>
        <View style={styles.stepConnector} />
        <View style={styles.stepRow}>
          <View style={[styles.stepNumber, { backgroundColor: '#f3e8ff' }]}>
            <Text style={[styles.stepNumberText, { color: '#9333ea' }]}>3</Text>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  successBox: {
    backgroundColor: '#dcfce7',
    borderRadius: RADIUS.lg,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#86efac',
  },
  successIcon: {
    fontSize: SIZES.xxxl * 1.5,
    marginBottom: 12,
  },
  successTitle: {
    fontSize: SIZES.xl,
    fontWeight: '800',
    color: '#166534',
    marginBottom: 4,
  },
  successSubtitle: {
    fontSize: SIZES.sm,
    color: '#16a34a',
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: {
    fontSize: SIZES.base,
    fontWeight: '700',
    color: COLORS.text,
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
    color: COLORS.textLight,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: SIZES.sm,
    color: COLORS.text,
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
    backgroundColor: COLORS.border,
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
    color: COLORS.text,
  },
  itemQty: {
    fontSize: SIZES.xs,
    color: COLORS.textLight,
    marginTop: 2,
  },
  itemPrice: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: COLORS.primary,
  },
  noItems: {
    fontSize: SIZES.sm,
    color: COLORS.textLight,
    textAlign: 'center',
    padding: 12,
  },
  addressText: {
    fontSize: SIZES.base,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  addressDetail: {
    fontSize: SIZES.sm,
    color: COLORS.textLight,
    marginBottom: 12,
    lineHeight: 18,
  },
  mapLink: {
    padding: 10,
    backgroundColor: COLORS.primary + '10',
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  mapLinkText: {
    color: COLORS.primary,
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
    backgroundColor: '#86efac',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  stepNumberText: {
    color: '#166534',
    fontWeight: '700',
    fontSize: SIZES.base,
  },
  stepTitle: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: COLORS.text,
  },
  stepDesc: {
    fontSize: SIZES.xs,
    color: COLORS.textLight,
    marginTop: 2,
  },
  stepConnector: {
    position: 'absolute',
    left: 19,
    top: 40,
    width: 2,
    height: 30,
    backgroundColor: '#bfdbfe',
  },
  buttonGroup: {
    gap: 12,
    marginBottom: 24,
  },
  secondaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: SIZES.base,
  },
  helpBox: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  helpTitle: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  helpLink: {
    fontSize: SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },
  errorText: {
    fontSize: SIZES.base,
    color: COLORS.error,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: SIZES.sm,
    color: COLORS.textLight,
    textAlign: 'center',
  },
});
