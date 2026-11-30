// Usage: npm run seed:foods  (starter food categories + foods; dobara chalane par duplicate nahi banata)
// Values approximate hain (common reference values); admin panel se kabhi bhi edit ho sakti hain.
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const FoodCategory = require('../models/FoodCategory');
const FoodItem = require('../models/FoodItem');
const Counter = require('../models/Counter');

const CATEGORIES = ['Protein Foods', 'Fruits and Vegetables', 'Grains', 'Dairy', 'Snacks', 'Beverages', 'Oils and Fats', 'Sweets', 'Other'];
// [name, category, amount, unit, kcal, protein, carbs, fat, fibre]
const FOODS = [
  ['Grilled Chicken Breast', 'Protein Foods', 100, 'g', 165, 31, 0, 3.6, 0],
  ['Salmon Fillet', 'Protein Foods', 100, 'g', 208, 20, 0, 13, 0],
  ['Whey Protein', 'Protein Foods', 30, 'g', 120, 24, 3, 1.5, 0],
  ['Boiled Egg', 'Protein Foods', 1, 'piece', 78, 6.3, 0.6, 5.3, 0],
  ['Canned Tuna', 'Protein Foods', 100, 'g', 116, 26, 0, 0.8, 0],
  ['Tofu', 'Protein Foods', 100, 'g', 76, 8, 1.9, 4.8, 0.3],
  ['Lentils (cooked)', 'Protein Foods', 100, 'g', 116, 9, 20, 0.4, 7.9],
  ['Almonds', 'Protein Foods', 28, 'g', 164, 6, 6, 14, 3.5],
  ['Brown Rice', 'Grains', 100, 'g', 112, 2.3, 23, 0.9, 1.8],
  ['White Rice (cooked)', 'Grains', 100, 'g', 130, 2.7, 28, 0.3, 0.4],
  ['Oats', 'Grains', 40, 'g', 150, 5, 27, 2.5, 4],
  ['Whole Wheat Bread', 'Grains', 1, 'slice', 80, 4, 14, 1, 2],
  ['Roti (Chapati)', 'Grains', 1, 'piece', 120, 3, 20, 3.7, 2.5],
  ['Pasta (cooked)', 'Grains', 100, 'g', 158, 5.8, 31, 0.9, 1.8],
  ['Greek Yogurt', 'Dairy', 150, 'g', 100, 17, 6, 0.7, 0],
  ['Whole Milk', 'Dairy', 250, 'ml', 150, 8, 12, 8, 0],
  ['Cheddar Cheese', 'Dairy', 28, 'g', 113, 7, 0.4, 9, 0],
  ['Banana', 'Fruits and Vegetables', 1, 'piece', 105, 1.3, 27, 0.4, 3.1],
  ['Apple', 'Fruits and Vegetables', 1, 'piece', 95, 0.5, 25, 0.3, 4.4],
  ['Orange', 'Fruits and Vegetables', 1, 'piece', 62, 1.2, 15, 0.2, 3.1],
  ['Broccoli', 'Fruits and Vegetables', 100, 'g', 34, 2.8, 7, 0.4, 2.6],
  ['Spinach', 'Fruits and Vegetables', 100, 'g', 23, 2.9, 3.6, 0.4, 2.2],
  ['Boiled Potato', 'Fruits and Vegetables', 100, 'g', 87, 1.9, 20, 0.1, 1.8],
  ['Dates (Medjool)', 'Fruits and Vegetables', 1, 'piece', 66, 0.4, 18, 0, 1.6],
  ['Protein Bar', 'Snacks', 1, 'piece', 200, 20, 22, 6, 3],
  ['Peanut Butter', 'Snacks', 1, 'tbsp', 94, 3.6, 3.2, 8, 1],
  ['Black Coffee', 'Beverages', 250, 'ml', 2, 0.3, 0, 0, 0],
  ['Orange Juice', 'Beverages', 250, 'ml', 112, 1.7, 26, 0.5, 0.5],
  ['Olive Oil', 'Oils and Fats', 1, 'tbsp', 119, 0, 0, 13.5, 0],
  ['Butter', 'Oils and Fats', 1, 'tbsp', 102, 0.1, 0, 11.5, 0],
  ['Dark Chocolate', 'Sweets', 28, 'g', 170, 2.2, 13, 12, 3.1],
  ['Honey', 'Sweets', 1, 'tbsp', 64, 0.1, 17, 0, 0],
];

(async () => {
  await connectDB();
  const cat = {};
  for (const [i, name] of CATEGORIES.entries()) {
    cat[name] = await FoodCategory.findOneAndUpdate({ key: name.toLowerCase() }, { $setOnInsert: { name, key: name.toLowerCase(), order: i } }, { upsert: true, returnDocument: 'after' });
  }
  let added = 0;
  for (const [name, c, servingAmount, servingUnit, kcal, protein, carbs, fat, fibre] of FOODS) {
    if (await FoodItem.exists({ name, servingAmount, servingUnit })) continue;
    await FoodItem.create({ name, category: cat[c]._id, servingAmount, servingUnit, kcal, protein, carbs, fat, fibre, code: `FD-${String(await Counter.next('food')).padStart(4, '0')}` });
    added += 1;
  }
  console.log(`✅ Foods ready: ${CATEGORIES.length} categories, ${added} new foods added (${FOODS.length} in starter list)`);
  await mongoose.disconnect();
})().catch((e) => { console.error('❌ Seed failed:', e.message); process.exit(1); });