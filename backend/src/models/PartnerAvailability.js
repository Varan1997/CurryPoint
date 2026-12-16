const mongoose = require('mongoose');
const { AVAILABILITY_RESPONSE } = require('../config/constants');

const partnerAvailabilitySchema = new mongoose.Schema(
  {
    partnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryPartner',
      required: true,
    },
    schedule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BookingSchedule',
      required: true,
    },
    response: {
      type: String,
      enum: Object.values(AVAILABILITY_RESPONSE),
      default: AVAILABILITY_RESPONSE.NO_RESPONSE,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

partnerAvailabilitySchema.index({ partnerId: 1, schedule: 1 }, { unique: true });

module.exports = mongoose.model('PartnerAvailability', partnerAvailabilitySchema);
