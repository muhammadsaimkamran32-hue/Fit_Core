const User = require('../../models/User');
const WorkoutSession = require('../../models/WorkoutSession');
const NutritionEntry = require('../../models/NutritionEntry');
const ProgressRecord = require('../../models/ProgressRecord');
const SupportRequest = require('../../models/SupportRequest');
const SupportTicket = require('../../models/SupportTicket');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { csvCell } = require('../../utils/sanitize');
const { safeTz, dayRange } = require('../../utils/dates');
const audit = require('../../services/audit.service');
const pdf = require('../../services/report.pdf.service');


const MAX_DAYS = 180;
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const pct = (cur, prev) => (prev ? Math.round(((cur - prev) / prev) * 100) : null);

// from..to ke saare din (user ke timezone mein)
function keysBetween(from, to, tz) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  const start = dayRange(from, tz)[0].getTime();
  const out = [];
  for (let i = 0; i < MAX_DAYS + 2; i += 1) {
    const k = f.format(new Date(start + 12 * 3600000 + i * 86400000));
    if (k > to) break;
    out.push(k);
  }
  return out;
}

function weekBuckets(keys) {
  const b = [];
  for (let i = keys.length; i > 0; i -= 7) b.unshift(keys.slice(Math.max(0, i - 7), i));
  return b;
}

function parseRange(q) {
  if (!isDay(q.from) || !isDay(q.to) || q.from > q.to) throw new ApiError(422, 'Choose a valid date range.', { code: 'VALIDATION_ERROR' });
  const tz = safeTz(q.tz || 'UTC');
  const keys = keysBetween(q.from, q.to, tz);
  if (keys.length > MAX_DAYS) throw new ApiError(422, `Date range can be at most ${MAX_DAYS} days.`, { code: 'VALIDATION_ERROR' });
  return { tz, keys };
}

// Pichhle barabar period se compare karke sab series banata hai
async function compute(keys, tz) {
  const n = keys.length;
  const start = dayRange(keys[0], tz)[0];
  const end = dayRange(keys[n - 1], tz)[1];
  const prevStart = new Date(start.getTime() - n * 86400000);
  const day = (f) => ({ $dateToString: { format: '%Y-%m-%d', date: f, timezone: tz } });
  const count = (Model, field, match = {}) => Model.aggregate([{ $match: { ...match, [field]: { $gte: prevStart, $lt: end } } }, { $group: { _id: day(`$${field}`), n: { $sum: 1 } } }]);
  const users = (Model, field) => Model.aggregate([{ $match: { [field]: { $gte: prevStart, $lt: end } } }, { $group: { _id: { d: day(`$${field}`), u: '$userId' } } }]);

    const [reg, wk, sup, tix, aW, aN, aP] = await Promise.all([
    count(User, 'createdAt', { role: 'user' }), count(WorkoutSession, 'date', { status: 'completed' }), count(SupportRequest, 'createdAt'), count(SupportTicket, 'createdAt'),
    users(WorkoutSession, 'date'), users(NutritionEntry, 'eatenAt'), users(ProgressRecord, 'date'),
  ]);
  const toMap = (a) => Object.fromEntries(a.map((x) => [x._id, x.n]));
  const R = toMap(reg), W = toMap(wk);
  const S = {}; // website messages + tickets dono
  [...sup, ...tix].forEach((x) => { S[x._id] = (S[x._id] || 0) + x.n; });




  const active = new Map(); // din -> unique users (workout / meal / progress me se koi bhi activity)
  [...aW, ...aN, ...aP].forEach((x) => { if (!active.has(x._id.d)) active.set(x._id.d, new Set()); active.get(x._id.d).add(String(x._id.u)); });

  const series = keys.map((k) => ({ date: k, registrations: R[k] || 0, activeUsers: active.get(k)?.size || 0, workouts: W[k] || 0, support: S[k] || 0 }));
  const sumPrev = (m) => Object.entries(m).filter(([k]) => k < keys[0]).reduce((a, [, v]) => a + v, 0);
  const prevActive = [...active.entries()].filter(([k]) => k < keys[0]).reduce((a, [, s]) => a + s.size, 0);
  const total = (f) => series.reduce((a, s) => a + s[f], 0);
  const avgActive = Math.round((total('activeUsers') / n) * 10) / 10;
  const prevAvg = Math.round((prevActive / n) * 10) / 10;

  const weekly = weekBuckets(keys).map((b, i) => {
    const rows = series.filter((s) => b.includes(s.date));
    const sumOf = (f) => rows.reduce((a, s) => a + s[f], 0);
    return { label: `W${i + 1}`, from: b[0], to: b[b.length - 1], registrations: sumOf('registrations'), activeUsers: Math.round((sumOf('activeUsers') / rows.length) * 10) / 10, workouts: sumOf('workouts'), support: sumOf('support') };
  });

  return {
    from: keys[0], to: keys[n - 1], days: n, series, weekly,
    totals: {
      registrations: { value: total('registrations'), change: pct(total('registrations'), sumPrev(R)) },
      activeUsers: { value: avgActive, change: pct(avgActive, prevAvg) },
      workouts: { value: total('workouts'), change: pct(total('workouts'), sumPrev(W)) },
      support: { value: total('support'), change: pct(total('support'), sumPrev(S)) },
    },
  };
}

// GET /api/admin/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD&tz=
exports.get = asyncHandler(async (req, res) => {
  const { tz, keys } = parseRange(req.query);
  ok(res, await compute(keys, tz));
});

// GET /api/admin/analytics/export?format=csv|pdf&from=&to=&tz=
exports.exportReport = asyncHandler(async (req, res) => {
  const { tz, keys } = parseRange(req.query);
  const format = req.query.format === 'pdf' ? 'pdf' : 'csv';
  const d = await compute(keys, tz);
  await audit.log(req, { action: 'analytics_exported', label: 'Exported analytics report', targetType: 'analytics', targetLabel: `${format.toUpperCase()} ${d.from} to ${d.to}` });
  const name = `analytics-${d.from}-to-${d.to}`;

  if (format === 'csv') {
    const head = ['Date', 'New registrations', 'Active users', 'Workout sessions', 'Support requests'];
    const lines = d.series.map((s) => [s.date, s.registrations, s.activeUsers, s.workouts, s.support].map(csvCell).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${name}.csv"`);
    return res.send('\uFEFF' + [head.map(csvCell).join(','), ...lines].join('\n'));
  }

  const t = d.totals;
  const chg = (c) => (c === null ? 'n/a' : `${c > 0 ? '+' : ''}${c}% vs previous period`);
  return pdf.stream(res, `${name}.pdf`, (doc, h) => {
    h.header('FITCORE · OWNER CONSOLE', 'Analytics Report', `${d.from} to ${d.to} (${d.days} days) · Generated by ${req.admin.name} on ${new Date().toISOString().slice(0, 10)}`);
    h.stats([['New registrations', t.registrations.value], ['Avg daily active users', t.activeUsers.value], ['Workout sessions', t.workouts.value], ['Support requests', t.support.value]]);
    h.bars('New registrations per week', d.weekly.map((w) => ({ label: w.label, value: w.registrations })));
    h.bars('Workout sessions per week', d.weekly.map((w) => ({ label: w.label, value: w.workouts })));
    h.bars('Support requests per week', d.weekly.map((w) => ({ label: w.label, value: w.support })));
    h.table('Weekly summary', [{ label: 'WEEK', key: 'label', width: 50 }, { label: 'FROM', key: 'from', width: 90 }, { label: 'TO', key: 'to', width: 90 }, { label: 'REGISTRATIONS', key: 'registrations', width: 80, align: 'right' }, { label: 'AVG ACTIVE', key: 'activeUsers', width: 70, align: 'right' }, { label: 'WORKOUTS', key: 'workouts', width: 65, align: 'right' }, { label: 'SUPPORT', key: 'support', width: 60, align: 'right' }], d.weekly);
    h.footer(`Change vs previous period: registrations ${chg(t.registrations.change)}, active users ${chg(t.activeUsers.change)}, workouts ${chg(t.workouts.change)}, support ${chg(t.support.change)}. Aggregate data only; no individual user records are included.`);
  });
});