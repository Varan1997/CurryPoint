import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Alert, Platform, Modal, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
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

  const amountLabel = useMemo(() => `₹${order?.totalAmount ?? 0}`, [order?.totalAmount]);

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
        name: 'Curry4U',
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
      <Header title="Payment" subtitle="Safe & secure checkout" onBack={status === 'idle' ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={isDark ? [colors.surface, colors.surfaceAlt] : ['#1F2937', '#374151']} style={styles.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          <Text style={styles.heroKicker}>AMOUNT TO PAY</Text>
          <Text style={styles.amount}>{amountLabel}</Text>
          <Text style={styles.orderId}>Order #{String(order?._id || '').slice(-8).toUpperCase()}</Text>
        </LinearGradient>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.cardIcon}><Ionicons name="receipt-outline" size={20} color={colors.primary} /></View>
            <Text style={styles.cardTitle}>Bill details</Text>
          </View>
          <View style={styles.row}><Text style={styles.label}>Food Total</Text><Text style={styles.value}>₹{order.foodSubtotal ?? order.totalAmount}</Text></View>
          <View style={styles.divider} />
          <View style={styles.row}><Text style={styles.label}>Delivery</Text><Text style={styles.value}>Included</Text></View>
          <View style={styles.divider} />
          <View style={styles.row}><Text style={[styles.label, styles.totalLabel]}>Total payable</Text><Text style={styles.totalValue}>{amountLabel}</Text></View>
        </View>

        {process.env.NODE_ENV !== 'production' && (
          <View style={styles.testModeBanner}>
            <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
            <Text style={styles.testModeText}>Test Mode: Use UPI ID test@razorpay for testing</Text>
          </View>
        )}

        <View style={styles.securityCard}>
          <Ionicons name="shield-checkmark-outline" size={20} color={colors.success} />
          <View style={{ flex: 1 }}>
            <Text style={styles.securityTitle}>Secure payment via Razorpay</Text>
            <Text style={styles.securitySub}>Card and UPI details are handled by Razorpay and never stored on our servers.</Text>
          </View>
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
      </ScrollView>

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
  content: { padding: 20 },
  hero: { borderRadius: 28, padding: 26, alignItems: 'center', marginBottom: 18, ...SHADOWS.md },
  heroKicker: { color: '#FCA5A5', fontSize: 10, fontWeight: '800', letterSpacing: 1.2, marginBottom: 8 },
  amount: { fontSize: 48, fontWeight: '900', color: colors.white, letterSpacing: -1 },
  orderId: { fontSize: SIZES.sm, color: 'rgba(255,255,255,0.72)', marginTop: 6, fontWeight: '600' },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 18, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm, marginBottom: 14 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  cardIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: SIZES.md, fontWeight: '900', color: colors.text },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: SIZES.sm, color: colors.textMid },
  value: { fontSize: SIZES.sm, fontWeight: '700', color: colors.text },
  totalLabel: { color: colors.text, fontWeight: '900', fontSize: SIZES.base },
  totalValue: { fontSize: SIZES.xl, fontWeight: '900', color: colors.primary },
  testModeBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primarySoft, borderRadius: 14, padding: 12, marginBottom: 14 },
  testModeText: { flex: 1, color: colors.primary, fontSize: SIZES.xs, fontWeight: '600' },
  securityCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: colors.successSoft, borderRadius: 16, padding: 14, marginBottom: 10 },
  securityTitle: { fontSize: SIZES.sm, fontWeight: '800', color: colors.text },
  securitySub: { fontSize: SIZES.xs, color: colors.textMid, marginTop: 3, lineHeight: 18 },
  errorBanner: { backgroundColor: colors.error + '15', borderRadius: RADIUS.lg, padding: 14, marginVertical: 12 },
  errorText: { color: colors.error, fontSize: SIZES.base, textAlign: 'center' },
  payBtn: { marginTop: 14, marginBottom: 10 },
  checkoutModal: { flex: 1, backgroundColor: colors.background },
});
