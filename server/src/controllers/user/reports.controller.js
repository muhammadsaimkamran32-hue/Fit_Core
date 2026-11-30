const WorkoutSession = require('../../models/WorkoutSession');
const NutritionEntry = require('../../models/NutritionEntry');
const WaterLog = require('../../models/WaterLog');
const ProgressRecord = require('../../models/ProgressRecord');
const PersonalRecord = require('../../models/PersonalRecord');
const Goal = require('../../models/Goal');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { csvCell } = require('../../utils/sanitize');
const { safeTz, dayRange } = require('../../utils/dates');
const pdf = require('../../services/report.pdf.service');
const { METRICS, PR_KINDS } = require('../../config/metrics');

const MAX_DAYS = 366;
const ACCENT = '#0FB36B';
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
const fmtTime = (s) => { const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const sec = Math.round(s % 60); return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`; };
const prValue = (kind, v) => (kind === 'time' ? fmtTime(v) : `${v} ${PR_KINDS[kind].unit}`);

function parse(q) {
  if (!isDay(q.from) || !isDay(q.to) || q.from > q.to) throw new ApiError(422, 'Choose a valid date range.', { code: 'VALIDATION_ERROR' });
  const tz = safeTz(q.tz || 'UTC');
  const start = dayRange(q.from, tz)[0];
  const end = dayRange(q.to, tz)[1];
  const days = Math.round((end - start) / 86400000);
  if (days > MAX_DAYS) throw new ApiError(422, `Date range can be at most ${MAX_DAYS} days.`, { code: 'VALIDATION_ERROR' });
  const df = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  const tf = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return { from: q.from, to: q.to, tz, start, end, days, day: (d) => df.format(d), time: (d) => tf.format(d) };
}

/* ---------------- Data loaders (sirf apna data: userId) ---------------- */
async function loadWorkouts(u, r) {
  const rows = await WorkoutSession.find({ userId: u._id, date: { $gte: r.start, $lt: r.end } }).sort({ date: 1 }).populate('category', 'name');
  const done = rows.filter((x) => x.status === 'completed');
  const minutes = done.reduce((a, x) => a + x.durationMin, 0);
  const weeks = [];
  for (let i = 0; i < Math.ceil(r.days / 7); i += 1) {
    const a = r.start.getTime() + i * 7 * 86400000;
    const inWeek = done.filter((x) => x.date.getTime() >= a && x.date.getTime() < a + 7 * 86400000);
    weeks.push({ label: `W${i + 1}`, from: r.day(new Date(a + 43200000)), to: r.day(new Date(Math.min(a + 6 * 86400000, r.end.getTime() - 1) + 43200000)), workouts: inWeek.length, minutes: inWeek.reduce((s, x) => s + x.durationMin, 0) });
  }
  return { rows, weeks, stats: { sessions: done.length, planned: rows.length - done.length, minutes, calories: done.reduce((a, x) => a + (x.calories || 0), 0), avg: done.length ? Math.round(minutes / done.length) : 0 } };
}

async function loadNutrition(u, r) {
  const [entries, water] = await Promise.all([
    NutritionEntry.find({ userId: u._id, eatenAt: { $gte: r.start, $lt: r.end } }).sort({ eatenAt: 1 }),
    WaterLog.find({ userId: u._id, day: { $gte: r.from, $lte: r.to } }),
  ]);
  const wm = Object.fromEntries(water.map((w) => [w.day, w.glasses]));
  const daily = new Map();
  entries.forEach((e) => {
    const k = r.day(e.eatenAt);
    if (!daily.has(k)) daily.set(k, { day: k, kcal: 0, protein: 0, carbs: 0, fat: 0, entries: 0 });
    const d = daily.get(k);
    d.kcal += e.kcal; d.protein += e.protein; d.carbs += e.carbs; d.fat += e.fat; d.entries += 1;
  });
  const rows = [...daily.values()].map((d) => ({ ...d, kcal: Math.round(d.kcal), protein: r1(d.protein), carbs: r1(d.carbs), fat: r1(d.fat), water: wm[d.day] ?? 0 }));
  const n = rows.length || 1;
  const avg = (k) => (rows.length ? r1(rows.reduce((a, x) => a + x[k], 0) / n) : 0);
  return { entries, rows, stats: { loggedDays: rows.length, entries: entries.length, kcal: Math.round(avg('kcal')), protein: avg('protein'), carbs: avg('carbs'), fat: avg('fat'), water: avg('water') } };
}

async function loadProgress(u, r) {
  const [records, prs, goals] = await Promise.all([
    ProgressRecord.find({ userId: u._id, date: { $gte: r.start, $lt: r.end } }).sort({ date: 1 }),
    PersonalRecord.find({ userId: u._id, date: { $gte: r.start, $lt: r.end } }).sort({ date: 1 }),
    Goal.find({ userId: u._id }).sort({ createdAt: -1 }),
  ]);
  return { records, prs, goals, stats: { entries: records.length, prs: prs.length, achieved: goals.filter((g) => g.status === 'achieved').length, active: goals.filter((g) => g.status === 'active').length } };
}

const goalTarget = (g) => (g.type === 'workout_frequency' ? `${g.targetValue} / week` : g.type === 'performance' ? prValue(g.prKind, g.targetValue) : `${g.targetValue} ${METRICS[g.metric].unit}`);
const goalRows = (goals) => goals.map((g) => ({ title: g.title, target: goalTarget(g), progress: `${g.percent}%`, status: g.status === 'achieved' ? 'Achieved' : 'Active', deadline: g.deadline ? g.deadline.toISOString().slice(0, 10) : '-' }));
const GOAL_COLS = [{ label: 'GOAL', key: 'title', width: 200 }, { label: 'TARGET', key: 'target', width: 100 }, { label: 'PROGRESS', key: 'progress', width: 70, align: 'right' }, { label: 'STATUS', key: 'status', width: 70 }, { label: 'DEADLINE', key: 'deadline', width: 75 }];

/* ---------------- Preview numbers ---------------- */
// GET /api/reports/summary?from=&to=&tz=
exports.summary = asyncHandler(async (req, res) => {
  const r = parse(req.query);
  const [w, n, p] = await Promise.all([loadWorkouts(req.user, r), loadNutrition(req.user, r), loadProgress(req.user, r)]);
  ok(res, { from: r.from, to: r.to, days: r.days, workouts: w.stats, nutrition: n.stats, progress: p.stats });
});

/* ---------------- Export ---------------- */
// GET /api/reports/export?type=workouts|nutrition|progress|full&format=csv|pdf&from=&to=&tz=
exports.exportReport = asyncHandler(async (req, res) => {
  const type = ['workouts', 'nutrition', 'progress', 'full'].includes(req.query.type) ? req.query.type : null;
  const format = req.query.format === 'pdf' ? 'pdf' : 'csv';
  if (!type) throw new ApiError(422, 'Choose a report type.', { code: 'VALIDATION_ERROR' });
  if (type === 'full' && format === 'csv') throw new ApiError(422, 'The full summary is available as PDF only.', { code: 'VALIDATION_ERROR' });
  const r = parse(req.query);
  const u = req.user;
  const name = `fittrack-${type}-${r.from}-to-${r.to}`;
  const sub = `Prepared for ${u.name} (@${u.username}) · ${r.from} to ${r.to} (${r.days} days) · Generated ${new Date().toISOString().slice(0, 10)}`;
  const note = 'This report contains only your own data.';

  const sendCsv = (head, lines) => {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${name}.csv"`);
    return res.send('\uFEFF' + [head.map(csvCell).join(','), ...lines.map((l) => l.map(csvCell).join(','))].join('\n'));
  };

  if (type === 'workouts') {
    const d = await loadWorkouts(u, r);
    if (format === 'csv') return sendCsv(['Date', 'Time', 'Workout', 'Type', 'Duration (min)', 'Calories', 'Status', 'Notes'], d.rows.map((x) => [r.day(x.date), r.time(x.date), x.name, x.category?.name || '', x.durationMin, x.calories || 0, x.status, x.notes || '']));
    return pdf.stream(res, `${name}.pdf`, (doc, h) => {
      h.header('FITTRACK', 'Workout Report', sub);
      h.stats([['Completed sessions', d.stats.sessions], ['Total minutes', d.stats.minutes], ['Avg session (min)', d.stats.avg], ['Calories logged', d.stats.calories]]);
      h.bars('Completed workouts per week', d.weeks.map((w) => ({ label: w.label, value: w.workouts })));
      h.table('Sessions', [{ label: 'DATE', key: 'date', width: 62 }, { label: 'WORKOUT', key: 'name', width: 175 }, { label: 'TYPE', key: 'type', width: 85 }, { label: 'MIN', key: 'min', width: 45, align: 'right' }, { label: 'KCAL', key: 'kcal', width: 50, align: 'right' }, { label: 'STATUS', key: 'status', width: 70 }],
        d.rows.slice(0, 400).map((x) => ({ date: r.day(x.date), name: x.name, type: x.category?.name || '-', min: x.durationMin, kcal: x.calories || '-', status: x.status === 'completed' ? 'Completed' : 'Planned' })));
      h.footer(`${d.rows.length > 400 ? 'Showing the first 400 sessions. Use CSV for the full list. ' : ''}${note}`);
    }, { accent: ACCENT });
  }

  if (type === 'nutrition') {
    const d = await loadNutrition(u, r);
    if (format === 'csv') return sendCsv(['Date', 'Time', 'Meal', 'Food', 'Serving', 'Calories', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Fibre (g)'], d.entries.map((e) => [r.day(e.eatenAt), r.time(e.eatenAt), e.meal, e.name, e.servingLabel, e.kcal, e.protein, e.carbs, e.fat, e.fibre]));
    return pdf.stream(res, `${name}.pdf`, (doc, h) => {
      h.header('FITTRACK', 'Nutrition Report', sub);
      h.stats([['Days logged', d.stats.loggedDays], ['Avg calories / day', d.stats.kcal], ['Avg protein (g)', d.stats.protein], ['Avg water (glasses)', d.stats.water]]);
      h.table('Daily totals', [{ label: 'DATE', key: 'day', width: 80 }, { label: 'CALORIES', key: 'kcal', width: 75, align: 'right' }, { label: 'PROTEIN G', key: 'protein', width: 75, align: 'right' }, { label: 'CARBS G', key: 'carbs', width: 70, align: 'right' }, { label: 'FAT G', key: 'fat', width: 65, align: 'right' }, { label: 'WATER', key: 'water', width: 55, align: 'right' }, { label: 'ITEMS', key: 'entries', width: 50, align: 'right' }], d.rows);
      h.footer(`Averages are over the ${d.stats.loggedDays} day(s) you logged meals. Use CSV for every individual food entry. ${note}`);
    }, { accent: ACCENT });
  }

  if (type === 'progress') {
    const d = await loadProgress(u, r);
    if (format === 'csv') {
      const lines = [
        ...d.records.map((x) => [r.day(x.date), 'Measurement', METRICS[x.metric].label, x.value, METRICS[x.metric].unit, x.note || '']),
        ...d.prs.map((x) => [r.day(x.date), 'Personal record', x.name, x.kind === 'time' ? fmtTime(x.value) : x.value, x.kind === 'time' ? 'mm:ss' : PR_KINDS[x.kind].unit, x.note || '']),
        ...d.goals.map((g) => [r.day(g.createdAt), 'Goal', g.title, `${g.percent}%`, g.status, goalTarget(g)]),
      ];
      return sendCsv(['Date', 'Type', 'Name', 'Value', 'Unit / status', 'Note / target'], lines);
    }
    return pdf.stream(res, `${name}.pdf`, (doc, h) => {
      h.header('FITTRACK', 'Progress & Goals Report', sub);
      h.stats([['Entries logged', d.stats.entries], ['Personal records', d.stats.prs], ['Goals achieved', d.stats.achieved], ['Active goals', d.stats.active]]);
      h.table('Goals', GOAL_COLS, goalRows(d.goals));
      h.table('Personal records in this period', [{ label: 'DATE', key: 'date', width: 70 }, { label: 'EXERCISE / ACTIVITY', key: 'name', width: 250 }, { label: 'RESULT', key: 'value', width: 120, align: 'right' }], d.prs.map((x) => ({ date: r.day(x.date), name: x.name, value: prValue(x.kind, x.value) })));
      h.table('Measurements', [{ label: 'DATE', key: 'date', width: 70 }, { label: 'METRIC', key: 'metric', width: 150 }, { label: 'VALUE', key: 'value', width: 120, align: 'right' }, { label: 'NOTE', key: 'note', width: 120 }], d.records.slice(0, 300).map((x) => ({ date: r.day(x.date), metric: METRICS[x.metric].label, value: `${x.value} ${METRICS[x.metric].unit}`, note: x.note || '-' })));
      h.footer(note);
    }, { accent: ACCENT });
  }

  // full summary (PDF)
  const [w, n, p] = await Promise.all([loadWorkouts(u, r), loadNutrition(u, r), loadProgress(u, r)]);
  return pdf.stream(res, `${name}.pdf`, (doc, h) => {
    h.header('FITTRACK', 'Full Summary Report', sub);
    h.stats([['Workouts completed', w.stats.sessions], ['Active minutes', w.stats.minutes], ['Avg calories / day', n.stats.kcal], ['Goals achieved', p.stats.achieved]]);
    h.bars('Completed workouts per week', w.weeks.map((x) => ({ label: x.label, value: x.workouts })));
    h.table('Weekly overview', [{ label: 'WEEK', key: 'label', width: 50 }, { label: 'FROM', key: 'from', width: 90 }, { label: 'TO', key: 'to', width: 90 }, { label: 'WORKOUTS', key: 'workouts', width: 80, align: 'right' }, { label: 'MINUTES', key: 'minutes', width: 80, align: 'right' }], w.weeks);
    h.stats([['Days logged (meals)', n.stats.loggedDays], ['Avg protein (g)', n.stats.protein], ['Avg water (glasses)', n.stats.water], ['Measurements logged', p.stats.entries]]);
    h.table('Goals', GOAL_COLS, goalRows(p.goals.slice(0, 15)));
    h.table('Personal records in this period', [{ label: 'DATE', key: 'date', width: 70 }, { label: 'EXERCISE / ACTIVITY', key: 'name', width: 250 }, { label: 'RESULT', key: 'value', width: 120, align: 'right' }], p.prs.slice(0, 15).map((x) => ({ date: r.day(x.date), name: x.name, value: prValue(x.kind, x.value) })));
    h.footer(note);
  }, { accent: ACCENT });
});