const mongoose = require('mongoose');
const WorkoutPlan = require('../../models/WorkoutPlan');
const trigger = require('../../services/trigger.service');
const WorkoutSession = require('../../models/WorkoutSession');
const WorkoutCategory = require('../../models/WorkoutCategory');
const Exercise = require('../../models/Exercise');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str, escapeRegex } = require('../../utils/sanitize');
const { getPage, pageMeta } = require('../../utils/pagination');

const notFound = (what) => new ApiError(404, `${what} not found.`, { code: 'NOT_FOUND' });
const badId = (id, what) => { if (!mongoose.isValidObjectId(id)) throw notFound(what); };
const MAX_ROUTINES = 50;

async function activeCategory(id) {
  if (!(await WorkoutCategory.exists({ _id: id, active: true }))) throw new ApiError(422, 'Choose a valid workout type', { code: 'VALIDATION_ERROR', errors: { category: 'Choose a valid workout type' } });
}

/* ---------- meta: dropdowns + admin templates ---------- */
exports.meta = asyncHandler(async (_req, res) => {
  const [cats, templates] = await Promise.all([
    WorkoutCategory.find({ active: true }).sort({ order: 1 }).select('name'),
    WorkoutPlan.find({ ownerType: 'system', active: true }).sort({ usersCount: -1, name: 1 }).populate('category', 'name'),
  ]);
  ok(res, {
    categories: cats.map((c) => ({ id: String(c._id), name: c.name })),
    templates: templates.map((p) => ({ id: String(p._id), name: p.name, level: p.level, description: p.description, categoryName: p.category?.name, exercisesCount: p.exercises.length })),
  });
});

exports.searchExercises = asyncHandler(async (req, res) => {
  const f = { active: true };
  const s = str(req.query.search);
  if (s) { const rx = new RegExp(escapeRegex(s), 'i'); f.$or = [{ name: rx }, { muscleGroup: rx }, { equipment: rx }]; }
  const items = await Exercise.find(f).sort({ name: 1 }).limit(12).populate('category', 'name');
  ok(res, { items: items.map((e) => ({ id: String(e._id), name: e.name, muscleGroup: e.muscleGroup, equipment: e.equipment, categoryName: e.category?.name })) });
});

/* ---------- routines (user ke apne plans) ---------- */
const routineJson = (p) => ({
  id: String(p._id), name: p.name, categoryId: String(p.category?._id || p.category), categoryName: p.category?.name, tags: p.tags,
  exercisesCount: p.exercises.length, totalSets: p.exercises.reduce((a, x) => a + x.sets, 0), updatedAt: p.updatedAt,
});

exports.listRoutines = asyncHandler(async (req, res) => {
  const items = await WorkoutPlan.find({ ownerType: 'user', ownerId: req.user._id }).sort({ updatedAt: -1 }).populate('category', 'name');
  ok(res, { items: items.map(routineJson) });
});

exports.getRoutine = asyncHandler(async (req, res) => {
  badId(req.params.id, 'Routine');
  const p = await WorkoutPlan.findOne({ _id: req.params.id, ownerType: 'user', ownerId: req.user._id }).populate('category', 'name').populate('exercises.exercise', 'name');
  if (!p) throw notFound('Routine');
  ok(res, { routine: { ...routineJson(p), exercises: p.exercises.map((x) => ({ exercise: String(x.exercise?._id), name: x.exercise?.name, sets: x.sets, reps: x.reps, weight: x.weight, notes: x.notes })) } });
});

async function routineFields(b) {
  await activeCategory(b.category);
  const ids = b.exercises.map((x) => x.exercise);
  if ((await Exercise.countDocuments({ _id: { $in: ids } })) !== new Set(ids.map(String)).size) throw new ApiError(422, 'One or more exercises no longer exist.', { code: 'VALIDATION_ERROR', errors: { exercises: 'One or more exercises no longer exist.' } });
  const tags = [...new Set((b.tags || []).map((t) => str(t).replace(/^#/, '').toLowerCase().replace(/\s+/g, '-')).filter(Boolean))].slice(0, 8);
  return {
    name: str(b.name), category: b.category, tags,
    exercises: b.exercises.map((x) => ({ exercise: x.exercise, sets: Number(x.sets), reps: Number(x.reps), weight: Number(x.weight) || 0, notes: str(x.notes) })),
  };
}

exports.createRoutine = asyncHandler(async (req, res) => {
  if ((await WorkoutPlan.countDocuments({ ownerType: 'user', ownerId: req.user._id })) >= MAX_ROUTINES) throw new ApiError(400, `You can keep up to ${MAX_ROUTINES} routines.`, { code: 'LIMIT' });
  const f = await routineFields(req.body);
  const p = await WorkoutPlan.create({ ...f, ownerType: 'user', ownerId: req.user._id });
  ok(res, { routine: { id: String(p._id) } }, 'Routine saved', 201);
});

exports.updateRoutine = asyncHandler(async (req, res) => {
  badId(req.params.id, 'Routine');
  const p = await WorkoutPlan.findOne({ _id: req.params.id, ownerType: 'user', ownerId: req.user._id }); // sirf apna routine
  if (!p) throw notFound('Routine');
  Object.assign(p, await routineFields(req.body));
  await p.save();
  ok(res, { routine: { id: String(p._id) } }, 'Routine updated');
});

exports.deleteRoutine = asyncHandler(async (req, res) => {
  badId(req.params.id, 'Routine');
  const p = await WorkoutPlan.findOneAndDelete({ _id: req.params.id, ownerType: 'user', ownerId: req.user._id });
  if (!p) throw notFound('Routine');
  if (p.sourcePlan) await WorkoutPlan.updateOne({ _id: p.sourcePlan, usersCount: { $gt: 0 } }, { $inc: { usersCount: -1 } });
  ok(res, null, 'Routine deleted');
});

// Admin template se apna routine banao (admin panel mein "Users" count badhta hai)
exports.adoptPlan = asyncHandler(async (req, res) => {
  badId(req.params.planId, 'Plan');
  const t = await WorkoutPlan.findOne({ _id: req.params.planId, ownerType: 'system', active: true });
  if (!t) throw notFound('Plan');
  if ((await WorkoutPlan.countDocuments({ ownerType: 'user', ownerId: req.user._id })) >= MAX_ROUTINES) throw new ApiError(400, `You can keep up to ${MAX_ROUTINES} routines.`, { code: 'LIMIT' });
  const p = await WorkoutPlan.create({
    name: t.name, category: t.category, level: t.level, description: t.description, ownerType: 'user', ownerId: req.user._id, sourcePlan: t._id,
    exercises: t.exercises.map((x) => ({ exercise: x.exercise, sets: x.sets, reps: x.reps })),
  });
  await WorkoutPlan.updateOne({ _id: t._id }, { $inc: { usersCount: 1 } });
  ok(res, { routine: { id: String(p._id) } }, 'Added to your routines', 201);
});

/* ---------- sessions (workout log) ---------- */
const sessionJson = (s) => ({ id: String(s._id), name: s.name, categoryId: String(s.category?._id || s.category), categoryName: s.category?.name, durationMin: s.durationMin, calories: s.calories, date: s.date, status: s.status, notes: s.notes });

exports.listSessions = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 7);
  const f = { userId: req.user._id };
  if (mongoose.isValidObjectId(req.query.category)) f.category = req.query.category;
  if (['planned', 'completed'].includes(req.query.status)) f.status = req.query.status;
  const [items, total] = await Promise.all([
    WorkoutSession.find(f).sort({ date: -1 }).skip(skip).limit(limit).populate('category', 'name'),
    WorkoutSession.countDocuments(f),
  ]);
  ok(res, { items: items.map(sessionJson), pagination: pageMeta(page, limit, total) });
});

exports.sessionSummary = asyncHandler(async (req, res) => {
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const base = { userId: req.user._id };
  const [thisMonth, total, planned] = await Promise.all([
    WorkoutSession.countDocuments({ ...base, status: 'completed', date: { $gte: monthStart } }),
    WorkoutSession.countDocuments({ ...base, status: 'completed' }),
    WorkoutSession.countDocuments({ ...base, status: 'planned' }),
  ]);
  ok(res, { thisMonth, total, planned });
});

exports.createSession = asyncHandler(async (req, res) => {
  const b = req.body;
  await activeCategory(b.category);
  const date = new Date(b.date);
  const s = await WorkoutSession.create({
    userId: req.user._id, name: str(b.name), category: b.category, durationMin: Number(b.durationMin), calories: Number(b.calories) || 0,
    date, notes: str(b.notes), status: date.getTime() > Date.now() ? 'planned' : 'completed', // future date = planned
  });
  if (s.status === 'completed') trigger.workoutLogged(req.user); // milestone / goal check
  ok(res, { session: { id: String(s._id), status: s.status } }, s.status === 'planned' ? 'Workout planned' : 'Workout saved', 201);
});

exports.completeSession = asyncHandler(async (req, res) => {
  badId(req.params.id, 'Workout');
  const s = await WorkoutSession.findOne({ _id: req.params.id, userId: req.user._id });
  if (!s) throw notFound('Workout');
  s.status = 'completed';
  if (s.date.getTime() > Date.now()) s.date = new Date(); // abhi complete kiya to aaj ki date
  await s.save();
  trigger.workoutLogged(req.user);
  ok(res, { session: { id: String(s._id), status: s.status } }, 'Marked as completed');
});

exports.deleteSession = asyncHandler(async (req, res) => {
  badId(req.params.id, 'Workout');
  const s = await WorkoutSession.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!s) throw notFound('Workout');
  ok(res, null, 'Workout deleted');
});