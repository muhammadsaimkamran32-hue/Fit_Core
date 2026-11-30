const mongoose = require('mongoose');
const { LEVELS } = require('../config/constants');

// ownerType 'system' = admin ke banaye templates, 'user' = user ke apne routines
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkoutCategory', required: true, index: true },
    level: { type: String, enum: LEVELS, default: 'Beginner' },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    exercises: [
      {
        _id: false,
        exercise: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise', required: true },
        sets: { type: Number, min: 1, max: 20, default: 3 },
        reps: { type: Number, min: 1, max: 100, default: 10 },
        weight: { type: Number, min: 0, max: 1000, default: 0 }, // kg (user routines)
        notes: { type: String, trim: true, maxlength: 100, default: '' },
      },
    ],
    tags: [{ type: String, trim: true, maxlength: 20 }],
    active: { type: Boolean, default: true, index: true },
    ownerType: { type: String, enum: ['system', 'user'], default: 'system', index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    sourcePlan: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkoutPlan' }, // user routine kis admin plan se bana
    usersCount: { type: Number, default: 0 },
    lastEditedBy: { name: String, at: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WorkoutPlan', schema);