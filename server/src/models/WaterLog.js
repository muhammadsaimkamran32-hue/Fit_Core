const mongoose = require('mongoose');

// Ek din ke glasses (day = user ke local din ka 'YYYY-MM-DD')
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    day: { type: String, required: true },
    glasses: { type: Number, default: 0, min: 0, max: 30 },
  },
  { timestamps: true }
);
schema.index({ userId: 1, day: 1 }, { unique: true });

module.exports = mongoose.model('WaterLog', schema);