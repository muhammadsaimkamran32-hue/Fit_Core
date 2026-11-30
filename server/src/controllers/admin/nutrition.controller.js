const mongoose = require('mongoose');
const FoodCategory = require('../../models/FoodCategory');
const FoodItem = require('../../models/FoodItem');
const NutritionEntry = require('../../models/NutritionEntry');
const Counter = require('../../models/Counter');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str, escapeRegex } = require('../../utils/sanitize');
const { getPage, pageMeta } = require('../../utils/pagination');
const audit = require('../../services/audit.service');

const edited = (req) => ({ name: req.admin.name, at: new Date() });
const sameName = (n) => new RegExp(`^${escapeRegex(n)}$`, 'i');
const notFound = (what) => new ApiError(404, `${what} not found.`, { code: 'NOT_FOUND' });
const idOr404 = (id, what) => { if (!mongoose.isValidObjectId(id)) throw notFound(what); };
const numOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

// kcal aur macros mein bada farak ho to "Needs review" (Atwater: 4P + 4C + 9F, 30% se zyada farak)
const MISMATCH = { $expr: { $and: [{ $gt: ['$kcal', 20] }, { $gt: [{ $abs: { $subtract: ['$kcal', { $add: [{ $multiply: ['$protein', 4] }, { $multiply: ['$carbs', 4] }, { $multiply: ['$fat', 9] }] }] } }, { $multiply: [0.3, { $max: [1, { $add: [{ $multiply: ['$protein', 4] }, { $multiply: ['$carbs', 4] }, { $multiply: ['$fat', 9] }] }] }] }] }] } };
const needsReview = (f) => f.kcal > 20 && Math.abs(f.kcal - (4 * f.protein + 4 * f.carbs + 9 * f.fat)) > 0.3 * Math.max(1, 4 * f.protein + 4 * f.carbs + 9 * f.fat);

const foodJson = (f) => ({
  id: String(f._id), code: f.code, name: f.name, categoryId: String(f.category?._id || f.category), categoryName: f.category?.name,
  servingAmount: f.servingAmount, servingUnit: f.servingUnit, serving: `${f.servingAmount} ${f.servingUnit}`,
  kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, fibre: f.fibre, notes: f.notes, active: f.active,
  dataCheck: needsReview(f) ? 'needs-review' : 'verified', lastEditedBy: f.lastEditedBy,
});

/* ---------------- Summary ---------------- */
exports.summary = asyncHandler(async (_req, res) => {
  const [foods, off, cats, catsOff, missingFibre, review, notFull, last, byCat, logged] = await Promise.all([
    FoodItem.countDocuments(), FoodItem.countDocuments({ active: false }),
    FoodCategory.countDocuments(), FoodCategory.countDocuments({ active: false }),
    FoodItem.countDocuments({ fibre: null }), FoodItem.countDocuments(MISMATCH),
    FoodItem.countDocuments({ $or: [{ fibre: null }, MISMATCH] }),
    FoodItem.findOne().sort({ updatedAt: -1 }).select('updatedAt'),
    FoodItem.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 1 }]),
    NutritionEntry.aggregate([{ $match: { category: { $ne: null } } }, { $group: { _id: '$category', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 1 }]),
  ]);
  const [largest, mostLogged] = await Promise.all([
    byCat[0] ? FoodCategory.findById(byCat[0]._id).select('name') : null,
    logged[0] ? FoodCategory.findById(logged[0]._id).select('name') : null,
  ]);
  ok(res, {
    foods: { total: foods, disabled: off },
    categories: { total: cats, enabled: cats - catsOff, disabled: catsOff, largest: largest?.name || '-', mostLogged: mostLogged?.name || '-' },
    info: { fullData: foods - notFull, missingFibre, needsReview: review, lastUpdate: last?.updatedAt || null },
  });
});

/* ---------------- Categories ---------------- */
exports.listCategories = asyncHandler(async (_req, res) => {
  const [cats, items, logs] = await Promise.all([
    FoodCategory.find().sort({ order: 1, createdAt: 1 }),
    FoodItem.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]),
    NutritionEntry.aggregate([{ $match: { category: { $ne: null } } }, { $group: { _id: '$category', n: { $sum: 1 } } }]),
  ]);
  const it = Object.fromEntries(items.map((x) => [String(x._id), x.n]));
  const lg = Object.fromEntries(logs.map((x) => [String(x._id), x.n]));
  ok(res, { items: cats.map((c) => ({ ...c.toJSON(), id: String(c._id), items: it[String(c._id)] || 0, timesLogged: lg[String(c._id)] || 0 })) });
});

exports.createCategory = asyncHandler(async (req, res) => {
  const name = str(req.body.name);
  if (await FoodCategory.exists({ key: name.toLowerCase() })) throw new ApiError(409, 'This category already exists.', { code: 'DUPLICATE', errors: { name: 'This category already exists.' } });
  const c = await FoodCategory.create({ name, key: name.toLowerCase(), order: await FoodCategory.countDocuments() });
  await audit.log(req, { action: 'food_category_created', targetType: 'food-category', targetId: c._id, targetLabel: c.name });
  ok(res, { category: c }, 'Category created', 201);
});

exports.updateCategory = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Category');
  const c = await FoodCategory.findById(req.params.id);
  if (!c) throw notFound('Category');
  const notes = [];
  if (typeof req.body.name === 'string' && str(req.body.name) !== c.name) {
    const name = str(req.body.name);
    if (name.length < 2 || name.length > 40) throw new ApiError(422, 'Category name must be 2 to 40 characters', { code: 'VALIDATION_ERROR', errors: { name: 'Category name must be 2 to 40 characters' } });
    if (await FoodCategory.exists({ key: name.toLowerCase(), _id: { $ne: c._id } })) throw new ApiError(409, 'This category already exists.', { code: 'DUPLICATE', errors: { name: 'This category already exists.' } });
    c.name = name; c.key = name.toLowerCase(); notes.push('renamed');
  }
  if (typeof req.body.active === 'boolean' && req.body.active !== c.active) { c.active = req.body.active; notes.push(c.active ? 'enabled' : 'disabled'); }
  if (!notes.length) throw new ApiError(400, 'Nothing was changed.', { code: 'NO_CHANGE' });
  await c.save();
  await audit.log(req, { action: 'food_category_updated', targetType: 'food-category', targetId: c._id, targetLabel: c.name, meta: { changes: notes } });
  ok(res, { category: c }, 'Category updated');
});

/* ---------------- Foods ---------------- */
const foodFilter = (q) => {
  const f = {};
  if (mongoose.isValidObjectId(q.category)) f.category = q.category;
  if (q.status === 'enabled') f.active = true;
  if (q.status === 'disabled') f.active = false;
  if (q.check === 'missing-fibre') f.fibre = null;
  const and = [];
  if (q.check === 'needs-review') and.push(MISMATCH);
  if (q.check === 'verified') and.push({ $nor: [MISMATCH] });
  const s = str(q.search);
  if (s) { const rx = new RegExp(escapeRegex(s), 'i'); and.push({ $or: [{ name: rx }, { code: rx }] }); }
  if (and.length) f.$and = and;
  return f;
};

exports.listFoods = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 9);
  const f = foodFilter(req.query);
  const [items, total] = await Promise.all([
    FoodItem.find(f).sort({ createdAt: -1, name: 1 }).skip(skip).limit(limit).populate('category', 'name'),
    FoodItem.countDocuments(f),
  ]);
  ok(res, { items: items.map(foodJson), pagination: pageMeta(page, limit, total) });
});

exports.getFood = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Food item');
  const f = await FoodItem.findById(req.params.id).populate('category', 'name');
  if (!f) throw notFound('Food item');
  const timesLogged = await NutritionEntry.countDocuments({ foodItem: f._id });
  ok(res, { food: foodJson(f), stats: { timesLogged } });
});

async function foodFields(b) {
  if (!(await FoodCategory.exists({ _id: b.category }))) throw new ApiError(422, 'Choose a valid category', { code: 'VALIDATION_ERROR', errors: { category: 'Choose a valid category' } });
  return { name: str(b.name), category: b.category, servingAmount: Number(b.servingAmount), servingUnit: b.servingUnit, kcal: Number(b.kcal), protein: Number(b.protein), carbs: Number(b.carbs), fat: Number(b.fat), fibre: numOrNull(b.fibre), notes: str(b.notes) };
}

exports.createFood = asyncHandler(async (req, res) => {
  const f = await foodFields(req.body);
  if (await FoodItem.exists({ name: sameName(f.name), servingAmount: f.servingAmount, servingUnit: f.servingUnit })) throw new ApiError(409, 'This food with the same serving already exists.', { code: 'DUPLICATE', errors: { name: 'This food with the same serving already exists.' } });
  const code = `FD-${String(await Counter.next('food')).padStart(4, '0')}`;
  const food = await FoodItem.create({ ...f, code, lastEditedBy: edited(req) });
  await audit.log(req, { action: 'food_created', targetType: 'food', targetId: food._id, targetLabel: food.name });
  ok(res, { food }, 'Food item added', 201);
});

exports.updateFood = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Food item');
  const food = await FoodItem.findById(req.params.id);
  if (!food) throw notFound('Food item');
  const f = await foodFields(req.body);
  if (await FoodItem.exists({ name: sameName(f.name), servingAmount: f.servingAmount, servingUnit: f.servingUnit, _id: { $ne: food._id } })) throw new ApiError(409, 'This food with the same serving already exists.', { code: 'DUPLICATE', errors: { name: 'This food with the same serving already exists.' } });
  Object.assign(food, f, { lastEditedBy: edited(req) });
  await food.save();
  await audit.log(req, { action: 'food_updated', targetType: 'food', targetId: food._id, targetLabel: food.name });
  ok(res, { food }, 'Food item updated');
});

exports.setFoodStatus = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Food item');
  const food = await FoodItem.findById(req.params.id);
  if (!food) throw notFound('Food item');
  const active = !!req.body.active;
  if (food.active === active) throw new ApiError(400, `Food item is already ${active ? 'enabled' : 'disabled'}.`, { code: 'NO_CHANGE' });
  food.active = active; food.lastEditedBy = edited(req);
  await food.save();
  await audit.log(req, { action: active ? 'food_enabled' : 'food_disabled', targetType: 'food', targetId: food._id, targetLabel: food.name });
  ok(res, { food }, active ? 'Food item enabled' : 'Food item disabled');
});