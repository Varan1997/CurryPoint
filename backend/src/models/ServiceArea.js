const mongoose = require('mongoose');

const serviceAreaSchema = new mongoose.Schema(
  {
    businessUnit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessUnit',
      required: true,
    },
    type: {
      type: String,
      enum: ['radius', 'polygon', 'hostel_list'],
      required: true,
    },
    // For radius type (GeoJSON Point: [lng, lat]). Only set for radius areas.
    center: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
      },
    },
    radiusMeters: {
      type: Number,
      default: null,
    },
    // For polygon type
    polygon: [
      {
        lat: Number,
        lng: Number,
      },
    ],
    // For hostel_list type
    eligibleHostels: [String],
    isEnabled: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Only index docs that actually have a valid Point center (radius areas).
serviceAreaSchema.index(
  { center: '2dsphere' },
  { partialFilterExpression: { 'center.type': 'Point' } }
);

module.exports = mongoose.model('ServiceArea', serviceAreaSchema);
