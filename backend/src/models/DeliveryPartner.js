const mongoose = require('mongoose');

const deliveryPartnerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    mobile: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    drivingLicenseNumber: {
      type: String,
      default: null,
      trim: true,
    },
    aadharCardNumber: {
      type: String,
      default: null,
      trim: true,
    },
    businessUnit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessUnit',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'pending_otp', 'verified', 'rejected'],
      default: 'pending',
    },
    activeGroupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryGroup',
      default: null,
    },
    fcmToken: { type: String, default: null },
    apnsToken: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DeliveryPartner', deliveryPartnerSchema);
