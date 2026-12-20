const mongoose = require('mongoose');

const billingMetricsSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: 'billing-summary',
    },
    totalRevenue: {
      type: Number,
      required: true,
      min: 0,
    },
    totalOutstanding: {
      type: Number,
      required: true,
      min: 0,
    },
    invoiceCount: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Invoice count must be a whole number',
      },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BillingMetrics', billingMetricsSchema);
