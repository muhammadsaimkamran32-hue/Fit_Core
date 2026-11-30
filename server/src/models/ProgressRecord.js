const mongoose = require('mongoose');
const { METRICS } = require('../config/metrics');

// Ek progress entry: weight / body fat / measurement / distance
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    metric: { type: String, enum: Object.keys(METRICS), required: true },
    value: { type: Number, required: true },
    date: { type: Date, required: true },
    note: { type: String, trim: true, maxlength: 100, default: '' },
  },
  { timestamps: true }
);
schema.index({ userId: 1, metric: 1, date: -1 });

module.exports = mongoose.model('ProgressRecord', schema);