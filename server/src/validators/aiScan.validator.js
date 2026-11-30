const mongoose = require('mongoose');
const { str } = require('../utils/sanitize');
const { MEALS } = require('../config/constants');

const inRange = (v, min, max) => v !== '' && v !== null && v !== undefined && Number(v) >= min && Number(v) <= max;
const optional = (v, min, max) => v === '' || v === null || v === undefined || inRange(v, min, max);
const MAX_IMAGE_CHARS = 950 * 1024; // express.json limit 1mb hai

exports.analyze = (req) => {
  const img = req.body?.image;
  if (typeof img !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(img)) return { image: 'Send a JPG, PNG or WebP image' };
  if (img.length > MAX_IMAGE_CHARS) return { image: 'Image is too large' };
  return {};
};

// Confirmed AI meal (NutritionEntry ke wahi fields: name, meal, eatenAt, kcal, protein)
exports.confirmFood = (req) => {
  const b = req.body || {};
  const e = {};
  if (str(b.name).length < 2 || str(b.name).length > 80) e.name = 'Enter a food name (2 to 80 characters)';
  if (!MEALS.includes(b.meal)) e.meal = 'Choose a meal';
  const at = new Date(b.eatenAt);
  if (Number.isNaN(at.getTime())) e.eatenAt = 'Choose a valid time';
  else if (at.getTime() > Date.now() + 2 * 86400000) e.eatenAt = 'Time is too far in the future';
  if (!inRange(b.kcal, 0, 5000)) e.kcal = 'Calories must be 0 to 5000';
  if (!optional(b.protein, 0, 500)) e.protein = 'Protein must be 0 to 500 g';
  return e;
};

// Confirmed AI workout (WorkoutSession ke wahi fields; reps notes mein jati hain)
exports.confirmWorkout = (req) => {
  const b = req.body || {};
  const e = {};
  if (str(b.name).length < 2 || str(b.name).length > 80) e.name = 'Workout name must be 2 to 80 characters';
  if (!mongoose.isValidObjectId(b.category)) e.category = 'Choose a workout type';
  if (!inRange(b.durationMin, 1, 600)) e.durationMin = 'Duration must be 1 to 600 minutes';
  if (!inRange(b.reps, 1, 2000)) e.reps = 'Reps must be 1 to 2000';
  if (!optional(b.calories, 0, 5000)) e.calories = 'Calories must be 0 to 5000';
  const d = new Date(b.date);
  if (Number.isNaN(d.getTime())) e.date = 'Choose a valid date';
  else if (d.getTime() > Date.now() + 5 * 60000) e.date = 'Start time cannot be in the future';
  if (str(b.notes).length > 200) e.notes = 'Notes are too long (max 200)';
  return e;
};// server/src/validators/aiScan.validator.js
