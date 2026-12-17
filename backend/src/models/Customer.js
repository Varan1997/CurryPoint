const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, default: 'Home' },
    addressLine: { type: String, trim: true, default: '' },
    houseNumber: { type: String, trim: true, default: '' },
    landmark: { type: String, trim: true, default: '' },
    formattedAddress: { type: String, trim: true, default: '' },
    pinCode: { type: String, trim: true, default: '' },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [longitude, latitude]
    },
    businessUnit: { type: mongoose.Schema.Types.ObjectId, ref: 'BusinessUnit', default: null },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true, timestamps: true }
);

const customerSchema = new mongoose.Schema(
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
    pinCode: {
      type: String,
      trim: true,
    },
    addressLine: { type: String, trim: true, default: '' },
    houseNumber: { type: String, trim: true, default: '' },
    landmark: { type: String, trim: true, default: '' },
    formattedAddress: { type: String, trim: true, default: '' },
    registeredLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: undefined,
      },
    },
    registeredBU: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessUnit',
      default: null,
    },
    addresses: { type: [addressSchema], default: [] },
    isEligible: {
      type: Boolean,
      default: false,
    },
    fcmToken: { type: String, default: null },
    apnsToken: { type: String, default: null },
  },
  { timestamps: true }
);

customerSchema.index({ registeredLocation: '2dsphere' });

module.exports = mongoose.model('Customer', customerSchema);
