const mongoose = require('mongoose');
const { PR_KINDS } = require('../config/metrics');

// Personal best ki history (Bench Press 82.5 kg, 5K Run 24:35...). "Best" har name ka sabse acha record hota hai
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    nameKey: { type: String, required: true, lowercase: true, index: true },
    kind: { type: String, enum: Object.keys(PR_KINDS), required: true },
    value: { type: Number, required: true, min: 0 }, // time seconds mein
    date: { type: Date, required: true },
    note: { type: String, trim: true, maxlength: 100, default: '' },
  },
  { timestamps: true }
);
schema.index({ userId: 1, nameKey: 1, date: 1 });

module.exports = mongoose.model('PersonalRecord', schema);