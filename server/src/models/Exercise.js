const mongoose = require('mongoose');
const { MUSCLE_GROUPS, LEVELS } = require('../config/constants');

const schema = new mongoose.Schema(
  {
    code: { type: String, unique: true }, // EX-0001
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkoutCategory', required: true, index: true },
    muscleGroup: { type: String, enum: MUSCLE_GROUPS, required: true },
    equipment: { type: String, trim: true, maxlength: 40, default: 'Bodyweight' },
    difficulty: { type: String, enum: LEVELS, default: 'Beginner' },
    instructions: { type: String, trim: true, maxlength: 1000, default: '' },
    imageUrl: { type: String, default: '' },
    active: { type: Boolean, default: true, index: true },
    lastEditedBy: { name: String, at: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Exercise', schema);