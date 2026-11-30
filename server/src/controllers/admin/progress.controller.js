const ProgressRecord = require('../../models/ProgressRecord');
const PersonalRecord = require('../../models/PersonalRecord');
const Goal = require('../../models/Goal');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { METRICS } = require('../../config/metrics');

// Privacy: average tabhi dikhta hai jab kam se kam itne users ka data ho (warna kisi ek user ki value pehchani ja sakti hai)
const COHORT = Math.max(1, Number(process.env.PRIVACY_MIN_COHORT) || 3);
const r2 = (n) => Math.round(n * 100) / 100;
const GOAL_LABELS = { weight: 'Weight goals', workout_frequency: 'Workout frequency goals', measurement: 'Measurement goals', performance: 'Performance goals' };

// GET /api/admin/progress/summary?months=3|6|12   -> sirf aggregate numbers, koi user/record identify nahi hota
exports.summary = asyncHandler(async (req, res) => {
  const months = [3, 6, 12].includes(Number(req.query.months)) ? Number(req.query.months) : 6;
  const d30 = new Date(Date.now() - 30 * 86400000);
  const now = new Date();
  const rangeStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));

  const [metricAgg, monthAgg, goalAgg, prCount, prUsers] = await Promise.all([
    // har (metric, user) ka pehla/aakhri value 30 din mein, phir metric ke hisaab se jama
    ProgressRecord.aggregate([
      { $match: { date: { $gte: d30 } } },
      { $sort: { date: 1 } },
      { $group: { _id: { metric: '$metric', user: '$userId' }, first: { $first: '$value' }, last: { $last: '$value' }, n: { $sum: 1 } } },
      { $group: { _id: '$_id.metric', users: { $sum: 1 }, entries: { $sum: '$n' }, contrib: { $sum: { $cond: [{ $gte: ['$n', 2] }, 1, 0] } }, changeSum: { $sum: { $cond: [{ $gte: ['$n', 2] }, { $subtract: ['$last', '$first'] }, 0] } } } },
    ]),
    ProgressRecord.aggregate([
      { $match: { metric: 'weight', date: { $gte: rangeStart } } },
      { $sort: { date: 1 } },
      { $group: { _id: { m: { $dateToString: { format: '%Y-%m', date: '$date', timezone: 'UTC' } }, u: '$userId' }, first: { $first: '$value' }, last: { $last: '$value' }, n: { $sum: 1 } } },
      { $match: { n: { $gte: 2 } } },
      { $group: { _id: '$_id.m', users: { $sum: 1 }, changeSum: { $sum: { $subtract: ['$last', '$first'] } } } },
    ]),
    Goal.aggregate([{ $group: { _id: '$type', total: { $sum: 1 }, achieved: { $sum: { $cond: [{ $eq: ['$status', 'achieved'] }, 1, 0] } } } }]),
    PersonalRecord.countDocuments(),
    PersonalRecord.distinct('userId', { date: { $gte: d30 } }),
  ]);

  const byMetric = Object.fromEntries(metricAgg.map((m) => [m._id, m]));
  const metrics = Object.entries(METRICS).map(([key, m]) => {
    const a = byMetric[key];
    const avg = key === 'distance' || !a || a.contrib === 0 ? null : a.changeSum / a.contrib;
    const suppressed = !!a && key !== 'distance' && a.contrib > 0 && a.contrib < COHORT;
    return { key, label: m.label, unit: m.unit, users: a?.users || 0, entries: a?.entries || 0, avgChange: avg !== null && !suppressed ? r2(avg) : null, suppressed };
  });
  const weight = metrics.find((m) => m.key === 'weight');

  const byMonth = Object.fromEntries(monthAgg.map((m) => [m._id, m]));
  const monthly = Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - i), 1));
    const key = d.toISOString().slice(0, 7);
    const a = byMonth[key];
    return { month: key, users: a?.users || 0, avg: a && a.users >= COHORT ? r2(a.changeSum / a.users) : null };
  });

  const goalMap = Object.fromEntries(goalAgg.map((g) => [g._id, g]));
  const goalCompletion = Object.keys(GOAL_LABELS).map((t) => {
    const g = goalMap[t] || { total: 0, achieved: 0 };
    return { type: t, label: GOAL_LABELS[t], total: g.total, achieved: g.achieved, percent: g.total ? Math.round((g.achieved / g.total) * 100) : 0 };
  });
  const totalGoals = goalAgg.reduce((a, g) => a + g.total, 0);
  const achievedGoals = goalAgg.reduce((a, g) => a + g.achieved, 0);

  ok(res, {
    months, cohort: COHORT,
    stats: { usersLoggingWeight: weight.users, avgWeightChange: weight.avgChange, avgWeightSuppressed: weight.suppressed, goalsAchievedPercent: totalGoals ? Math.round((achievedGoals / totalGoals) * 100) : 0, totalGoals, personalRecords: prCount },
    monthly, goalCompletion,
    metrics: [...metrics, { key: 'pr', label: 'Personal records', unit: '', users: prUsers.length, entries: prCount, avgChange: null, suppressed: false }],
  });
});