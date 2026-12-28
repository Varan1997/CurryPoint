const mongoose = require('mongoose');
const { GROUP_STATUS } = require('../config/constants');

const deliveryGroupSchema = new mongoose.Schema(
  {
    businessUnit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessUnit',
      required: true,
    },
    schedule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BookingSchedule',
      required: true,
    },
    foodPoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoodPoint',
      default: null,
    },
    orderIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
      },
    ],
    orderCount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(GROUP_STATUS),
      default: GROUP_STATUS.AVAILABLE,
    },
    claimedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryPartner',
      default: null,
    },
    claimedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    isReturnedGroup: {
      type: Boolean,
      default: false,
    },
    parentGroupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryGroup',
      default: null,
    },
    deliveryArea: {
      type: String,
      default: null,
    },
    routeInfo: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    currentLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      updatedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

deliveryGroupSchema.index({ businessUnit: 1, status: 1 });
deliveryGroupSchema.index({ claimedBy: 1 });

module.exports = mongoose.model('DeliveryGroup', deliveryGroupSchema);
