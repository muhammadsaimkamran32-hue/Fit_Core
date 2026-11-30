const mongoose = require('mongoose');
const WorkoutCategory = require('../../models/WorkoutCategory');
const Exercise = require('../../models/Exercise');
const WorkoutPlan = require('../../models/WorkoutPlan');
const WorkoutSession = require('../../models/WorkoutSession');
const Counter = require('../../models/Counter');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str, escapeRegex } = require('../../utils/sanitize');
const { getPage, pageMeta } = require('../../utils/pagination');
const { removeUpload } = require('../../utils/fileHelpers');
const audit = require('../../services/audit.service');

const edited = (req) => ({ name: req.admin.name, at: new Date() });
const sameName = (name) => new RegExp(`^${escapeRegex(name)}$`, 'i');
const notFound = (what) => new ApiError(404, `${what} not found.`, { code: 'NOT_FOUND' });
const idOr404 = (id, what) => { if (!mongoose.isValidObjectId(id)) throw notFound(what); };

/* ---------------- Summary (tab header cards) ---------------- */
exports.summary = asyncHandler(async (_req, res) => {
  const sys = { ownerType: 'system' };
  const [plans, plansOff, exercises, exOff, cats, catsOff, mostUsed, byCat] = await Promise.all([
    WorkoutPlan.countDocuments(sys),
    WorkoutPlan.countDocuments({ ...sys, active: false }),
    Exercise.countDocuments(),
    Exercise.countDocuments({ active: false }),
    WorkoutCategory.countDocuments(),
    WorkoutCategory.countDocuments({ active: false }),
    WorkoutPlan.findOne({ ...sys, usersCount: { $gt: 0 } }).sort({ usersCount: -1 }).select('name'),
    Exercise.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 1 }]),
  ]);
  const largest = byCat[0] ? await WorkoutCategory.findById(byCat[0]._id).select('name') : null;
  ok(res, {
    plans: { total: plans, enabled: plans - plansOff, disabled: plansOff, mostUsed: mostUsed?.name || '-' },
    exercises: { total: exercises, disabled: exOff },
    categories: { total: cats, enabled: cats - catsOff, disabled: catsOff, largest: largest?.name || '-' },
    disabledItems: exOff + plansOff,
  });
});

/* ---------------- Categories ---------------- */
exports.listCategories = asyncHandler(async (_req, res) => {
  const [cats, exAgg, planAgg, sesAgg] = await Promise.all([
    WorkoutCategory.find().sort({ order: 1, createdAt: 1 }),
    Exercise.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]),
    WorkoutPlan.aggregate([{ $match: { ownerType: 'system' } }, { $group: { _id: '$category', n: { $sum: 1 } } }]),
    WorkoutSession.aggregate([{ $match: { status: 'completed' } }, { $group: { _id: '$category', n: { $sum: 1 } } }]),
  ]);
  const ses = Object.fromEntries(sesAgg.map((x) => [String(x._id), x.n]));
  const ex = Object.fromEntries(exAgg.map((x) => [String(x._id), x.n]));
  const pl = Object.fromEntries(planAgg.map((x) => [String(x._id), x.n]));
  ok(res, { items: cats.map((c) => ({ ...c.toJSON(), id: String(c._id), exercises: ex[String(c._id)] || 0, plans: pl[String(c._id)] || 0, loggedSessions: ses[String(c._id)] || 0 })) });
});

exports.createCategory = asyncHandler(async (req, res) => {
  const name = str(req.body.name);
  if (await WorkoutCategory.exists({ key: name.toLowerCase() })) throw new ApiError(409, 'This category already exists.', { code: 'DUPLICATE', errors: { name: 'This category already exists.' } });
  const order = await WorkoutCategory.countDocuments();
  const c = await WorkoutCategory.create({ name, key: name.toLowerCase(), order });
  await audit.log(req, { action: 'category_created', targetType: 'category', targetId: c._id, targetLabel: c.name });
  ok(res, { category: c }, 'Category created', 201);
});

// PUT /categories/:id  { name?, active? }
exports.updateCategory = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Category');
  const c = await WorkoutCategory.findById(req.params.id);
  if (!c) throw notFound('Category');
  const notes = [];
  if (typeof req.body.name === 'string' && str(req.body.name) !== c.name) {
    const name = str(req.body.name);
    if (name.length < 2 || name.length > 40) throw new ApiError(422, 'Category name must be 2 to 40 characters', { code: 'VALIDATION_ERROR', errors: { name: 'Category name must be 2 to 40 characters' } });
    if (await WorkoutCategory.exists({ key: name.toLowerCase(), _id: { $ne: c._id } })) throw new ApiError(409, 'This category already exists.', { code: 'DUPLICATE', errors: { name: 'This category already exists.' } });
    c.name = name; c.key = name.toLowerCase(); notes.push('renamed');
  }
  if (typeof req.body.active === 'boolean' && req.body.active !== c.active) { c.active = req.body.active; notes.push(c.active ? 'enabled' : 'disabled'); }
  if (!notes.length) throw new ApiError(400, 'Nothing was changed.', { code: 'NO_CHANGE' });
  await c.save();
  await audit.log(req, { action: 'category_updated', targetType: 'category', targetId: c._id, targetLabel: c.name, meta: { changes: notes } });
  ok(res, { category: c }, 'Category updated');
});

/* ---------------- Exercises ---------------- */
const exFilter = (q) => {
  const f = {};
  if (mongoose.isValidObjectId(q.category)) f.category = q.category;
  if (q.status === 'enabled') f.active = true;
  if (q.status === 'disabled') f.active = false;
  const s = str(q.search);
  if (s) { const rx = new RegExp(escapeRegex(s), 'i'); f.$or = [{ name: rx }, { equipment: rx }, { muscleGroup: rx }]; }
  return f;
};
const exJson = (e) => ({ ...e.toJSON(), id: String(e._id), categoryName: e.category?.name, categoryId: String(e.category?._id || e.category) });

exports.listExercises = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 9);
  const f = exFilter(req.query);
  const [items, total] = await Promise.all([
    Exercise.find(f).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('category', 'name'),
    Exercise.countDocuments(f),
  ]);
  ok(res, { items: items.map(exJson), pagination: pageMeta(page, limit, total) });
});

exports.getExercise = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Exercise');
  const e = await Exercise.findById(req.params.id).populate('category', 'name');
  if (!e) throw notFound('Exercise');
  const usedInPlans = await WorkoutPlan.countDocuments({ 'exercises.exercise': e._id });
  ok(res, { exercise: exJson(e), stats: { usedInPlans, timesLogged: 0 } }); // timesLogged: Step 4 ke baad real
});

async function assertCategory(id) {
  if (!(await WorkoutCategory.exists({ _id: id }))) throw new ApiError(422, 'Choose a valid category', { code: 'VALIDATION_ERROR', errors: { category: 'Choose a valid category' } });
}
const exFields = (b) => ({ name: str(b.name), category: b.category, muscleGroup: b.muscleGroup, equipment: str(b.equipment) || 'Bodyweight', difficulty: b.difficulty || 'Beginner', instructions: str(b.instructions) });

exports.createExercise = asyncHandler(async (req, res) => {
  await assertCategory(req.body.category);
  const f = exFields(req.body);
  if (await Exercise.exists({ name: sameName(f.name) })) throw new ApiError(409, 'An exercise with this name already exists.', { code: 'DUPLICATE', errors: { name: 'An exercise with this name already exists.' } });
  const code = `EX-${String(await Counter.next('exercise')).padStart(4, '0')}`;
  const e = await Exercise.create({ ...f, code, lastEditedBy: edited(req) });
  await audit.log(req, { action: 'exercise_created', targetType: 'exercise', targetId: e._id, targetLabel: e.name });
  ok(res, { exercise: e }, 'Exercise added', 201);
});

exports.updateExercise = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Exercise');
  const e = await Exercise.findById(req.params.id);
  if (!e) throw notFound('Exercise');
  await assertCategory(req.body.category);
  const f = exFields(req.body);
  if (f.name.toLowerCase() !== e.name.toLowerCase() && (await Exercise.exists({ name: sameName(f.name), _id: { $ne: e._id } }))) throw new ApiError(409, 'An exercise with this name already exists.', { code: 'DUPLICATE', errors: { name: 'An exercise with this name already exists.' } });
  Object.assign(e, f, { lastEditedBy: edited(req) });
  await e.save();
  await audit.log(req, { action: 'exercise_updated', targetType: 'exercise', targetId: e._id, targetLabel: e.name });
  ok(res, { exercise: e }, 'Exercise updated');
});

exports.setExerciseStatus = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Exercise');
  const e = await Exercise.findById(req.params.id);
  if (!e) throw notFound('Exercise');
  const active = !!req.body.active;
  if (e.active === active) throw new ApiError(400, `Exercise is already ${active ? 'enabled' : 'disabled'}.`, { code: 'NO_CHANGE' });
  e.active = active; e.lastEditedBy = edited(req);
  await e.save();
  await audit.log(req, { action: active ? 'exercise_enabled' : 'exercise_disabled', targetType: 'exercise', targetId: e._id, targetLabel: e.name });
  ok(res, { exercise: e }, active ? 'Exercise enabled' : 'Exercise disabled');
});

exports.uploadExerciseImage = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Exercise');
  const e = await Exercise.findById(req.params.id);
  if (!e) { if (req.file) removeUpload(`/uploads/exercises/${req.file.filename}`); throw notFound('Exercise'); }
  if (!req.file) throw new ApiError(400, 'Please choose a PNG or JPG image.', { code: 'NO_FILE' });
  removeUpload(e.imageUrl); // purani image disk se delete
  e.imageUrl = `/uploads/exercises/${req.file.filename}`; e.lastEditedBy = edited(req);
  await e.save();
  await audit.log(req, { action: 'exercise_updated', targetType: 'exercise', targetId: e._id, targetLabel: e.name, meta: { changes: ['image'] } });
  ok(res, { exercise: e }, 'Image updated');
});

/* ---------------- Plans (admin templates) ---------------- */
const planFilter = (q) => {
  const f = { ownerType: 'system' };
  if (mongoose.isValidObjectId(q.category)) f.category = q.category;
  if (q.status === 'enabled') f.active = true;
  if (q.status === 'disabled') f.active = false;
  const s = str(q.search);
  if (s) f.name = new RegExp(escapeRegex(s), 'i');
  return f;
};
const planJson = (p) => ({ ...p.toJSON(), id: String(p._id), categoryName: p.category?.name, categoryId: String(p.category?._id || p.category), exercisesCount: p.exercises.length });

exports.listPlans = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 8);
  const f = planFilter(req.query);
  const [items, total] = await Promise.all([
    WorkoutPlan.find(f).sort({ usersCount: -1, createdAt: -1 }).skip(skip).limit(limit).populate('category', 'name'),
    WorkoutPlan.countDocuments(f),
  ]);
  ok(res, { items: items.map(planJson), pagination: pageMeta(page, limit, total) });
});

exports.getPlan = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Plan');
  const p = await WorkoutPlan.findOne({ _id: req.params.id, ownerType: 'system' }).populate('category', 'name').populate('exercises.exercise', 'name code muscleGroup active');
  if (!p) throw notFound('Plan');
  const json = planJson(p);
  json.exercises = p.exercises.map((x) => ({ exercise: String(x.exercise?._id), name: x.exercise?.name, muscleGroup: x.exercise?.muscleGroup, active: x.exercise?.active, sets: x.sets, reps: x.reps }));
  ok(res, { plan: json });
});

async function planFields(b) {
  await assertCategory(b.category);
  const ids = b.exercises.map((x) => x.exercise);
  const found = await Exercise.countDocuments({ _id: { $in: ids } });
  if (found !== new Set(ids.map(String)).size) throw new ApiError(422, 'One or more exercises no longer exist.', { code: 'VALIDATION_ERROR', errors: { exercises: 'One or more exercises no longer exist.' } });
  return { name: str(b.name), category: b.category, level: b.level, description: str(b.description), exercises: b.exercises.map((x) => ({ exercise: x.exercise, sets: Number(x.sets), reps: Number(x.reps) })) };
}

exports.createPlan = asyncHandler(async (req, res) => {
  const f = await planFields(req.body);
  if (await WorkoutPlan.exists({ ownerType: 'system', name: sameName(f.name) })) throw new ApiError(409, 'A plan with this name already exists.', { code: 'DUPLICATE', errors: { name: 'A plan with this name already exists.' } });
  const p = await WorkoutPlan.create({ ...f, ownerType: 'system', lastEditedBy: edited(req) });
  await audit.log(req, { action: 'plan_created', targetType: 'plan', targetId: p._id, targetLabel: p.name });
  ok(res, { plan: p }, 'Plan created', 201);
});

exports.updatePlan = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Plan');
  const p = await WorkoutPlan.findOne({ _id: req.params.id, ownerType: 'system' });
  if (!p) throw notFound('Plan');
  const f = await planFields(req.body);
  if (f.name.toLowerCase() !== p.name.toLowerCase() && (await WorkoutPlan.exists({ ownerType: 'system', name: sameName(f.name), _id: { $ne: p._id } }))) throw new ApiError(409, 'A plan with this name already exists.', { code: 'DUPLICATE', errors: { name: 'A plan with this name already exists.' } });
  Object.assign(p, f, { lastEditedBy: edited(req) });
  await p.save();
  await audit.log(req, { action: 'plan_updated', targetType: 'plan', targetId: p._id, targetLabel: p.name });
  ok(res, { plan: p }, 'Plan updated');
});

exports.setPlanStatus = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Plan');
  const p = await WorkoutPlan.findOne({ _id: req.params.id, ownerType: 'system' });
  if (!p) throw notFound('Plan');
  const active = !!req.body.active;
  if (p.active === active) throw new ApiError(400, `Plan is already ${active ? 'enabled' : 'disabled'}.`, { code: 'NO_CHANGE' });
  p.active = active; p.lastEditedBy = edited(req);
  await p.save();
  await audit.log(req, { action: active ? 'plan_enabled' : 'plan_disabled', targetType: 'plan', targetId: p._id, targetLabel: p.name });
  ok(res, { plan: p }, active ? 'Plan enabled' : 'Plan disabled');
});