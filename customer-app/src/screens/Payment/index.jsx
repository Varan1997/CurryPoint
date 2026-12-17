import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Alert, Platform, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../utils/theme';
import { useDispatch } from 'react-redux';
import { paymentAPI } from '../../services/api';
import { clearCart } from '../../store/slices/cartSlice';
import { SIZES, RADIUS, SHADOWS } from '../../constants/theme';
import Header from '../../components/common/Header';
import Button from '../../components/common/Button';
import RazorpayCheckout from '../../components/common/RazorpayCheckout';

const loadRazorpayWebScript = () => new Promise((resolve) => {
  if (Platform.OS !== 'web') return resolve(false);
  if (window.Razorpay) return resolve(true);
  const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
  if (existing) {
    existing.addEventListener('load', () => resolve(true));
    existing.addEventListener('error', () => resolve(false));
    return;
  }
  const script = document.createElement('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.async = true;
  script.onload = () => resolve(true);
  script.onerror = () => resolve(false);
  document.body.appendChild(script);
});

const openRazorpayWebCheckout = async (options) => {
  const ok = await loadRazorpayWebScript();
  if (!ok || !window.Razorpay) throw new Error('Failed to load Razorpay checkout');

  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      ...options,
      modal: {
        ondismiss: () => reject(new Error('Payment cancelled')),
      },
      handler: (response) => resolve(response),
    });
    rzp.on('payment.failed', (resp) => {
      reject(new Error(resp?.error?.description || 'Payment failed'));
    });
    rzp.open();
  });
};

export default function PaymentScreen({ navigation, route }) {
  const { colors, isDark } = useTheme();
  const styles = makeStyles(colors, isDark);
  const { order } = route.params;
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | processing | success | failed
  const [checkout, setCheckout] = useState(null); // { options, resolve, reject }

  const openNativeCheckout = (options) => new Promise((resolve, reject) => {
    setCheckout({ options, resolve, reject });
  });

  const handleCheckoutResult = (result) => {
    if (!checkout) return;
    const { resolve, reject } = checkout;
    setCheckout(null);
    if (result?.type === 'success') {
      resolve(result.payload);
    } else if (result?.type === 'cancel') {
      reject(new Error('Payment cancelled'));
    } else {
      reject(new Error(result?.payload?.description || 'Payment failed'));
    }
  };

  const amountLabel = useMemo(() => `Rs ${order?.totalAmount ?? 0}`, [order?.totalAmount]);

  const handlePay = async () => {
    setLoading(true);
    setStatus('processing');
    try {
      const createRes = await paymentAPI.createOrder({ orderId: order._id });
      const { gatewayOrderId, razorpayKeyId, amount, amountPaise, currency, mock, customer } = createRes.data.data || {};

      // Dev fallback (no Razorpay keys configured on backend)
      if (mock || !razorpayKeyId) {
        if (process.env.NODE_ENV === 'production') {
          throw new Error('Payment gateway is not configured');
        }
        const verifyRes = await paymentAPI.verify({
          gatewayOrderId,
          gatewayPaymentId: `pay_dev_${Date.now()}`,
          gatewaySignature: 'dev_signature',
          orderId: order._id,
        });
        if (verifyRes.data.success) {
          setStatus('success');
          dispatch(clearCart());
          navigation.replace('OrderConfirmation', { order: verifyRes.data.data.order || order });
          return;
        }
        throw new Error(verifyRes.data?.message || 'Payment verification failed');
      }

      const options = {
        key: razorpayKeyId,
        amount: amountPaise || Math.round((amount || order.totalAmount) * 100),
        currency: currency || 'INR',
        name: 'Dinner Delivery',
        description: `Order #${String(order._id).slice(-8).toUpperCase()}`,
        order_id: gatewayOrderId,
        prefill: {
          name: customer?.name || '',
          contact: customer?.mobile || '',
        },
        theme: { color: colors.primary },
      };

      const result = Platform.OS === 'web'
        ? await openRazorpayWebCheckout(options)
        : await openNativeCheckout(options);

      const verifyRes = await paymentAPI.verify({
        gatewayOrderId,
        gatewayPaymentId: result.razorpay_payment_id,
        gatewaySignature: result.razorpay_signature,
        orderId: order._id,
      });

      if (verifyRes.data?.success) {
        setStatus('success');
        dispatch(clearCart());
        navigation.replace('OrderConfirmation', { order: verifyRes.data.data.order || order });
      } else {
        throw new Error(verifyRes.data?.message || 'Payment verification failed');
      }
    } catch (err) {
      const msg = err?.response?.data?.message || err?.description || err?.message || 'Please try again.';
      const cancelled = /cancel/i.test(msg);
      setStatus(cancelled ? 'idle' : 'failed');
      Alert.alert(cancelled ? 'Payment Cancelled' : 'Payment Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Header title="Payment" onBack={status === 'idle' ? () => navigation.goBack() : undefined} />
      <View style={[styles.content, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.card}>
          <Text style={styles.amount}>{amountLabel}</Text>
          <Text style={styles.orderId}>Order #{String(order?._id || '').slice(-8).toUpperCase()}</Text>

          <View style={styles.divider} />

          <View style={styles.row}><Text style={styles.label}>Food Total</Text><Text style={styles.value}>Rs {order.foodSubtotal}</Text></View>

          <View style={styles.divider} />

          {process.env.NODE_ENV !== 'production' && (
            <View style={styles.testModeBanner}>
              <Text style={styles.testModeText}>Test Mode: Use UPI ID test@razorpay for testing</Text>
            </View>
          )}

          <Text style={styles.payNote}>Secure payment via Razorpay</Text>
          <Text style={styles.payNote2}>Card/UPI details are handled by Razorpay and are not stored on our servers.</Text>
        </View>

        {status === 'failed' && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>Payment failed. Please try again.</Text>
          </View>
        )}

        <Button
          title={status === 'processing' ? 'Processing...' : `Pay ${amountLabel}`}
          onPress={handlePay}
          loading={loading}
          disabled={status === 'success'}
          size="full"
          style={styles.payBtn}
        />

        {status === 'idle' && (
          <Button title="Cancel" onPress={() => navigation.goBack()} variant="ghost" size="full" />
        )}
      </View>

      {checkout && (
        <Modal visible transparent animationType="slide" onRequestClose={() => handleCheckoutResult({ type: 'cancel' })}>
          <View style={styles.checkoutModal}>
            <RazorpayCheckout options={checkout.options} onResult={handleCheckoutResult} />
          </View>
        </Modal>
      )}
    </View>
  );
}

const makeStyles = (colors, isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, padding: 24 },
  card: { backgroundColor: colors.surface, borderRadius: RADIUS.xxl, padding: 28, ...SHADOWS.md, alignItems: 'center' },
  amount: { fontSize: 48, fontWeight: '800', color: colors.text, marginBottom: 4 },
  orderId: { fontSize: SIZES.sm, color: colors.textLight, marginBottom: 20 },
  divider: { width: '100%', height: 1, backgroundColor: colors.border, marginVertical: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', paddingVertical: 4 },
  label: { fontSize: SIZES.base, color: colors.textMid },
  value: { fontSize: SIZES.base, fontWeight: '600', color: colors.text },
  payNote: { fontSize: SIZES.sm, color: colors.textMid, marginTop: 16, fontWeight: '600' },
  payNote2: { fontSize: SIZES.xs, color: colors.textLight, textAlign: 'center', marginTop: 4, lineHeight: 16 },
  errorBanner: { backgroundColor: colors.error + '15', borderRadius: RADIUS.lg, padding: 14, marginVertical: 12 },
  errorText: { color: colors.error, fontSize: SIZES.base, textAlign: 'center' },
  payBtn: { marginTop: 24, marginBottom: 12 },
  checkoutModal: { flex: 1, backgroundColor: colors.background },
  testModeBanner: { backgroundColor: colors.primary + '15', borderRadius: RADIUS.lg, padding: 12, marginVertical: 12 },
  testModeText: { color: colors.primary, fontSize: SIZES.xs, textAlign: 'center', fontWeight: '600' },
});
