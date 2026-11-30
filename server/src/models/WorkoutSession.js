const mongoose = require('mongoose');

// User ka ek logged (ya planned) workout
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkoutCategory', required: true, index: true },
    routine: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkoutPlan' },
    durationMin: { type: Number, required: true, min: 1, max: 600 },
    calories: { type: Number, min: 0, max: 5000, default: 0 },
    date: { type: Date, required: true },
    status: { type: String, enum: ['planned', 'completed'], default: 'completed', index: true },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true }
);
schema.index({ userId: 1, date: -1 });

module.exports = mongoose.model('WorkoutSession', schema);