const mongoose = require('mongoose');

const menuSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      default: '',
    },
    date: {
      type: String, // optional (legacy/daily support)
      default: '',
      trim: true,
    },
    businessUnit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessUnit',
      required: true,
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
    items: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'MenuItem',
      },
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

menuSchema.index({ businessUnit: 1, isPublished: 1, createdAt: -1 });

module.exports = mongoose.model('Menu', menuSchema);
