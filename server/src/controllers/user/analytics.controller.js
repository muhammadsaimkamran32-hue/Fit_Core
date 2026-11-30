const WorkoutSession = require('../../models/WorkoutSession');
const NutritionEntry = require('../../models/NutritionEntry');
const PersonalRecord = require('../../models/PersonalRecord');
const WorkoutPlan = require('../../models/WorkoutPlan');
const UserPreference = require('../../models/UserPreference');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { safeTz, dayKeys } = require('../../utils/dates');

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
const byDay = (agg) => Object.fromEntries(agg.map((a) => [a._id, a]));

// Days ko hafte-wise buckets mein baantna (aakhri hafta poora, pehla adhura ho sakta hai)
function weekBuckets(keys) {
  const buckets = [];
  for (let i = keys.length; i > 0; i -= 7) buckets.unshift(keys.slice(Math.max(0, i - 7), i));
  return buckets;
}

// GET /api/analytics?range=7|30|90&tz=  -> user ka apna analytics (workouts, nutrition, PR lifts)
exports.get = asyncHandler(async (req, res) => {
  const range = [7, 30, 90].includes(Number(req.query.range)) ? Number(req.query.range) : 30;
  const tz = safeTz(req.query.tz || 'UTC');
  const userId = req.user._id;
  const keys = dayKeys(range, tz);
  const since = new Date(Date.now() - (range + 1) * 86400000);
  const fmt = (field) => ({ $dateToString: { format: '%Y-%m-%d', date: field, timezone: tz } });

  const [wAgg, nAgg, prs, routines, prefs, lastW, lastN] = await Promise.all([
    WorkoutSession.aggregate([{ $match: { userId, status: 'completed', date: { $gte: since } } }, { $group: { _id: fmt('$date'), count: { $sum: 1 }, minutes: { $sum: '$durationMin' } } }]),
    NutritionEntry.aggregate([{ $match: { userId, eatenAt: { $gte: since } } }, { $group: { _id: fmt('$eatenAt'), kcal: { $sum: '$kcal' }, protein: { $sum: '$protein' }, carbs: { $sum: '$carbs' }, fat: { $sum: '$fat' } } }]),
    PersonalRecord.find({ userId, kind: 'weight', date: { $gte: since } }).sort({ date: 1 }),
    WorkoutPlan.find({ ownerType: 'user', ownerId: userId }).sort({ updatedAt: -1 }).limit(10).populate('exercises.exercise', 'name'),
    UserPreference.forUser(userId),
    WorkoutSession.findOne({ userId, status: 'completed' }).sort({ date: -1 }).select('date'),
    NutritionEntry.findOne({ userId }).sort({ eatenAt: -1 }).select('eatenAt'),
  ]);
  const w = byDay(wAgg);
  const n = byDay(nAgg);

  // Workout frequency: 7 din = roz, baaki = hafta-wise
  const frequency = range === 7
    ? keys.map((k) => ({ key: k, value: w[k]?.count || 0 }))
    : weekBuckets(keys).map((b, i) => ({ key: `W${i + 1}`, from: b[0], to: b[b.length - 1], value: b.reduce((a, k) => a + (w[k]?.count || 0), 0) }));
  const totalWorkouts = keys.reduce((a, k) => a + (w[k]?.count || 0), 0);

  // Nutrition: 90 din = hafta-wise (logged dino ka average), warna roz
  const point = (k) => ({ key: k, kcal: Math.round(n[k]?.kcal || 0), protein: r1(n[k]?.protein), carbs: r1(n[k]?.carbs), fat: r1(n[k]?.fat) });
  let nutrition;
  if (range < 90) nutrition = keys.map(point);
  else {
    nutrition = weekBuckets(keys).map((b) => {
      const logged = b.filter((k) => n[k]);
      const avg = (f) => (logged.length ? logged.reduce((a, k) => a + (n[k][f] || 0), 0) / logged.length : 0);
      return { key: b[0], to: b[b.length - 1], kcal: Math.round(avg('kcal')), protein: r1(avg('protein')), carbs: r1(avg('carbs')), fat: r1(avg('fat')) };
    });
  }

  // Macro distribution: logged dino ka daily average (calories ke hisaab se percent)
  const loggedDays = keys.filter((k) => n[k]);
  const avgOf = (f) => (loggedDays.length ? loggedDays.reduce((a, k) => a + n[k][f], 0) / loggedDays.length : 0);
  const avg = { kcal: Math.round(avgOf('kcal')), protein: r1(avgOf('protein')), carbs: r1(avgOf('carbs')), fat: r1(avgOf('fat')) };
  const cal = { protein: avg.protein * 4, carbs: avg.carbs * 4, fat: avg.fat * 9 };
  const calTotal = cal.protein + cal.carbs + cal.fat;
  const pct = (v) => (calTotal ? Math.round((v / calTotal) * 100) : 0);
  const distribution = { ...avg, loggedDays: loggedDays.length, percent: { protein: pct(cal.protein), carbs: pct(cal.carbs), fat: pct(cal.fat) } };

  // Lifting progress: sab se zyada entries wale 3 weight-PR names
  const groups = new Map();
  prs.forEach((p) => { if (!groups.has(p.nameKey)) groups.set(p.nameKey, { name: p.name, rows: [] }); groups.get(p.nameKey).rows.push(p); });
  const top = [...groups.values()].sort((a, b) => b.rows.length - a.rows.length).slice(0, 3);
  const dates = [...new Set(top.flatMap((g) => g.rows.map((p) => p.date.toISOString().slice(0, 10))))].sort();
  const lifting = { names: top.map((g) => g.name), rows: dates.map((d) => Object.fromEntries([['date', d], ...top.map((g) => [g.name, g.rows.filter((p) => p.date.toISOString().slice(0, 10) === d).pop()?.value ?? null])])) };

  // Exercise history: routines mein jo exercises hain (sets x reps, weight), latest routine pehle
  const seen = new Set();
  const history = [];
  routines.forEach((r) => r.exercises.forEach((x) => {
    const id = String(x.exercise?._id);
    if (!x.exercise || seen.has(id) || history.length >= 6) return;
    seen.add(id);
    history.push({ name: x.exercise.name, sets: x.sets, reps: x.reps, weight: x.weight, routine: r.name });
  }));

  const lastDate = [lastW?.date, lastN?.eatenAt].filter(Boolean).sort((a, b) => b - a)[0] || null;
  ok(res, {
    range, upTo: lastDate,
    lifting, history,
    frequency: { items: frequency, total: totalWorkouts, avgPerWeek: r1(totalWorkouts / (range / 7)), unit: range === 7 ? 'day' : 'week' },
    nutrition: { items: nutrition, unit: range < 90 ? 'day' : 'week', target: prefs.nutritionTargets.calories },
    distribution,
  });
});