const mongoose = require('mongoose');

const walletTransactionSchema = new mongoose.Schema(
  {
    walletId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Wallet',
      required: true,
    },
    partnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryPartner',
      required: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true, // Prevent duplicate credits per order
    },
    amount: {
      type: Number,
      required: true,
      default: 7,
    },
    type: {
      type: String,
      enum: ['credit'],
      default: 'credit',
    },
    description: {
      type: String,
      default: 'Delivery earning',
    },
    creditedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

walletTransactionSchema.index({ partnerId: 1, createdAt: -1 });

module.exports = mongoose.model('WalletTransaction', walletTransactionSchema);
