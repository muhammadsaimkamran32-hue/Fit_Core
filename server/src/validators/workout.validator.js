const mongoose = require('mongoose');
const { str } = require('../utils/sanitize');
const { MUSCLE_GROUPS, LEVELS } = require('../config/constants');

const validId = (v) => mongoose.isValidObjectId(v);

exports.category = (req) => {
  const n = str(req.body?.name);
  return n.length < 2 || n.length > 40 ? { name: 'Category name must be 2 to 40 characters' } : {};
};

exports.exercise = (req) => {
  const b = req.body || {};
  const e = {};
  if (str(b.name).length < 2 || str(b.name).length > 80) e.name = 'Exercise name must be 2 to 80 characters';
  if (!validId(b.category)) e.category = 'Choose a category';
  if (!MUSCLE_GROUPS.includes(b.muscleGroup)) e.muscleGroup = 'Choose a muscle group';
  if (str(b.equipment).length > 40) e.equipment = 'Equipment is too long (max 40)';
  if (b.difficulty && !LEVELS.includes(b.difficulty)) e.difficulty = 'Choose a difficulty';
  if (str(b.instructions).length > 1000) e.instructions = 'Instructions are too long (max 1000)';
  return e;
};

exports.plan = (req) => {
  const b = req.body || {};
  const e = {};
  if (str(b.name).length < 2 || str(b.name).length > 80) e.name = 'Plan name must be 2 to 80 characters';
  if (!validId(b.category)) e.category = 'Choose a category';
  if (!LEVELS.includes(b.level)) e.level = 'Choose a level';
  if (str(b.description).length > 500) e.description = 'Description is too long (max 500)';
  const list = b.exercises;
  if (!Array.isArray(list) || list.length < 1) e.exercises = 'Add at least one exercise';
  else if (list.length > 30) e.exercises = 'A plan can have up to 30 exercises';
  else if (list.some((x) => !validId(x.exercise) || !(Number(x.sets) >= 1 && Number(x.sets) <= 20) || !(Number(x.reps) >= 1 && Number(x.reps) <= 100))) e.exercises = 'Each exercise needs sets (1-20) and reps (1-100)';
  return e;
};




/* ---------------- User side ---------------- */
exports.routine = (req) => {
  const b = req.body || {};
  const e = {};
  if (str(b.name).length < 2 || str(b.name).length > 60) e.name = 'Routine name must be 2 to 60 characters';
  if (!validId(b.category)) e.category = 'Choose a category';
  if (b.tags && (!Array.isArray(b.tags) || b.tags.length > 8 || b.tags.some((t) => typeof t !== 'string' || t.length > 20))) e.tags = 'Up to 8 tags, 20 characters each';
  const list = b.exercises;
  if (!Array.isArray(list) || list.length < 1) e.exercises = 'Add at least one exercise';
  else if (list.length > 30) e.exercises = 'A routine can have up to 30 exercises';
  else if (list.some((x) => !validId(x.exercise) || !(Number(x.sets) >= 1 && Number(x.sets) <= 20) || !(Number(x.reps) >= 1 && Number(x.reps) <= 100) || (x.weight !== '' && x.weight != null && !(Number(x.weight) >= 0 && Number(x.weight) <= 1000)) || str(x.notes).length > 100)) e.exercises = 'Check sets (1-20), reps (1-100), weight (0-1000 kg) and notes (max 100)';
  return e;
};

exports.session = (req) => {
  const b = req.body || {};
  const e = {};
  if (str(b.name).length < 2 || str(b.name).length > 80) e.name = 'Workout name must be 2 to 80 characters';
  if (!validId(b.category)) e.category = 'Choose a workout type';
  const d = Number(b.durationMin);
  if (!(d >= 1 && d <= 600)) e.durationMin = 'Duration must be 1 to 600 minutes';
  if (b.calories !== '' && b.calories != null && !(Number(b.calories) >= 0 && Number(b.calories) <= 5000)) e.calories = 'Calories must be 0 to 5000';
  const date = new Date(b.date);
  if (Number.isNaN(date.getTime())) e.date = 'Choose a valid date';
  else if (date.getTime() > Date.now() + 365 * 86400000) e.date = 'Date is too far in the future';
  if (str(b.notes).length > 300) e.notes = 'Notes are too long (max 300)';
  return e;
};