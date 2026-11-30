const mongoose = require('mongoose');
const WorkoutSession = require('../../models/WorkoutSession');
const NutritionEntry = require('../../models/NutritionEntry');
const User = require('../../models/User');
const UserPreference = require('../../models/UserPreference');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str, escapeRegex } = require('../../utils/sanitize');
const { getPage, pageMeta } = require('../../utils/pagination');
const { MEALS } = require('../../config/constants');

const RANGES = { 7: 7, 30: 30, 90: 90 };

// GET /api/search?q=&type=all|workouts|nutrition|users&category=&meal=&range=7|30|90|all&sort=recent|oldest&page=
// Workouts/nutrition mein sirf apna data; users mein sirf wo jinhon ne "public profile" on kiya hai
exports.search = asyncHandler(async (req, res) => {
  const q = str(req.query.q);
  const type = ['workouts', 'nutrition', 'users'].includes(req.query.type) ? req.query.type : 'all';
  const sort = req.query.sort === 'oldest' ? 1 : -1;
  const empty = { items: [], total: 0 };
  if (!q) return ok(res, { q, counts: { workouts: 0, nutrition: 0, users: 0, total: 0 }, workouts: empty, nutrition: empty, users: empty });

  const rx = new RegExp(escapeRegex(q), 'i');
  const since = RANGES[req.query.range] ? new Date(Date.now() - RANGES[req.query.range] * 86400000) : null;
  const wf = { userId: req.user._id, name: rx };
  if (mongoose.isValidObjectId(req.query.category)) wf.category = req.query.category;
  if (since) wf.date = { $gte: since };
  const nf = { userId: req.user._id, name: rx };
  if (MEALS.includes(req.query.meal)) nf.meal = req.query.meal;
  if (since) nf.eatenAt = { $gte: since };

  const publicIds = await UserPreference.find({ publicProfile: true, userId: { $ne: req.user._id } }).distinct('userId');
  const uf = { _id: { $in: publicIds }, role: 'user', status: 'active', $or: [{ name: rx }, { username: rx }] };

  const { page, limit, skip } = type === 'all' ? { page: 1, limit: 4, skip: 0 } : getPage(req.query, 10);
  const [wc, nc, uc] = await Promise.all([WorkoutSession.countDocuments(wf), NutritionEntry.countDocuments(nf), User.countDocuments(uf)]);
  const want = (t) => type === 'all' || type === t;
  const [w, n, u] = await Promise.all([
    want('workouts') ? WorkoutSession.find(wf).sort({ date: sort }).skip(type === 'all' ? 0 : skip).limit(limit).populate('category', 'name') : [],
    want('nutrition') ? NutritionEntry.find(nf).sort({ eatenAt: sort }).skip(type === 'all' ? 0 : skip).limit(limit) : [],
    want('users') ? User.find(uf).sort({ name: 1 }).skip(type === 'all' ? 0 : skip).limit(limit).select('name username avatarUrl') : [],
  ]);
  const meta = (total) => (type === 'all' ? undefined : pageMeta(page, limit, total));

  ok(res, {
    q, type, counts: { workouts: wc, nutrition: nc, users: uc, total: wc + nc + uc },
    workouts: { total: wc, pagination: meta(wc), items: w.map((s) => ({ id: String(s._id), name: s.name, categoryName: s.category?.name, durationMin: s.durationMin, calories: s.calories, date: s.date, status: s.status })) },
    nutrition: { total: nc, pagination: meta(nc), items: n.map((e) => ({ id: String(e._id), name: e.name, meal: e.meal, kcal: e.kcal, eatenAt: e.eatenAt })) },
    users: { total: uc, pagination: meta(uc), items: u.map((x) => ({ id: String(x._id), name: x.name, username: x.username, avatarUrl: x.avatarUrl })) },
  });
});