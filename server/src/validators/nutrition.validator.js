const mongoose = require('mongoose');
const { str } = require('../utils/sanitize');
const { FOOD_UNITS, MEALS } = require('../config/constants');

const validId = (v) => mongoose.isValidObjectId(v);
const num = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));
const inRange = (v, min, max) => { const n = num(v); return n >= min && n <= max; };
const optional = (v, min, max) => v === '' || v === null || v === undefined || inRange(v, min, max);

/* ---------------- Admin ---------------- */
exports.category = (req) => {
  const n = str(req.body?.name);
  return n.length < 2 || n.length > 40 ? { name: 'Category name must be 2 to 40 characters' } : {};
};

exports.food = (req) => {
  const b = req.body || {};
  const e = {};
  if (str(b.name).length < 2 || str(b.name).length > 80) e.name = 'Food name must be 2 to 80 characters';
  if (!validId(b.category)) e.category = 'Choose a category';
  if (!inRange(b.servingAmount, 0.1, 5000)) e.servingAmount = 'Serving size must be 0.1 to 5000';
  if (!FOOD_UNITS.includes(b.servingUnit)) e.servingUnit = 'Choose a unit';
  if (!inRange(b.kcal, 0, 3000)) e.kcal = 'Calories must be 0 to 3000';
  if (!inRange(b.protein, 0, 300)) e.protein = 'Protein must be 0 to 300 g';
  if (!inRange(b.carbs, 0, 500)) e.carbs = 'Carbs must be 0 to 500 g';
  if (!inRange(b.fat, 0, 300)) e.fat = 'Fat must be 0 to 300 g';
  if (!optional(b.fibre, 0, 100)) e.fibre = 'Fibre must be 0 to 100 g';
  if (str(b.notes).length > 200) e.notes = 'Notes are too long (max 200)';
  return e;
};

/* ---------------- User ---------------- */
exports.entry = (req) => {
  const b = req.body || {};
  const e = {};
  if (!MEALS.includes(b.meal)) e.meal = 'Choose a meal';
  const at = new Date(b.eatenAt);
  if (Number.isNaN(at.getTime())) e.eatenAt = 'Choose a valid time';
  else if (at.getTime() > Date.now() + 2 * 86400000) e.eatenAt = 'Time is too far in the future';
  if (b.foodItem) {
    if (!validId(b.foodItem)) e.foodItem = 'Choose a food';
    if (!inRange(b.quantity ?? 1, 0.25, 20)) e.quantity = 'Servings must be 0.25 to 20';
  } else {
    if (str(b.name).length < 2 || str(b.name).length > 80) e.name = 'Enter a food name';
    if (!inRange(b.kcal, 0, 5000)) e.kcal = 'Calories must be 0 to 5000';
    if (!optional(b.protein, 0, 500)) e.protein = 'Protein must be 0 to 500';
    if (!optional(b.carbs, 0, 1000)) e.carbs = 'Carbs must be 0 to 1000';
    if (!optional(b.fat, 0, 500)) e.fat = 'Fat must be 0 to 500';
  }
  return e;
};

exports.water = (req) => {
  const b = req.body || {};
  const e = {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.day || '')) e.day = 'Invalid day';
  if (!inRange(b.glasses, 0, 30)) e.glasses = 'Glasses must be 0 to 30';
  return e;
};

exports.targets = (req) => {
  const b = req.body || {};
  const e = {};
  if (!inRange(b.calories, 800, 8000)) e.calories = 'Calories must be 800 to 8000';
  if (!inRange(b.protein, 0, 500)) e.protein = 'Protein must be 0 to 500 g';
  if (!inRange(b.carbs, 0, 1000)) e.carbs = 'Carbs must be 0 to 1000 g';
  if (!inRange(b.fat, 0, 400)) e.fat = 'Fat must be 0 to 400 g';
  if (!inRange(b.water, 1, 30)) e.water = 'Water must be 1 to 30 glasses';
  return e;
};



// "Log again": purani entry ka copy naye meal/time ke saath
exports.repeat = (req) => {
  const b = req.body || {};
  const e = {};
  if (!MEALS.includes(b.meal)) e.meal = 'Choose a meal';
  if (Number.isNaN(new Date(b.eatenAt).getTime())) e.eatenAt = 'Choose a valid time';
  return e;
};

// Kisi din ke saare meals doosre din par copy
exports.copyDay = (req) => {
  const b = req.body || {};
  const e = {};
  const ok = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
  if (!ok(b.fromDay) || !ok(b.toDay)) e.fromDay = 'Invalid day';
  else if (b.fromDay === b.toDay) e.toDay = 'Choose a different day to copy from';
  return e;
};