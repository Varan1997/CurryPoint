const mongoose = require('mongoose');
const { PAYMENT_STATUS } = require('../config/constants');

const paymentSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    gatewayProvider: {
      type: String,
      enum: ['razorpay', 'cashfree'],
      required: true,
    },
    // ID created by gateway when payment order is initiated
    gatewayOrderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    // ID returned by gateway after payment completion
    gatewayPaymentId: {
      type: String,
      default: null,
    },
    amount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
    },
    gatewayFee: {
      type: Number,
      default: 0,
    },
    gatewaySignature: {
      type: String,
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    webhookReceivedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
