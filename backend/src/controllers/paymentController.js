const crypto = require('crypto');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Customer = require('../models/Customer');
const { ORDER_STATUS, PAYMENT_STATUS } = require('../config/constants');
const { success, error } = require('../utils/apiResponse');
const notificationService = require('../services/notificationService');

// Lazy-load Razorpay only when configured
const isRazorpayConfigured = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const isPlaceholder = (v) => !v || /XXXX/i.test(String(v)) || String(v).includes('replace_with');
  return !isPlaceholder(keyId) && !isPlaceholder(keySecret);
};

const getRazorpay = () => {
  if (!isRazorpayConfigured()) throw new Error('Razorpay not configured');
  let Razorpay;
  try {
    Razorpay = require('razorpay');
  } catch (e) {
    throw new Error('Razorpay SDK not installed on backend. Run: npm install razorpay');
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

// â”€â”€â”€ Create payment order â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.createPaymentOrder = async (req, res) => {
  try {
    const { orderId } = req.body;
    const order = await Order.findById(orderId);
    if (!order) return error(res, 'Order not found', 404);
    if (order.status !== ORDER_STATUS.PENDING_PAYMENT) {
      return error(res, 'Order is not pending payment', 400);
    }

    const customer = await Customer.findOne({ userId: req.user._id });
    if (!customer || order.customerId.toString() !== customer._id.toString()) {
      return error(res, 'Access denied', 403);
    }

    // Check no existing successful payment for this order
    const existing = await Payment.findOne({ orderId, status: PAYMENT_STATUS.SUCCESS });
    if (existing) return error(res, 'Order already paid', 409);

    let gatewayOrderId;
    if (isRazorpayConfigured()) {
      const razorpay = getRazorpay();
      const gatewayOrder = await razorpay.orders.create({
        amount: Math.round(order.totalAmount * 100), // paise
        currency: 'INR',
        receipt: orderId.toString(),
        notes: {
          orderId: orderId.toString(),
          customerId: customer._id.toString(),
        },
      });
      gatewayOrderId = gatewayOrder.id;
    } else if (process.env.NODE_ENV !== 'production') {
      // Local dev fallback when Razorpay keys are not configured.
      gatewayOrderId = `order_dev_${Date.now()}`;
    } else {
      return error(res, 'Payment gateway not configured', 500);
    }

    // orderId is unique — remove stale unpaid/failed attempts before creating a fresh one.
    await Payment.deleteMany({ orderId, status: { $ne: PAYMENT_STATUS.SUCCESS } });

    const payment = await Payment.create({
      orderId,
      customerId: customer._id,
      gatewayProvider: 'razorpay',
      gatewayOrderId,
      amount: order.totalAmount,
      status: PAYMENT_STATUS.PENDING,
    });

    return success(res, {
      gatewayOrderId,
      amount: order.totalAmount,
      amountPaise: Math.round(order.totalAmount * 100),
      currency: 'INR',
      paymentId: payment._id,
      razorpayKeyId: isRazorpayConfigured() ? process.env.RAZORPAY_KEY_ID : null,
      mock: !isRazorpayConfigured(),
      customer: {
        name: customer.name || '',
        mobile: customer.mobile || '',
      },
    });
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// â”€â”€â”€ Verify payment (client-side callback) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.verifyPayment = async (req, res) => {
  try {
    const { gatewayOrderId, gatewayPaymentId, gatewaySignature, orderId } = req.body;

    const payment = await Payment.findOne({ gatewayOrderId });
    if (!payment) return error(res, 'Payment record not found', 404);

    // Verify signature. Dev simulation is only accepted outside production.
    const isDevSimulation = process.env.NODE_ENV !== 'production' && gatewaySignature === 'dev_signature';
    if (!isDevSimulation) {
      const expectedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${gatewayOrderId}|${gatewayPaymentId}`)
        .digest('hex');

      if (expectedSignature !== gatewaySignature) {
        payment.status = PAYMENT_STATUS.FAILED;
        await payment.save();
        const failedCustomer = await Customer.findById(payment.customerId);
        if (failedCustomer) {
          await notificationService.sendToCustomer(failedCustomer, 'PAYMENT_FAILED', {
            title: 'Payment failed',
            body: 'We could not verify your payment. Please try again.',
            data: { orderId: payment.orderId?.toString() },
          });
        }
        return error(res, 'Payment verification failed', 400);
      }
    }

    // Idempotent: if already verified, don't double-confirm
    if (payment.status === PAYMENT_STATUS.SUCCESS) {
      return success(res, { payment }, 'Already verified');
    }

    const linkedOrder = await Order.findById(payment.orderId);
    if (linkedOrder?.status === ORDER_STATUS.CANCELLED) {
      return error(res, 'Order has been cancelled', 409);
    }

    payment.gatewayPaymentId = gatewayPaymentId;
    payment.gatewaySignature = gatewaySignature;
    payment.status = PAYMENT_STATUS.SUCCESS;
    payment.verifiedAt = new Date();
    await payment.save();

    // Confirm the order
    const order = await Order.findByIdAndUpdate(
      payment.orderId,
      { status: ORDER_STATUS.CONFIRMED, paymentId: payment._id },
      { new: true }
    );

    // Send notification
    const customer = await Customer.findById(payment.customerId).populate('userId');
    if (customer) {
      await notificationService.sendToCustomer(customer, 'ORDER_CONFIRMED', {
        title: 'Order Confirmed!',
        body: `Your order Rs ${order.totalAmount} has been confirmed.`,
        data: { orderId: order._id.toString() },
      });
    }

    return success(res, { payment, order }, 'Payment verified and order confirmed');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// â”€â”€â”€ Webhook (gateway server-to-server) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.webhook = async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    // app.js mounts express.raw() for this route: sign the exact raw bytes, not a re-stringified object.
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : JSON.stringify(req.body);

    const expectedSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');

    if (expectedSig !== signature) {
      return error(res, 'Invalid webhook signature', 400);
    }

    let parsedBody = req.body;
    if (Buffer.isBuffer(parsedBody)) {
      try { parsedBody = JSON.parse(parsedBody.toString('utf8')); }
      catch { return error(res, 'Invalid webhook payload', 400); }
    }
    const { event, payload } = parsedBody || {};

    if (event === 'payment.captured') {
      const razorpayOrderId = payload.payment.entity.order_id;
      const razorpayPaymentId = payload.payment.entity.id;

      const payment = await Payment.findOne({ gatewayOrderId: razorpayOrderId });
      if (payment && payment.status !== PAYMENT_STATUS.SUCCESS) {
        payment.gatewayPaymentId = razorpayPaymentId;
        payment.status = PAYMENT_STATUS.SUCCESS;
        payment.webhookReceivedAt = new Date();
        payment.verifiedAt = new Date();
        await payment.save();

        const currentOrder = await Order.findById(payment.orderId);
        if (currentOrder?.status === ORDER_STATUS.CANCELLED) {
          return res.status(200).json({ received: true, skipped: 'order_cancelled' });
        }

        const confirmedOrder = await Order.findByIdAndUpdate(payment.orderId, {
          status: ORDER_STATUS.CONFIRMED,
          paymentId: payment._id,
        }, { new: true });
        const confirmedCustomer = await Customer.findById(payment.customerId);
        if (confirmedCustomer) {
          await notificationService.sendToCustomer(confirmedCustomer, 'ORDER_CONFIRMED', {
            title: 'Order Confirmed!',
            body: `Your order Rs ${confirmedOrder?.totalAmount || 0} has been confirmed.`,
            data: { orderId: payment.orderId?.toString() },
          });
        }
      }
    }

    if (event === 'payment.failed') {
      const razorpayOrderId = payload.payment.entity.order_id;
      const payment = await Payment.findOne({ gatewayOrderId: razorpayOrderId });
      if (payment && payment.status === PAYMENT_STATUS.PENDING) {
        payment.status = PAYMENT_STATUS.FAILED;
        payment.webhookReceivedAt = new Date();
        await payment.save();
        const failedCustomer = await Customer.findById(payment.customerId);
        if (failedCustomer) {
          await notificationService.sendToCustomer(failedCustomer, 'PAYMENT_FAILED', {
            title: 'Payment failed',
            body: 'We could not verify your payment. Please try again.',
            data: { orderId: payment.orderId?.toString() },
          });
        }
      }
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// â”€â”€â”€ Admin: List all payments â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.listAll = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    const payments = await Payment.find(filter)
      .populate('orderId')
      .populate('customerId')
      .sort({ createdAt: -1 });
    return success(res, payments);
  } catch (err) {
    return error(res, err.message, 500);
  }
};





