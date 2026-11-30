const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    key: { type: String, required: true, unique: true, lowercase: true, trim: true }, // duplicate check (case-insensitive)
    active: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WorkoutCategory', schema);