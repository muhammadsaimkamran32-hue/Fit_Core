const mongoose = require('mongoose');
const { METRICS, PR_KINDS, GOAL_TYPES } = require('../config/metrics');

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: GOAL_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    metric: { type: String, enum: Object.keys(METRICS) }, // weight / measurement goals
    prName: { type: String, trim: true, maxlength: 40 }, // performance goals
    prKind: { type: String, enum: Object.keys(PR_KINDS) },
    startValue: { type: Number, default: 0 },
    targetValue: { type: Number, required: true },
    currentValue: { type: Number, default: 0 },
    percent: { type: Number, default: 0, min: 0, max: 100 },
    deadline: { type: Date },
    status: { type: String, enum: ['active', 'achieved'], default: 'active', index: true },
    achievedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Goal', schema);