const mongoose = require('mongoose');
const { ORDER_STATUS, DELIVERY_CHARGE } = require('../config/constants');

const orderSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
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
    items: [
      {
        menuItem: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'MenuItem',
          required: true,
        },
        name: String,
        quantity: {
          type: Number,
          required: true,
          min: 1,
        },
        price: {
          type: Number,
          required: true,
        },
        isVeg: Boolean,
      },
    ],
    deliveryLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
      },
      addressLabel: String,
    },
    foodSubtotal: {
      type: Number,
      required: true,
    },
    deliveryCharge: {
      type: Number,
      default: DELIVERY_CHARGE,
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING_PAYMENT,
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryGroup',
      default: null,
    },
  },
  { timestamps: true }
);

orderSchema.index({ deliveryLocation: '2dsphere' });
orderSchema.index({ customerId: 1 });
orderSchema.index({ businessUnit: 1, schedule: 1, status: 1 });

module.exports = mongoose.model('Order', orderSchema);
