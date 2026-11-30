// server/src/controllers/user/bioscan.controller.js
// BioScan dashboard ka data. Har query sirf logged-in user (req.user._id) ki hai,
// aur route requireBioVerified ke peeche hai, yani face verification se pehle koi query chalti hi nahi.
const User = require('../../models/User');
const WorkoutSession = require('../../models/WorkoutSession');
const NutritionEntry = require('../../models/NutritionEntry');
const WaterLog = require('../../models/WaterLog');
const UserPreference = require('../../models/UserPreference');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { safeTz, dayKeys, dayRange } = require('../../utils/dates');
const bio = require('../../services/bioSession.service');

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
const ratio = (v, t) => (t > 0 ? Math.min(v / t, 1) : 0);
const ageOf = (dob) => {
  if (!dob) return null;
  const d = new Date(dob);
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a -= 1;
  return a >= 0 && a < 130 ? a : null;
};
const MEAL_ORDER = ['breakfast', 'lunch', 'dinner'];

// GET /api/bioscan/session
exports.session = asyncHandler(async (req, res) => {
  const p = bio.read(req);
  const verified = !!p && p.sub === String(req.user._id);
  ok(res, { verified, expiresAt: verified ? new Date(p.exp * 1000) : null });
});

// DELETE /api/bioscan/session
exports.endSession = asyncHandler(async (req, res) => {
  bio.clear(res);
  ok(res, null, 'BioScan locked');
});

// GET /api/bioscan/today?tz=Asia/Karachi
exports.today = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const tz = safeTz(req.query.tz || 'UTC');
  const userId = req.user._id;
  const keys = dayKeys(7, tz);
  const day = keys[keys.length - 1];
  const [start, end] = dayRange(day, tz);
  const weekStart = dayRange(keys[0], tz)[0];
  const byDay = (field) => ({ $dateToString: { format: '%Y-%m-%d', date: field, timezone: tz } });

  const [user, todaySessions, meals, water, prefs, weekAgg, totalAgg, nutDays] = await Promise.all([
    User.findById(userId).select('name dateOfBirth heightCm currentWeightKg createdAt'),
    WorkoutSession.find({ userId, date: { $gte: start, $lt: end } }).sort({ date: 1 }).populate('category', 'name'),
    NutritionEntry.find({ userId, eatenAt: { $gte: start, $lt: end } }).sort({ eatenAt: 1 }),
    WaterLog.findOne({ userId, day }),
    UserPreference.forUser(userId),
    WorkoutSession.aggregate([
      { $match: { userId, status: 'completed', date: { $gte: weekStart } } },
      { $group: { _id: byDay('$date'), minutes: { $sum: '$durationMin' }, count: { $sum: 1 }, calories: { $sum: '$calories' } } },
    ]),
    WorkoutSession.aggregate([
      { $match: { userId, status: 'completed' } },
      { $group: { _id: null, count: { $sum: 1 }, minutes: { $sum: '$durationMin' }, calories: { $sum: '$calories' }, first: { $min: '$date' } } },
    ]),
    NutritionEntry.aggregate([{ $match: { userId } }, { $group: { _id: byDay('$eatenAt') } }, { $count: 'days' }]),
  ]);

  // ---- profile ----
  const weightKg = user?.currentWeightKg ?? null;
  const heightCm = user?.heightCm ?? null;
  const profile = {
    name: user?.name || req.user.name,
    age: ageOf(user?.dateOfBirth),
    weightKg,
    heightCm,
    bmi: weightKg && heightCm ? r1(weightKg / (heightCm / 100) ** 2) : null,
    fitnessGoal: null, // abhi profile mein "fitness goal" field hai hi nahi
  };

  // ---- workouts (aaj) ----
  const done = todaySessions.filter((s) => s.status === 'completed');
  const workouts = {
    completed: done.length,
    planned: todaySessions.length - done.length,
    totalMinutes: done.reduce((a, s) => a + (s.durationMin || 0), 0),
    totalCalories: done.reduce((a, s) => a + (s.calories || 0), 0),
    items: todaySessions.map((s) => ({ id: String(s._id), name: s.name, categoryName: s.category?.name || '', durationMin: s.durationMin, calories: s.calories || 0, status: s.status })),
  };

  // ---- nutrition (aaj) ----
  const sum = (list, k) => r1(list.reduce((a, e) => a + (e[k] || 0), 0));
  const t = prefs.nutritionTargets;
  const nutrition = {
    kcal: Math.round(sum(meals, 'kcal')),
    protein: sum(meals, 'protein'),
    carbs: sum(meals, 'carbs'),
    fat: sum(meals, 'fat'),
    targets: { calories: t.calories, protein: t.protein, carbs: t.carbs, fat: t.fat, water: t.water },
    water: { glasses: water?.glasses || 0, target: t.water },
  };

  // ---- meal plan: abhi Meal Plan module nahi hai, isliye aaj ke logged meals se (logged = completed, baqi pending) ----
  const mealPlan = {
    source: 'logged-meals',
    items: MEAL_ORDER.map((m) => {
      const list = meals.filter((e) => e.meal === m);
      return { meal: m, status: list.length ? 'completed' : 'pending', kcal: Math.round(sum(list, 'kcal')), foods: list.map((e) => e.name) };
    }),
    snacks: (() => { const list = meals.filter((e) => e.meal === 'snack'); return { count: list.length, kcal: Math.round(sum(list, 'kcal')) }; })(),
  };

  // ---- progress ----
  const wk = Object.fromEntries(weekAgg.map((a) => [a._id, a]));
  const days = keys.map((d) => ({ date: d, minutes: wk[d]?.minutes || 0, count: wk[d]?.count || 0, calories: wk[d]?.calories || 0 }));
  const parts = {
    calories: Math.round(ratio(nutrition.kcal, t.calories) * 100),
    protein: Math.round(ratio(nutrition.protein, t.protein) * 100),
    water: Math.round(ratio(nutrition.water.glasses, t.water) * 100),
    workout: done.length ? 100 : 0,
  };
  const total = totalAgg[0] || {};
  const progress = {
    dailyGoal: { completion: Math.round(Object.values(parts).reduce((a, b) => a + b, 0) / 4), parts },
    week: { workouts: days.reduce((a, d) => a + d.count, 0), minutes: days.reduce((a, d) => a + d.minutes, 0), calories: days.reduce((a, d) => a + d.calories, 0), activeDays: days.filter((d) => d.count > 0).length, days },
    overall: {
      totalWorkouts: total.count || 0,
      totalMinutes: total.minutes || 0,
      totalCalories: total.calories || 0,
      firstWorkoutAt: total.first || null,
      nutritionDaysLogged: nutDays[0]?.days || 0,
      memberSince: user?.createdAt || null,
    },
  };

  ok(res, { day, tz, generatedAt: new Date(), profile, workouts, nutrition, mealPlan, progress });
});