const mongoose = require('mongoose');
const { SCHEDULE_STATUS } = require('../config/constants');

const bookingScheduleSchema = new mongoose.Schema(
  {
    date: {
      type: String, // "YYYY-MM-DD"
      required: true,
    },
    startTime: {
      type: Date,
      required: true,
    },
    closeTime: {
      type: Date,
      required: true,
    },
    operationTime: {
      // 1 hour before delivery — when availability notification goes out
      type: Date,
      required: true,
    },
    businessUnit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessUnit',
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(SCHEDULE_STATUS),
      default: SCHEDULE_STATUS.DRAFT,
    },
    hasOpenedOnce: {
      // Once true, timing cannot be changed
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BookingSchedule', bookingScheduleSchema);
