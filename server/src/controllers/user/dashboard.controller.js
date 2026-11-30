const WorkoutSession = require('../../models/WorkoutSession');
const NutritionEntry = require('../../models/NutritionEntry');
const UserPreference = require('../../models/UserPreference');
const ProgressRecord = require('../../models/ProgressRecord');
const Goal = require('../../models/Goal');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { safeTz, dayKeys, dayRange } = require('../../utils/dates');
const goalService = require('../../services/goal.service');

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

// GET /api/dashboard/summary?tz=Asia/Karachi  (sirf logged-in user ka apna data)
exports.summary = asyncHandler(async (req, res) => {
  const tz = safeTz(req.query.tz || 'UTC');
  const since = new Date(Date.now() - 8 * 86400000);
  const base = { userId: req.user._id };
  const today = dayKeys(1, tz)[0];
  const [start, end] = dayRange(today, tz);
  await goalService.evaluate(req.user._id); // goals ka taza progress

  const [agg, recent, meals, prefs, weights, waist, activeGoals, goalCounts, weightGoal] = await Promise.all([
    WorkoutSession.aggregate([
      { $match: { ...base, status: 'completed', date: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$date', timezone: tz } }, minutes: { $sum: '$durationMin' }, count: { $sum: 1 } } },
    ]),
    WorkoutSession.find(base).sort({ date: -1 }).limit(4).populate('category', 'name'),
    NutritionEntry.find({ ...base, eatenAt: { $gte: start, $lt: end } }).sort({ eatenAt: 1 }),
    UserPreference.forUser(req.user._id),
    ProgressRecord.find({ ...base, metric: 'weight', date: { $gte: new Date(Date.now() - 30 * 86400000) } }).sort({ date: 1 }),
    ProgressRecord.find({ ...base, metric: 'waist' }).sort({ date: -1 }).limit(2),
    Goal.find({ ...base, status: 'active' }).sort({ createdAt: -1 }).limit(3),
    Goal.aggregate([{ $match: base }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Goal.findOne({ ...base, type: 'weight', status: 'active' }).sort({ createdAt: -1 }),
  ]);
  const map = Object.fromEntries(agg.map((a) => [a._id, a]));
  const days = dayKeys(7, tz).map((d) => ({ date: d, minutes: map[d]?.minutes || 0, count: map[d]?.count || 0 }));
  const total = (k) => r1(meals.reduce((a, e) => a + (e[k] || 0), 0));
  const gc = Object.fromEntries(goalCounts.map((x) => [x._id, x.n]));

  ok(res, {
    week: { workouts: days.reduce((a, d) => a + d.count, 0), minutes: days.reduce((a, d) => a + d.minutes, 0), days },
    recent: recent.map((s) => ({ id: String(s._id), name: s.name, categoryName: s.category?.name, durationMin: s.durationMin, date: s.date, status: s.status })),
    nutrition: {
      kcal: Math.round(total('kcal')), protein: total('protein'), carbs: total('carbs'), fat: total('fat'), target: prefs.nutritionTargets.calories,
      entries: meals.map((e) => ({ id: String(e._id), meal: e.meal, name: e.name, kcal: e.kcal, eatenAt: e.eatenAt })),
    },
    progress: {
      weight: req.user.currentWeightKg ?? null, goal: weightGoal ? weightGoal.targetValue : null,
      series: weights.map((w) => w.value), waistChange: waist.length > 1 ? Math.round((waist[0].value - waist[1].value) * 10) / 10 : null,
      waist: waist[0]?.value ?? null,
    },
    goals: { achieved: gc.achieved || 0, total: (gc.achieved || 0) + (gc.active || 0), active: activeGoals.map(goalService.json) },
  });
});