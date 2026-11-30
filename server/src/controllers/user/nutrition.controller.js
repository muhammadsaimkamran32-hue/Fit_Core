const mongoose = require('mongoose');
const FoodItem = require('../../models/FoodItem');
const NutritionEntry = require('../../models/NutritionEntry');
const WaterLog = require('../../models/WaterLog');
const UserPreference = require('../../models/UserPreference');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str, escapeRegex } = require('../../utils/sanitize');
const { safeTz, dayRange, dayKeys } = require('../../utils/dates');
const trigger = require('../../services/trigger.service');

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
const entryJson = (e) => ({ id: String(e._id), meal: e.meal, eatenAt: e.eatenAt, name: e.name, quantity: e.quantity, servingLabel: e.servingLabel, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fibre: e.fibre, custom: !e.foodItem });
const sum = (list, k) => r1(list.reduce((a, e) => a + (e[k] || 0), 0));
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const badId = (id) => { if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Entry not found.', { code: 'NOT_FOUND' }); };
const MAX_COPY = 50;

// GET /api/nutrition/day?day=YYYY-MM-DD&tz=Asia/Karachi  -> us din ka poora nutrition snapshot
exports.day = asyncHandler(async (req, res) => {
  if (!isDay(req.query.day)) throw new ApiError(400, 'Invalid day.', { code: 'BAD_DAY' });
  const [start, end] = dayRange(req.query.day, safeTz(req.query.tz || 'UTC'));
  const [entries, water, prefs] = await Promise.all([
    NutritionEntry.find({ userId: req.user._id, eatenAt: { $gte: start, $lt: end } }).sort({ eatenAt: 1 }),
    WaterLog.findOne({ userId: req.user._id, day: req.query.day }),
    UserPreference.forUser(req.user._id),
  ]);
  const t = prefs.nutritionTargets;
  ok(res, {
    day: req.query.day,
    entries: entries.map(entryJson),
    totals: { kcal: sum(entries, 'kcal'), protein: sum(entries, 'protein'), carbs: sum(entries, 'carbs'), fat: sum(entries, 'fat'), fibre: sum(entries, 'fibre') },
    targets: { calories: t.calories, protein: t.protein, carbs: t.carbs, fat: t.fat, water: t.water },
    water: { glasses: water?.glasses || 0 },
  });
});

// GET /api/nutrition/trend?tz=  -> pichhle 7 din ki calories
exports.trend = asyncHandler(async (req, res) => {
  const tz = safeTz(req.query.tz || 'UTC');
  const [agg, prefs] = await Promise.all([
    NutritionEntry.aggregate([
      { $match: { userId: req.user._id, eatenAt: { $gte: new Date(Date.now() - 8 * 86400000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$eatenAt', timezone: tz } }, kcal: { $sum: '$kcal' } } },
    ]),
    UserPreference.forUser(req.user._id),
  ]);
  const map = Object.fromEntries(agg.map((a) => [a._id, a.kcal]));
  const days = dayKeys(7, tz).map((d) => ({ date: d, kcal: Math.round(map[d] || 0) }));
  const logged = days.filter((d) => d.kcal > 0);
  ok(res, { days, target: prefs.nutritionTargets.calories, average: logged.length ? Math.round(logged.reduce((a, d) => a + d.kcal, 0) / logged.length) : 0 });
});

// GET /api/nutrition/recent  -> haal hi ke alag-alag foods (dobara log karne ke liye)
exports.recent = asyncHandler(async (req, res) => {
  const list = await NutritionEntry.find({ userId: req.user._id }).sort({ eatenAt: -1 }).limit(60);
  const seen = new Set();
  const items = [];
  for (const e of list) {
    const key = e.foodItem ? String(e.foodItem) : `c:${e.name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(entryJson(e));
    if (items.length === 8) break;
  }
  ok(res, { items });
});

// GET /api/nutrition/foods?search=  (catalogue search, sirf enabled foods)
exports.searchFoods = asyncHandler(async (req, res) => {
  const f = { active: true };
  const s = str(req.query.search);
  if (s) f.name = new RegExp(escapeRegex(s), 'i');
  const items = await FoodItem.find(f).sort({ name: 1 }).limit(12).populate('category', 'name');
  ok(res, { items: items.map((x) => ({ id: String(x._id), name: x.name, categoryName: x.category?.name, serving: `${x.servingAmount} ${x.servingUnit}`, kcal: x.kcal, protein: x.protein, carbs: x.carbs, fat: x.fat })) });
});

// POST /api/nutrition/entries  (catalogue food ya custom quick add)
exports.createEntry = asyncHandler(async (req, res) => {
  const b = req.body;
  let doc;
  if (b.foodItem) {
    const food = await FoodItem.findOne({ _id: b.foodItem, active: true });
    if (!food) throw new ApiError(404, 'Food item not found.', { code: 'NOT_FOUND' });
    const q = Number(b.quantity || 1);
    doc = {
      name: food.name, foodItem: food._id, category: food.category, quantity: q,
      servingLabel: q === 1 ? `${food.servingAmount} ${food.servingUnit}` : `${q} × ${food.servingAmount} ${food.servingUnit}`,
      kcal: r1(food.kcal * q), protein: r1(food.protein * q), carbs: r1(food.carbs * q), fat: r1(food.fat * q), fibre: r1((food.fibre || 0) * q),
    };
  } else {
    doc = { name: str(b.name), quantity: 1, servingLabel: 'Custom', kcal: r1(b.kcal), protein: r1(b.protein), carbs: r1(b.carbs), fat: r1(b.fat), fibre: 0 };
  }
  const e = await NutritionEntry.create({ ...doc, userId: req.user._id, meal: b.meal, eatenAt: new Date(b.eatenAt) });
  trigger.nutritionChanged(req.user, b.tz); // target cross hua to notification
  ok(res, { entry: entryJson(e) }, 'Added to your log', 201);
});

// POST /api/nutrition/entries/:id/repeat  { meal, eatenAt }  -> purani entry dobara (naye meal/time ke saath)
exports.repeatEntry = asyncHandler(async (req, res) => {
  badId(req.params.id);
  const s = await NutritionEntry.findOne({ _id: req.params.id, userId: req.user._id }); // sirf apni entry
  if (!s) throw new ApiError(404, 'Entry not found.', { code: 'NOT_FOUND' });
  const e = await NutritionEntry.create({
    userId: req.user._id, meal: req.body.meal, eatenAt: new Date(req.body.eatenAt), name: s.name, foodItem: s.foodItem, category: s.category,
    quantity: s.quantity, servingLabel: s.servingLabel, kcal: s.kcal, protein: s.protein, carbs: s.carbs, fat: s.fat, fibre: s.fibre,
  });
  trigger.nutritionChanged(req.user, req.body.tz);
  ok(res, { entry: entryJson(e) }, `${s.name} added again`, 201);
});

// POST /api/nutrition/entries/copy-day  { fromDay, toDay, tz }  -> poore din ke meals copy (same time-of-day par)
exports.copyDay = asyncHandler(async (req, res) => {
  const tz = safeTz(req.body.tz || 'UTC');
  const [fs, fe] = dayRange(req.body.fromDay, tz);
  const [ts] = dayRange(req.body.toDay, tz);
  const src = await NutritionEntry.find({ userId: req.user._id, eatenAt: { $gte: fs, $lt: fe } }).sort({ eatenAt: 1 }).limit(MAX_COPY);
  if (!src.length) throw new ApiError(400, 'There are no meals on that day to copy.', { code: 'NOTHING_TO_COPY' });
  const shift = ts.getTime() - fs.getTime();
  await NutritionEntry.insertMany(src.map((s) => ({
    userId: req.user._id, meal: s.meal, eatenAt: new Date(s.eatenAt.getTime() + shift), name: s.name, foodItem: s.foodItem, category: s.category,
    quantity: s.quantity, servingLabel: s.servingLabel, kcal: s.kcal, protein: s.protein, carbs: s.carbs, fat: s.fat, fibre: s.fibre,
  })));
  trigger.nutritionChanged(req.user, tz);
  ok(res, { copied: src.length }, `${src.length} items copied`, 201);
});

// DELETE /api/nutrition/entries/:id  (sirf apni entry)
exports.deleteEntry = asyncHandler(async (req, res) => {
  badId(req.params.id);
  const e = await NutritionEntry.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!e) throw new ApiError(404, 'Entry not found.', { code: 'NOT_FOUND' });
  ok(res, null, 'Entry removed');
});

// PUT /api/nutrition/water  { day, glasses }
exports.setWater = asyncHandler(async (req, res) => {
  const w = await WaterLog.findOneAndUpdate({ userId: req.user._id, day: req.body.day }, { $set: { glasses: Math.round(Number(req.body.glasses)) } }, { upsert: true, returnDocument: 'after' });
  trigger.waterChanged(req.user, req.body.day, w.glasses); // water goal poora hua to notification
  ok(res, { water: { glasses: w.glasses } });
});

// GET/PUT /api/nutrition/targets
exports.getTargets = asyncHandler(async (req, res) => ok(res, { targets: (await UserPreference.forUser(req.user._id)).nutritionTargets }));
exports.setTargets = asyncHandler(async (req, res) => {
  const b = req.body;
  const p = await UserPreference.forUser(req.user._id);
  p.nutritionTargets = { calories: Number(b.calories), protein: Number(b.protein), carbs: Number(b.carbs), fat: Number(b.fat), water: Math.round(Number(b.water)) };
  await p.save();
  ok(res, { targets: p.nutritionTargets }, 'Targets updated');
});