const mongoose = require('mongoose');
const { MEALS } = require('../config/constants');

// User ka ek logged food. Values us waqt ki snapshot hain (baad mein admin food badle to purana log nahi badalta)
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    meal: { type: String, enum: MEALS, required: true },
    eatenAt: { type: Date, required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    foodItem: { type: mongoose.Schema.Types.ObjectId, ref: 'FoodItem', index: true }, // custom entry mein nahi hota
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'FoodCategory', index: true },
    quantity: { type: Number, default: 1, min: 0.25, max: 20 }, // kitni servings
    servingLabel: { type: String, default: '' }, // "1.5 x 100 g"
    kcal: { type: Number, required: true, min: 0 },
    protein: { type: Number, default: 0, min: 0 },
    carbs: { type: Number, default: 0, min: 0 },
    fat: { type: Number, default: 0, min: 0 },
    fibre: { type: Number, default: 0, min: 0 },
    // NAYA: nutrition ka source. Purani entries mein ye fields nahi hote (UI unhe 'database/custom' maan sakti hai)
    source: { type: String, enum: ['database', 'online', 'custom'], default: undefined },
    sourceRef: { type: String, trim: true, maxlength: 80, default: undefined }, // jaise "USDA FDC:170379"
    notes: { type: String, trim: true, maxlength: 200, default: undefined },
  },
  { timestamps: true }
);
schema.index({ userId: 1, eatenAt: -1 });

module.exports = mongoose.model('NutritionEntry', schema);