const mongoose = require('mongoose');

const returnConfirmationSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryGroup',
      required: true,
    },
    returnedOrderIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
      },
    ],
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    foodPoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoodPoint',
      required: true,
    },
    photoUrl: {
      type: String,
      required: true,
    },
    confirmedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ReturnConfirmation', returnConfirmationSchema);
