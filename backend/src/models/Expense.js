const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
  {
    date: {
      type: String, // "YYYY-MM-DD"
      required: true,
    },
    category: {
      type: String,
      enum: [
        'ingredients',
        'gas',
        'electricity',
        'packaging',
        'labour',
        'partner_payouts',
        'hosting',
        'maps',
        'turn',
        'payment_fees',
        'other',
      ],
      required: true,
    },
    description: {
      type: String,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    enteredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

expenseSchema.index({ date: 1 });

module.exports = mongoose.model('Expense', expenseSchema);
