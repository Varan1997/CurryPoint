import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { useRoute, useNavigation } from '@react-navigation/native';
import { paymentAPI } from '../../services/api';
import { SIZES, RADIUS } from '../../constants/theme';
import Button from '../../components/common/Button';
import { showPopup } from '../../components/common/Popup';

export default function PaymentScreen() {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const route = useRoute();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { orderId, orderData } = route.params;

  const [loading, setLoading] = useState(false);
  const [paymentOrderData, setPaymentOrderData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    initializePayment();
  }, []);

  const initializePayment = async () => {
    try {
      setLoading(true);
      setError(null);

      // Step 1: Create payment order on backend
      const response = await paymentAPI.createOrder({ orderId });
      const data = response.data?.data;

      if (!data) {
        throw new Error('Invalid payment response');
      }

      setPaymentOrderData(data);
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Failed to initialize payment';
      setError(errorMsg);
      showPopup('Payment Error', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async () => {
    if (!paymentOrderData) return;

    try {
      setLoading(true);

      // Dev mode: Simulate payment
      if (paymentOrderData.mock) {
        await simulatePayment();
        return;
      }

      // Production: Use Razorpay
      if (Platform.OS === 'web') {
        // Web: Show Razorpay form
        await handleWebPayment();
      } else {
        // Mobile: Use Razorpay Mobile SDK
        await handleMobilePayment();
      }
    } catch (err) {
      const errorMsg = err.message || 'Payment failed';
      setError(errorMsg);
      showPopup('Payment Failed', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  // Dev mode: Simulate successful payment
  const simulatePayment = async () => {
    return new Promise((resolve) => {
      showPopup(
        '🧪 Dev Mode - Simulated Payment',
        `Amount: ₹${paymentOrderData.amount}\n\nSimulating successful payment...`,
        [
          {
            text: 'Confirm',
            onPress: async () => {
              try {
                // Send dev signature to backend
                const verifyResponse = await paymentAPI.verify({
                  gatewayOrderId: paymentOrderData.gatewayOrderId,
                  gatewayPaymentId: `pay_dev_${Date.now()}`,
                  gatewaySignature: 'dev_signature',
                  orderId,
                });

                if (verifyResponse.data?.status === 'success') {
                  showPopup('Payment Successful', 'Your order has been confirmed!', [
                    {
                      text: 'OK',
                      onPress: () => {
                        navigation.replace('OrderConfirmation', { orderId });
                      },
                    },
                  ]);
                }
                resolve();
              } catch (err) {
                showPopup('Verification Failed', err.message);
                resolve();
              }
            },
          },
          { text: 'Cancel', onPress: () => resolve(), style: 'cancel' },
        ]
      );
    });
  };

  // Web: Razorpay Checkout
  const handleWebPayment = async () => {
    if (!window.Razorpay) {
      throw new Error('Razorpay not loaded');
    }

    const razorpay = new window.Razorpay({
      key: paymentOrderData.razorpayKeyId,
      order_id: paymentOrderData.gatewayOrderId,
      amount: paymentOrderData.amountPaise,
      currency: 'INR',
      name: 'Curry4U',
      description: `Order #${orderId}`,
      customer_id: paymentOrderData.customer._id || '',
      prefill: {
        name: paymentOrderData.customer.name || '',
        contact: paymentOrderData.customer.mobile || '',
      },
      handler: async (response) => {
        try {
          // Verify payment with backend
          const verifyResponse = await paymentAPI.verify({
            gatewayOrderId: response.razorpay_order_id,
            gatewayPaymentId: response.razorpay_payment_id,
            gatewaySignature: response.razorpay_signature,
            orderId,
          });

          if (verifyResponse.data?.status === 'success') {
            showPopup('Payment Successful', 'Your order has been confirmed!', [
              {
                text: 'OK',
                onPress: () => {
                  navigation.replace('OrderConfirmation', { orderId });
                },
              },
            ]);
          }
        } catch (err) {
          showPopup('Verification Failed', err.message);
        }
      },
      modal: {
        ondismiss: () => {
          setLoading(false);
        },
      },
      theme: {
        color: colors.primary,
      },
    });

    razorpay.open();
  };

  // Mobile: Razorpay SDK
  const handleMobilePayment = async () => {
    try {
      const RazorpayCheckout = require('react-native-razorpay').default;

      const options = {
        description: `Order #${orderId}`,
        image: 'https://i.imgur.com/GCcxynG.png',
        currency: 'INR',
        key: paymentOrderData.razorpayKeyId,
        amount: paymentOrderData.amountPaise,
        order_id: paymentOrderData.gatewayOrderId,
        name: 'Curry4U',
        prefill: {
          email: 'customer@example.com',
          contact: paymentOrderData.customer.mobile || '',
          name: paymentOrderData.customer.name || '',
        },
        theme: { color: colors.primary },
      };

      RazorpayCheckout.open(options)
        .then(async (data) => {
          // Payment successful
          try {
            const verifyResponse = await paymentAPI.verify({
              gatewayOrderId: data.razorpay_order_id,
              gatewayPaymentId: data.razorpay_payment_id,
              gatewaySignature: data.razorpay_signature,
              orderId,
            });

            if (verifyResponse.data?.status === 'success') {
              showPopup('Payment Successful', 'Your order has been confirmed!', [
                {
                  text: 'OK',
                  onPress: () => {
                    navigation.replace('OrderConfirmation', { orderId });
                  },
                },
              ]);
            }
          } catch (err) {
            showPopup('Verification Failed', err.message);
          }
        })
        .catch((error) => {
          showPopup('Payment Cancelled', error.description || 'Payment was cancelled');
        });
    } catch (err) {
      throw new Error('Razorpay SDK not available. Install: npm install react-native-razorpay');
    }
  };

  if (loading && !paymentOrderData) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Initializing Payment...</Text>
      </View>
    );
  }

  if (!paymentOrderData) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>{error || 'Failed to load payment'}</Text>
        <Button
          title="Retry"
          onPress={initializePayment}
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
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>💳 Payment</Text>
        <Text style={styles.subtitle}>Complete your payment to confirm order</Text>
      </View>

      {/* Order Summary */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Order Summary</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Order ID</Text>
          <Text style={styles.value}>{orderId.slice(-8)}</Text>
        </View>
        <View style={[styles.row, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, marginTop: 12 }]}>
          <Text style={[styles.label, { fontWeight: '700', fontSize: SIZES.lg }]}>Total Amount</Text>
          <Text style={[styles.value, { fontWeight: '700', fontSize: SIZES.lg, color: colors.primary }]}>
            ₹{paymentOrderData.amount.toFixed(2)}
          </Text>
        </View>
      </View>

      {/* Customer Info */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Customer Details</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Name</Text>
          <Text style={styles.value}>{paymentOrderData.customer.name || 'N/A'}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Mobile</Text>
          <Text style={styles.value}>{paymentOrderData.customer.mobile || 'N/A'}</Text>
        </View>
      </View>

      {/* Payment Method */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Payment Method</Text>
        {paymentOrderData.mock ? (
          <View style={styles.devBadge}>
            <Text style={styles.devText}>🧪 DEV MODE - Simulated Payment</Text>
          </View>
        ) : (
          <View style={styles.gatewayBadge}>
            <Text style={styles.gatewayText}>🔒 Secure Razorpay Gateway</Text>
          </View>
        )}
      </View>

      {/* Error */}
      {error && (
        <View style={[styles.card, { backgroundColor: colors.error + '12' }]}>
          <Text style={{ color: colors.error, fontSize: SIZES.sm }}>⚠️ {error}</Text>
        </View>
      )}

      {/* Action Buttons */}
      <View style={styles.buttonGroup}>
        <Button
          title={loading ? 'Processing...' : 'Pay Now'}
          onPress={handlePayment}
          loading={loading}
          disabled={loading}
          size="full"
        />
        <TouchableOpacity
          style={[styles.secondaryBtn, { opacity: loading ? 0.5 : 1 }]}
          onPress={() => navigation.goBack()}
          disabled={loading}
        >
          <Text style={styles.secondaryBtnText}>Cancel</Text>
        </TouchableOpacity>
      </View>

      {/* Info */}
      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>🛡️ Secure Payment</Text>
        <Text style={styles.infoText}>
          Your payment is encrypted and processed securely through Razorpay.
        </Text>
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
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: SIZES.xxxl,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: SIZES.sm,
    color: colors.textLight,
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
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: SIZES.sm,
    color: colors.textLight,
    fontWeight: '500',
  },
  value: {
    fontSize: SIZES.sm,
    color: colors.text,
    fontWeight: '600',
  },
  devBadge: {
    backgroundColor: colors.warning + '12',
    borderWidth: 1,
    borderColor: colors.warning + '60',
    borderRadius: RADIUS.md,
    padding: 12,
  },
  devText: {
    color: colors.warning,
    fontWeight: '600',
    textAlign: 'center',
  },
  gatewayBadge: {
    backgroundColor: colors.info + '12',
    borderWidth: 1,
    borderColor: colors.info + '45',
    borderRadius: RADIUS.md,
    padding: 12,
  },
  gatewayText: {
    color: colors.info,
    fontWeight: '600',
    textAlign: 'center',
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
  infoBox: {
    backgroundColor: colors.success + '10',
    borderWidth: 1,
    borderColor: colors.success + '45',
    borderRadius: RADIUS.lg,
    padding: 12,
  },
  infoTitle: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: colors.success,
    marginBottom: 4,
  },
  infoText: {
    fontSize: SIZES.xs,
    color: colors.success,
    lineHeight: 16,
  },
  loadingText: {
    marginTop: 12,
    fontSize: SIZES.base,
    color: colors.textLight,
  },
  errorText: {
    fontSize: SIZES.base,
    color: colors.error,
    textAlign: 'center',
  },
});
