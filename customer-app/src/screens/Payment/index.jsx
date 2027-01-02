import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Platform, Modal, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../utils/theme';
import { useDispatch } from 'react-redux';
import { paymentAPI } from '../../services/api';
import { clearCart } from '../../store/slices/cartSlice';
import { SIZES, SHADOWS } from '../../constants/theme';
import Header from '../../components/common/Header';
import Button from '../../components/common/Button';
import RazorpayCheckout from '../../components/common/RazorpayCheckout';
import { showPopup } from '../../components/common/Popup';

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

// Swiggy-style clean payment: flat amount header, hairline bill, solid teal pay CTA.
export default function PaymentScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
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
      showPopup(cancelled ? 'Payment Cancelled' : 'Payment Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Header title="Payment" subtitle="Secure checkout" onBack={status === 'idle' ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.amountHeader}>
          <Text style={styles.heroKicker}>AMOUNT TO PAY</Text>
          <Text style={styles.amount}>{amountLabel}</Text>
          <Text style={styles.orderId}>Order #{String(order?._id || '').slice(-8).toUpperCase()}</Text>
        </View>

        <View style={styles.sectionLabelWrap}><Text style={styles.sectionLabel}>BILL DETAILS</Text></View>
        <View style={styles.card}>
          <View style={styles.row}><Text style={styles.label}>Food total</Text><Text style={styles.value}>₹{order.foodSubtotal ?? order.totalAmount}</Text></View>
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

        <View style={styles.securityRow}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.success} />
          <Text style={styles.securityText}>Secure payment via Razorpay. Your card/UPI details are never stored.</Text>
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

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 0, paddingTop: 4 },
  amountHeader: { alignItems: 'center', paddingVertical: 30, marginHorizontal: 16, marginTop: 16, marginBottom: 16, backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, ...SHADOWS.sm },
  heroKicker: { color: colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 1.2, marginBottom: 8 },
  amount: { fontSize: 46, fontWeight: '900', color: colors.text, letterSpacing: -1 },
  orderId: { fontSize: SIZES.sm, color: colors.textMid, marginTop: 6, fontWeight: '700' },
  sectionLabelWrap: { paddingBottom: 8 },
  sectionLabel: { fontSize: 10, fontWeight: '900', color: colors.textLight, letterSpacing: 1 },
  card: { backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, marginHorizontal: 16, paddingHorizontal: 16, paddingVertical: 4, ...SHADOWS.sm },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  label: { fontSize: SIZES.sm, color: colors.textMid },
  value: { fontSize: SIZES.sm, fontWeight: '800', color: colors.text },
  totalLabel: { color: colors.text, fontWeight: '900', fontSize: SIZES.base },
  totalValue: { fontSize: SIZES.xl, fontWeight: '900', color: colors.primary },
  testModeBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primarySoft, padding: 12, borderRadius: 10, marginTop: 16 },
  testModeText: { flex: 1, color: colors.primary, fontSize: SIZES.xs, fontWeight: '700' },
  securityRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 18 },
  securityText: { flex: 1, fontSize: SIZES.xs, color: colors.textLight, lineHeight: 18, fontWeight: '600' },
  errorBanner: { backgroundColor: colors.errorSoft, padding: 13, borderRadius: 10, marginBottom: 10 },
  errorText: { color: colors.error, fontSize: SIZES.sm, textAlign: 'center', fontWeight: '700' },
  payBtn: { marginBottom: 10 },
  checkoutModal: { flex: 1, backgroundColor: colors.surface },
});
