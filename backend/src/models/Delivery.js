const mongoose = require('mongoose');

const deliverySchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
    },
    partnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryPartner',
      required: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryGroup',
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'delivered', 'returned'],
      default: 'pending',
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    confirmedByCustomer: {
      type: Boolean,
      default: false,
    },
    proofPhotoUrl: {
      type: String,
      default: null,
    },
    gpsLat: {
      type: Number,
      default: null,
    },
    gpsLng: {
      type: Number,
      default: null,
    },
    returnReason: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Delivery', deliverySchema);
