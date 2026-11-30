// Food save: user ne card/form se jo option chuna wahi save hota hai (AI khud kabhi save nahi karta)
const FoodItem = require('../models/FoodItem');
const NutritionEntry = require('../models/NutritionEntry');
const UserPreference = require('../models/UserPreference');
const { MEALS } = require('../config/constants');
const { str } = require('../utils/sanitize');
const { MEAL_HOUR, r1, fail, oid, num, optNum, todayKey, addDays, validDay, whenOn, dayTotals } = require('./coachUtil.service');

const PER100 = { kcal: [0, 900], protein: [0, 100], carbs: [0, 100], fat: [0, 100], fibre: [0, 100] };
const pretty = (m) => m[0].toUpperCase() + m.slice(1);

function resolveWhen(ctx, b, meal) {
  const day = b.date ? validDay(b.date) : todayKey(ctx.tz);
  if (day > addDays(todayKey(ctx.tz), 1)) fail('Food can only be logged for today or earlier days.');
  return { day, eatenAt: whenOn(day, ctx.tz, MEAL_HOUR[meal], b.time) };
}

const entryJson = (e) => ({ id: String(e._id), name: e.name, meal: e.meal, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, servingLabel: e.servingLabel, source: e.source, sourceRef: e.sourceRef });

/**
 * b = { source: 'database'|'online'|'custom', meal, date?, time?, quantity,
 *       database: foodId | online: sourceRef, name, per{...}, servingGrams, servingUnit | custom: servingSize, per{...}, notes }
 * Nutrition values yahan dobara calculate hoti hain (client ke total par bharosa nahi)
 */
async function saveFood(ctx, b) {
  const source = b.source;
  if (!['database', 'online', 'custom'].includes(source)) fail('Choose a food option first.');
  const meal = String(b.meal || '').toLowerCase();
  if (!MEALS.includes(meal)) fail(`meal must be one of: ${MEALS.join(', ')}`);
  const { day, eatenAt } = resolveWhen(ctx, b, meal);
  const q = num(b.quantity, 0.25, 20, 'Quantity');
  const notes = str(b.notes).slice(0, 200);
  let doc;

  if (source === 'database') {
    if (!oid(b.foodId)) fail('Invalid food.');
    const food = await FoodItem.findOne({ _id: b.foodId, active: true });
    if (!food) fail('This food is no longer in the database.');
    doc = {
      name: food.name, foodItem: food._id, category: food.category, quantity: q,
      servingLabel: q === 1 ? `${food.servingAmount} ${food.servingUnit}` : `${q} × ${food.servingAmount} ${food.servingUnit}`,
      kcal: r1(food.kcal * q), protein: r1(food.protein * q), carbs: r1(food.carbs * q), fat: r1(food.fat * q), fibre: r1((food.fibre || 0) * q),
      source, sourceRef: String(food._id),
    };
  } else if (source === 'online') {
    // online values "per 100 g/ml" hoti hain; user serving size (grams) badal sakta hai
    const name = str(b.name).slice(0, 80);
    if (!name) fail('Food name is missing.');
    const ref = str(b.sourceRef).slice(0, 80);
    if (!/^USDA FDC:\d+$/.test(ref)) fail('Online food reference is missing. Search again and pick a result.');
    const per = b.per || {};
    const kcal100 = num(per.kcal, PER100.kcal[0], PER100.kcal[1], 'Calories per 100 g');
    const p100 = optNum(per.protein, 0, 100, 'Protein per 100 g');
    const c100 = optNum(per.carbs, 0, 100, 'Carbs per 100 g');
    const f100 = optNum(per.fat, 0, 100, 'Fat per 100 g');
    const grams = num(b.servingGrams, 1, 2000, 'Serving size');
    const unit = b.servingUnit === 'ml' ? 'ml' : 'g';
    const k = (grams * q) / 100;
    doc = {
      name, quantity: q, servingLabel: q === 1 ? `${grams} ${unit}` : `${q} × ${grams} ${unit}`,
      kcal: r1(kcal100 * k), protein: r1(p100 * k), carbs: r1(c100 * k), fat: r1(f100 * k), fibre: r1(optNum(per.fibre, 0, 100, 'Fibre') * k),
      source, sourceRef: ref,
    };
    if (doc.kcal > 6000) fail('That amount is too large. Check the serving size and quantity.');
  } else {
    // custom: values user ki di hui "ek serving" ki hain
    const name = str(b.name).slice(0, 80);
    if (!name) fail('Food name is required.');
    const serving = str(b.servingSize).slice(0, 40);
    if (!serving) fail('Serving size is required.');
    const per = b.per || {};
    const kcal = num(per.kcal, 0, 5000, 'Calories');
    doc = {
      name, quantity: q, servingLabel: q === 1 ? serving : `${q} × ${serving}`,
      kcal: r1(kcal * q), protein: r1(optNum(per.protein, 0, 500, 'Protein') * q), carbs: r1(optNum(per.carbs, 0, 1000, 'Carbs') * q), fat: r1(optNum(per.fat, 0, 400, 'Fat') * q), fibre: 0,
      source,
    };
  }
  if (notes) doc.notes = notes;

  const e = await NutritionEntry.create({ ...doc, userId: ctx.userId, meal, eatenAt });
  const [total, prefs] = await Promise.all([dayTotals(ctx, day), UserPreference.forUser(ctx.userId)]);
  return {
    kind: 'nutrition',
    ids: [String(e._id)],
    entries: [entryJson(e)],
    label: `${e.name} added to ${pretty(meal)} · ${Math.round(e.kcal)} kcal`,
    summary: { kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat },
    day,
    dayTotal: total,
    calorieTarget: prefs.nutritionTargets.calories,
  };
}

// AI ke suggested meals (plan / meal pack) jo user ne review karke confirm kiye
async function saveMeals(ctx, b) {
  const list = Array.isArray(b.items) ? b.items : [];
  if (!list.length) fail('Select at least one meal item.');
  if (list.length > 15) fail('You can add up to 15 items at once.');
  const docs = list.map((it) => {
    const meal = String(it.meal || '').toLowerCase();
    if (!MEALS.includes(meal)) fail(`meal must be one of: ${MEALS.join(', ')}`);
    const { eatenAt } = resolveWhen(ctx, b, meal);
    const name = str(it.name).slice(0, 80);
    if (!name) fail('Each item needs a name.');
    return {
      userId: ctx.userId, meal, eatenAt, name, quantity: 1, servingLabel: str(it.serving).slice(0, 40) || 'Custom',
      kcal: r1(num(it.kcal, 0, 5000, `Calories for "${name}"`)), protein: r1(optNum(it.protein, 0, 500, 'Protein')), carbs: r1(optNum(it.carbs, 0, 1000, 'Carbs')), fat: r1(optNum(it.fat, 0, 400, 'Fat')), fibre: 0,
      source: 'custom', notes: 'Added from coach suggestion',
    };
  });
  const day = b.date ? validDay(b.date) : todayKey(ctx.tz);
  const created = await NutritionEntry.insertMany(docs);
  const [total, prefs] = await Promise.all([dayTotals(ctx, day), UserPreference.forUser(ctx.userId)]);
  const added = r1(created.reduce((a, x) => a + x.kcal, 0));
  return {
    kind: 'nutrition',
    ids: created.map((x) => String(x._id)),
    entries: created.map(entryJson),
    label: `${created.length} item${created.length > 1 ? 's' : ''} added · ${Math.round(added)} kcal`,
    summary: { kcal: added },
    day,
    dayTotal: total,
    calorieTarget: prefs.nutritionTargets.calories,
  };
}

module.exports = { saveFood, saveMeals };