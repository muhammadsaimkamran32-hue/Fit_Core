// Admin ke liye AI activity. Sab kuch asli saved records se (WorkoutSession / NutritionEntry) calculate hota hai.
// AI se bane records ki pehchaan: workout notes "AI Scan · N reps ...", meal servingLabel "AI Scan".
const mongoose = require('mongoose');
const WorkoutSession = require('../../models/WorkoutSession');
const NutritionEntry = require('../../models/NutritionEntry');
const User = require('../../models/User');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { safeTz, dayKeys } = require('../../utils/dates');

const AI_WORKOUT = { notes: /^AI Scan · /, status: 'completed' };
const AI_MEAL = { servingLabel: 'AI Scan' };
const day = (field, tz) => ({ $dateToString: { format: '%Y-%m-%d', date: field, timezone: tz } });
const usersCol = () => User.collection.name;

// notes se reps nikalna: "AI Scan · 12 reps · ..."
const repsExpr = {
  $let: {
    vars: { m: { $regexFind: { input: '$notes', regex: '^AI Scan · (\\d+) reps' } } },
    in: { $toInt: { $ifNull: [{ $arrayElemAt: ['$$m.captures', 0] }, '0'] } },
  },
};
const withUser = (pipeline) => [
  ...pipeline,
  { $lookup: { from: usersCol(), localField: '_id', foreignField: '_id', as: 'u' } },
  { $project: { _id: 0, userId: { $toString: '$_id' }, name: { $ifNull: [{ $arrayElemAt: ['$u.name', 0] }, 'Deleted user'] }, username: { $arrayElemAt: ['$u.username', 0] }, avatarUrl: { $arrayElemAt: ['$u.avatarUrl', 0] }, count: 1, reps: 1, minutes: 1, kcal: 1, protein: 1 } },
];

const USER_FIELDS = 'name username email avatarUrl location status lastLoginAt createdAt';
const repsOf = (notes) => Number((/^AI Scan · (\d+) reps/.exec(notes || '') || [])[1] || 0);

// Taza AI entries ki list (kis user ne kya kiya) + har user ke total, hover card ke liye
async function recentFeed() {
  const [rw, rm] = await Promise.all([
    WorkoutSession.find(AI_WORKOUT).sort({ createdAt: -1 }).limit(40).populate('userId', USER_FIELDS).populate('category', 'name').lean(),
    NutritionEntry.find(AI_MEAL).sort({ createdAt: -1 }).limit(40).populate('userId', USER_FIELDS).lean(),
  ]);
  const ids = [...new Set([...rw, ...rm].map((x) => x.userId?._id).filter(Boolean).map(String))].map((id) => new mongoose.Types.ObjectId(id));
  const [tw, tm] = ids.length
    ? await Promise.all([
        WorkoutSession.aggregate([{ $match: { ...AI_WORKOUT, userId: { $in: ids } } }, { $addFields: { reps: repsExpr } }, { $group: { _id: '$userId', count: { $sum: 1 }, reps: { $sum: '$reps' } } }]),
        NutritionEntry.aggregate([{ $match: { ...AI_MEAL, userId: { $in: ids } } }, { $group: { _id: '$userId', count: { $sum: 1 } } }]),
      ])
    : [[], []];
  const twm = new Map(tw.map((r) => [String(r._id), r]));
  const tmm = new Map(tm.map((r) => [String(r._id), r]));
  const userOut = (u) => {
    if (!u?._id) return { id: null, name: 'Deleted user', username: '', email: '', avatarUrl: '', location: '', status: '', totals: { workouts: 0, reps: 0, meals: 0 } };
    const id = String(u._id);
    return {
      id, name: u.name, username: u.username, email: u.email, avatarUrl: u.avatarUrl || '', location: u.location || '', status: u.status,
      lastLoginAt: u.lastLoginAt || null, joinedAt: u.createdAt || null,
      totals: { workouts: twm.get(id)?.count || 0, reps: twm.get(id)?.reps || 0, meals: tmm.get(id)?.count || 0 },
    };
  };
  return [
    ...rw.map((x) => ({ id: String(x._id), type: 'workout', title: x.name, category: x.category?.name || '', reps: repsOf(x.notes), durationMin: x.durationMin, calories: x.calories || 0, at: x.createdAt, user: userOut(x.userId) })),
    ...rm.map((x) => ({ id: String(x._id), type: 'meal', title: x.name, meal: x.meal, kcal: x.kcal, protein: x.protein || 0, at: x.createdAt, user: userOut(x.userId) })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 50);
}

// GET /api/admin/ai-activity?tz=Asia/Karachi
exports.get = asyncHandler(async (req, res) => {
  const tz = safeTz(req.query.tz || 'UTC');
  const keys = dayKeys(14, tz);
  const since14 = new Date(Date.now() - 15 * 86400000);
  const since7 = new Date(Date.now() - 7 * 86400000);

  const [recent, wo, meals] = await Promise.all([
    recentFeed(),
    WorkoutSession.aggregate([
      { $match: AI_WORKOUT },
      { $addFields: { reps: repsExpr } },
      {
        $facet: {
          totals: [{ $group: { _id: null, count: { $sum: 1 }, reps: { $sum: '$reps' }, minutes: { $sum: '$durationMin' } } }],
          week: [{ $match: { date: { $gte: since7 } } }, { $group: { _id: null, count: { $sum: 1 }, reps: { $sum: '$reps' }, minutes: { $sum: '$durationMin' } } }],
          byExercise: [
            { $group: { _id: { $toLower: '$name' }, name: { $first: '$name' }, count: { $sum: 1 }, reps: { $sum: '$reps' }, minutes: { $sum: '$durationMin' } } },
            { $sort: { count: -1, reps: -1 } }, { $limit: 15 }, { $project: { _id: 0, name: 1, count: 1, reps: 1, minutes: 1 } },
          ],
          byUser: withUser([{ $group: { _id: '$userId', count: { $sum: 1 }, reps: { $sum: '$reps' }, minutes: { $sum: '$durationMin' } } }, { $sort: { count: -1, reps: -1 } }, { $limit: 10 }]),
          daily: [{ $match: { date: { $gte: since14 } } }, { $group: { _id: day('$date', tz), count: { $sum: 1 }, reps: { $sum: '$reps' } } }],
        },
      },
    ]),
    NutritionEntry.aggregate([
      { $match: AI_MEAL },
      {
        $facet: {
          totals: [{ $group: { _id: null, count: { $sum: 1 }, kcal: { $sum: '$kcal' }, protein: { $sum: '$protein' } } }],
          week: [{ $match: { eatenAt: { $gte: since7 } } }, { $group: { _id: null, count: { $sum: 1 }, kcal: { $sum: '$kcal' }, protein: { $sum: '$protein' } } }],
          byUser: withUser([{ $group: { _id: '$userId', count: { $sum: 1 }, kcal: { $sum: '$kcal' }, protein: { $sum: '$protein' } } }, { $sort: { count: -1 } }, { $limit: 10 }]),
          daily: [{ $match: { eatenAt: { $gte: since14 } } }, { $group: { _id: day('$eatenAt', tz), count: { $sum: 1 }, kcal: { $sum: '$kcal' } } }],
        },
      },
    ]),
  ]);

  const w = wo[0];
  const m = meals[0];
  const wd = Object.fromEntries(w.daily.map((d) => [d._id, d]));
  const md = Object.fromEntries(m.daily.map((d) => [d._id, d]));
  const t = (x, k) => x[0]?.[k] || 0;

  ok(res, {
    recent,
    workouts: {
      total: t(w.totals, 'count'), reps: t(w.totals, 'reps'), minutes: t(w.totals, 'minutes'),
      last7: { count: t(w.week, 'count'), reps: t(w.week, 'reps'), minutes: t(w.week, 'minutes') },
      byExercise: w.byExercise, byUser: w.byUser,
    },
    meals: {
      total: t(m.totals, 'count'), kcal: Math.round(t(m.totals, 'kcal')), protein: Math.round(t(m.totals, 'protein')),
      last7: { count: t(m.week, 'count'), kcal: Math.round(t(m.week, 'kcal')), protein: Math.round(t(m.week, 'protein')) },
      byUser: m.byUser.map((u) => ({ ...u, kcal: Math.round(u.kcal), protein: Math.round(u.protein) })),
    },
    daily: keys.map((d) => ({ date: d, workouts: wd[d]?.count || 0, reps: wd[d]?.reps || 0, meals: md[d]?.count || 0 })),
  });
});