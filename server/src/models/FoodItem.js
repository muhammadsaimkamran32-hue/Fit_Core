const mongoose = require('mongoose');
const { FOOD_UNITS } = require('../config/constants');

// Saari nutrition values "ek serving" ki hain (serving = amount + unit, e.g. 100 g, 1 piece)
const schema = new mongoose.Schema(
  {
    code: { type: String, unique: true }, // FD-0001
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'FoodCategory', required: true, index: true },
    servingAmount: { type: Number, required: true, min: 0.1, max: 5000 },
    servingUnit: { type: String, enum: FOOD_UNITS, required: true },
    kcal: { type: Number, required: true, min: 0, max: 3000 },
    protein: { type: Number, required: true, min: 0, max: 300 },
    carbs: { type: Number, required: true, min: 0, max: 500 },
    fat: { type: Number, required: true, min: 0, max: 300 },
    fibre: { type: Number, min: 0, max: 100, default: null }, // null = data missing
    notes: { type: String, trim: true, maxlength: 200, default: '' },
    active: { type: Boolean, default: true, index: true },
    lastEditedBy: { name: String, at: Date },
  },
  { timestamps: true }
);
schema.index({ name: 1 });

module.exports = mongoose.model('FoodItem', schema);