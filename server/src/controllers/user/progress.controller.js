const mongoose = require('mongoose');
const ProgressRecord = require('../../models/ProgressRecord');
const PersonalRecord = require('../../models/PersonalRecord');
const Goal = require('../../models/Goal');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const { getPage, pageMeta } = require('../../utils/pagination');
const { METRICS, MEASUREMENTS, PR_KINDS } = require('../../config/metrics');
const goals = require('../../services/goal.service');
const trigger = require('../../services/trigger.service');

const r2 = (n) => Math.round(n * 100) / 100;
const notFound = (what) => new ApiError(404, `${what} not found.`, { code: 'NOT_FOUND' });
const recordJson = (r) => ({ id: String(r._id), metric: r.metric, label: METRICS[r.metric].label, unit: METRICS[r.metric].unit, value: r.value, date: r.date, note: r.note });

// Profile ka current weight hamesha latest weight record se sync rehta hai
async function syncWeight(user) {
  const last = await ProgressRecord.findOne({ userId: user._id, metric: 'weight' }).sort({ date: -1 });
  if (last && user.currentWeightKg !== last.value) { user.currentWeightKg = last.value; await user.save(); }
}

// Har PR name ka best + pichhle best se change
async function bests(userId) {
  const list = await PersonalRecord.find({ userId }).sort({ date: 1, createdAt: 1 });
  const groups = new Map();
  list.forEach((r) => { if (!groups.has(r.nameKey)) groups.set(r.nameKey, []); groups.get(r.nameKey).push(r); });
  const out = [];
  for (const rows of groups.values()) {
    const kind = rows[0].kind;
    const lower = PR_KINDS[kind].better === 'lower';
    let bestIdx = 0;
    rows.forEach((r, i) => { if (lower ? r.value < rows[bestIdx].value : r.value > rows[bestIdx].value) bestIdx = i; });
    const before = rows.slice(0, bestIdx);
    const prev = before.length ? before.reduce((b, r) => (lower ? Math.min(b, r.value) : Math.max(b, r.value)), before[0].value) : null;
    out.push({ name: rows[0].name, kind, unit: PR_KINDS[kind].unit, best: rows[bestIdx].value, date: rows[bestIdx].date, change: prev === null ? null : r2(rows[bestIdx].value - prev), entries: rows.length });
  }
  return out.sort((a, b) => new Date(b.date) - new Date(a.date));
}

// GET /api/progress/summary?range=7|30|90
exports.summary = asyncHandler(async (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.range)) ? Number(req.query.range) : 30;
  const userId = req.user._id;
  const since = new Date(Date.now() - days * 86400000);
  const d30 = new Date(Date.now() - 30 * 86400000);
  const d60 = new Date(Date.now() - 60 * 86400000);

  const [series, lastTwo, fat, meas, dist, prevDist, goal, prs, recent, totalRecords, prCount] = await Promise.all([
    ProgressRecord.find({ userId, metric: 'weight', date: { $gte: since } }).sort({ date: 1 }),
    ProgressRecord.find({ userId, metric: 'weight' }).sort({ date: -1 }).limit(1),
    ProgressRecord.find({ userId, metric: 'bodyFat' }).sort({ date: -1 }).limit(2),
    ProgressRecord.find({ userId, metric: { $in: MEASUREMENTS } }).sort({ date: -1 }).limit(80),
    ProgressRecord.aggregate([{ $match: { userId, metric: 'distance', date: { $gte: d30 } } }, { $group: { _id: null, total: { $sum: '$value' } } }]),
    ProgressRecord.aggregate([{ $match: { userId, metric: 'distance', date: { $gte: d60, $lt: d30 } } }, { $group: { _id: null, total: { $sum: '$value' } } }]),
    Goal.findOne({ userId, type: 'weight', status: 'active' }).sort({ createdAt: -1 }),
    bests(userId),
    ProgressRecord.find({ userId }).sort({ date: -1, createdAt: -1 }).limit(8),
    ProgressRecord.countDocuments({ userId }),
    PersonalRecord.countDocuments({ userId }),
  ]);

  const measurements = MEASUREMENTS.map((m) => {
    const rows = meas.filter((r) => r.metric === m);
    return { metric: m, label: METRICS[m].label, unit: 'cm', value: rows[0]?.value ?? null, change: rows.length > 1 ? r2(rows[0].value - rows[1].value) : null, date: rows[0]?.date || null };
  });
  const current = lastTwo[0]?.value ?? req.user.currentWeightKg ?? null;

  ok(res, {
    range: days,
    weight: { current, change: series.length > 1 ? r2(series[series.length - 1].value - series[0].value) : null, goal: goal ? goal.targetValue : null },
    bodyFat: { current: fat[0]?.value ?? null, change: fat.length > 1 ? r2(fat[0].value - fat[1].value) : null },
    distance: { total: r2(dist[0]?.total || 0), change: dist[0] || prevDist[0] ? r2((dist[0]?.total || 0) - (prevDist[0]?.total || 0)) : null },
    series: series.map((r) => ({ date: r.date, value: r.value })),
    measurements,
    prs,
    recent: recent.map(recordJson),
    counts: { records: totalRecords, prs: prCount },
  });
});

// GET /api/progress/records?metric=&page=
exports.listRecords = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 10);
  const f = { userId: req.user._id };
  if (METRICS[req.query.metric]) f.metric = req.query.metric;
  const [items, total] = await Promise.all([ProgressRecord.find(f).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit), ProgressRecord.countDocuments(f)]);
  ok(res, { items: items.map(recordJson), pagination: pageMeta(page, limit, total) });
});

exports.createRecord = asyncHandler(async (req, res) => {
  const b = req.body;
  const r = await ProgressRecord.create({ userId: req.user._id, metric: b.metric, value: Number(b.value), date: new Date(b.date), note: str(b.note) });
  if (b.metric === 'weight') await syncWeight(req.user);
  await goals.evaluate(req.user._id);
  ok(res, { record: recordJson(r) }, 'Progress saved', 201);
});

exports.deleteRecord = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound('Record');
  const r = await ProgressRecord.findOneAndDelete({ _id: req.params.id, userId: req.user._id }); // sirf apna record
  if (!r) throw notFound('Record');
  if (r.metric === 'weight') await syncWeight(req.user);
  ok(res, null, 'Record deleted');
});

/* ---------- Personal records ---------- */
exports.listPrs = asyncHandler(async (req, res) => {
  const recent = await PersonalRecord.find({ userId: req.user._id }).sort({ date: -1, createdAt: -1 }).limit(10);
  ok(res, { bests: await bests(req.user._id), recent: recent.map((r) => ({ id: String(r._id), name: r.name, kind: r.kind, unit: PR_KINDS[r.kind].unit, value: r.value, date: r.date })) });
});

exports.createPr = asyncHandler(async (req, res) => {
  const b = req.body;
  const name = str(b.name);
  const existing = await PersonalRecord.findOne({ userId: req.user._id, nameKey: name.toLowerCase() });
  if (existing && existing.kind !== b.kind) throw new ApiError(422, `"${existing.name}" is already tracked as ${existing.kind}.`, { code: 'KIND_MISMATCH', errors: { kind: `"${existing.name}" is already tracked as ${existing.kind}.` } });
  const previousBest = (await bests(req.user._id)).find((p) => p.name.toLowerCase() === name.toLowerCase())?.best ?? null;
  const r = await PersonalRecord.create({ userId: req.user._id, name: existing?.name || name, nameKey: name.toLowerCase(), kind: b.kind, value: Number(b.value), date: new Date(b.date), note: str(b.note) });
  await goals.evaluate(req.user._id);
  trigger.prSet(req.user, { name: existing?.name || name, kind: b.kind, value: Number(b.value), previousBest });
  ok(res, { record: { id: String(r._id) } }, 'Personal record saved', 201);
});

exports.deletePr = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound('Record');
  const r = await PersonalRecord.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!r) throw notFound('Record');
  ok(res, null, 'Record deleted');
});

exports.bests = bests;