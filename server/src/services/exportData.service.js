// server/src/services/exportData.service.js
// User ka apna data jama karta hai (sirf userId ka), export ke liye ek "pack" banata hai.
// Naya section chahiye? SECTIONS mein ek entry add karo (collect function + columns).
const User = require('../models/User');
const WorkoutSession = require('../models/WorkoutSession');
const WorkoutPlan = require('../models/WorkoutPlan');
const NutritionEntry = require('../models/NutritionEntry');
const WaterLog = require('../models/WaterLog');
const UserPreference = require('../models/UserPreference');
const { dayRange } = require('../utils/dates');

const MAX_ROWS = 20000; // ek section mein itni rows se zyada nahi (memory/size ki hifazat)

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
const dayFmt = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFmt = (tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const ageOf = (dob) => {
  if (!dob) return null;
  const d = new Date(dob);
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a -= 1;
  return a >= 0 && a < 130 ? a : null;
};

// Column: key, label, weight (chaudai ka andaza), type: text | int | dec
const col = (key, label, weight, type = 'text') => ({ key, label, weight, type });

const SECTIONS = {
  profile: {
    title: 'Profile',
    description: 'Your name, age, height, weight and account details.',
    columns: [col('field', 'Field', 3), col('value', 'Value', 7)],
    async collect({ userId }) {
      const u = await User.findById(userId).select('name username email dateOfBirth heightCm currentWeightKg location bio createdAt lastLoginAt');
      if (!u) return { rows: [] };
      const bmi = u.heightCm && u.currentWeightKg ? r1(u.currentWeightKg / (u.heightCm / 100) ** 2) : null;
      const d = (x) => (x ? new Date(x).toISOString().slice(0, 10) : '');
      const rows = [
        ['Name', u.name], ['Username', u.username], ['Email', u.email],
        ['Date of birth', d(u.dateOfBirth)], ['Age', ageOf(u.dateOfBirth)],
        ['Height (cm)', u.heightCm], ['Weight (kg)', u.currentWeightKg], ['BMI', bmi],
        ['Location', u.location], ['Bio', u.bio], ['Member since', d(u.createdAt)], ['Last login', d(u.lastLoginAt)],
      ].filter(([, v]) => v !== undefined && v !== null && v !== '').map(([field, value]) => ({ field, value }));
      return { rows };
    },
  },

  workouts: {
    title: 'Workouts',
    description: 'Every logged and planned workout with duration and calories.',
    columns: [col('date', 'Date', 2.2), col('time', 'Time', 1.4), col('name', 'Workout', 4), col('category', 'Category', 2.4), col('status', 'Status', 2), col('durationMin', 'Min', 1.2, 'int'), col('calories', 'kcal', 1.4, 'int'), col('routine', 'Routine', 3), col('notes', 'Notes', 4)],
    async collect({ userId, tz, dateQuery }) {
      const list = await WorkoutSession.find({ userId, ...dateQuery('date') }).sort({ date: -1 }).limit(MAX_ROWS + 1).populate('category', 'name').populate('routine', 'name');
      const truncated = list.length > MAX_ROWS;
      const df = dayFmt(tz); const tf = timeFmt(tz);
      const rows = list.slice(0, MAX_ROWS).map((s) => ({
        date: df.format(s.date), time: tf.format(s.date), name: s.name, category: s.category?.name || '',
        status: s.status === 'completed' ? 'Completed' : 'Planned', durationMin: s.durationMin, calories: s.calories || 0,
        routine: s.routine?.name || '', notes: s.notes || '',
      }));
      const done = list.filter((s) => s.status === 'completed');
      return {
        rows, truncated,
        stats: [
          { label: 'Workouts logged', value: list.length },
          { label: 'Completed', value: done.length },
          { label: 'Total workout minutes', value: done.reduce((a, s) => a + (s.durationMin || 0), 0) },
          { label: 'Calories burned (kcal)', value: done.reduce((a, s) => a + (s.calories || 0), 0) },
        ],
      };
    },
  },

  routines: {
    title: 'My Routines',
    description: 'Workout routines you created, with their exercises.',
    columns: [col('name', 'Routine', 3), col('category', 'Category', 2.4), col('level', 'Level', 1.8), col('exerciseCount', 'Exercises', 1.6, 'int'), col('exercises', 'Plan', 7), col('tags', 'Tags', 2.4), col('created', 'Created', 2.2)],
    async collect({ userId, tz }) {
      const list = await WorkoutPlan.find({ ownerType: 'user', ownerId: userId }).sort({ createdAt: -1 }).limit(MAX_ROWS + 1).populate('category', 'name').populate('exercises.exercise', 'name');
      const truncated = list.length > MAX_ROWS;
      const df = dayFmt(tz);
      const rows = list.slice(0, MAX_ROWS).map((p) => ({
        name: p.name, category: p.category?.name || '', level: p.level || '', exerciseCount: (p.exercises || []).length,
        exercises: (p.exercises || []).map((e) => `${e.exercise?.name || 'Exercise'} ${e.sets}x${e.reps}${e.weight ? ` @ ${e.weight} kg` : ''}`).join('; '),
        tags: (p.tags || []).join(', '), created: df.format(p.createdAt),
      }));
      return { rows, truncated, stats: [{ label: 'Personal routines', value: list.length }] };
    },
  },

  nutrition: {
    title: 'Nutrition Log',
    description: 'Every food you logged with calories and macros.',
    columns: [col('date', 'Date', 2.2), col('time', 'Time', 1.4), col('meal', 'Meal', 1.8), col('food', 'Food', 4), col('serving', 'Serving', 2.6), col('kcal', 'kcal', 1.3, 'int'), col('protein', 'P (g)', 1.3, 'dec'), col('carbs', 'C (g)', 1.3, 'dec'), col('fat', 'F (g)', 1.3, 'dec'), col('fibre', 'Fibre', 1.3, 'dec'), col('source', 'Source', 1.8)],
    async collect({ userId, tz, dateQuery }) {
      const list = await NutritionEntry.find({ userId, ...dateQuery('eatenAt') }).sort({ eatenAt: -1 }).limit(MAX_ROWS + 1);
      const truncated = list.length > MAX_ROWS;
      const df = dayFmt(tz); const tf = timeFmt(tz);
      const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
      const rows = list.slice(0, MAX_ROWS).map((e) => ({
        date: df.format(e.eatenAt), time: tf.format(e.eatenAt), meal: cap(e.meal), food: e.name, serving: e.servingLabel || '',
        kcal: Math.round(e.kcal), protein: r1(e.protein), carbs: r1(e.carbs), fat: r1(e.fat), fibre: r1(e.fibre), source: e.foodItem ? 'Database' : 'Custom',
      }));
      return { rows, truncated, stats: [{ label: 'Foods logged', value: list.length }], _entries: list };
    },
  },

  nutritionDaily: {
    title: 'Daily Nutrition Summary',
    description: 'Calories and macros added up for each day.',
    columns: [col('date', 'Date', 2.4), col('entries', 'Foods', 1.4, 'int'), col('kcal', 'kcal', 1.6, 'int'), col('target', 'Target %', 1.8, 'int'), col('protein', 'Protein (g)', 2, 'dec'), col('carbs', 'Carbs (g)', 2, 'dec'), col('fat', 'Fat (g)', 2, 'dec'), col('fibre', 'Fibre (g)', 2, 'dec')],
    async collect({ userId, tz, dateQuery, shared, prefs }) {
      const list = shared.nutritionEntries || (await NutritionEntry.find({ userId, ...dateQuery('eatenAt') }).sort({ eatenAt: -1 }).limit(MAX_ROWS + 1));
      const df = dayFmt(tz);
      const byDay = new Map();
      for (const e of list.slice(0, MAX_ROWS)) {
        const k = df.format(e.eatenAt);
        const d = byDay.get(k) || { date: k, entries: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };
        d.entries += 1; d.kcal += e.kcal; d.protein += e.protein; d.carbs += e.carbs; d.fat += e.fat; d.fibre += e.fibre;
        byDay.set(k, d);
      }
      const goal = prefs.nutritionTargets.calories;
      const rows = [...byDay.values()].sort((a, b) => (a.date < b.date ? 1 : -1)).map((d) => ({
        date: d.date, entries: d.entries, kcal: Math.round(d.kcal), target: goal ? Math.round((d.kcal / goal) * 100) : 0,
        protein: r1(d.protein), carbs: r1(d.carbs), fat: r1(d.fat), fibre: r1(d.fibre),
      }));
      const n = rows.length || 1;
      const avg = (k) => (rows.length ? r1(rows.reduce((a, r) => a + r[k], 0) / n) : 0);
      return {
        rows,
        stats: [
          { label: 'Days with food logged', value: rows.length },
          { label: 'Average calories per day (kcal)', value: Math.round(avg('kcal')) },
          { label: 'Average protein per day (g)', value: avg('protein') },
        ],
      };
    },
  },

  water: {
    title: 'Water Intake',
    description: 'Glasses of water you logged each day.',
    columns: [col('date', 'Date', 3), col('glasses', 'Glasses', 2, 'int'), col('goal', 'Daily goal', 2, 'int'), col('done', 'Goal met', 2)],
    async collect({ userId, from, to, prefs }) {
      const q = { userId };
      if (from || to) q.day = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
      const list = await WaterLog.find(q).sort({ day: -1 }).limit(MAX_ROWS + 1);
      const goal = prefs.nutritionTargets.water;
      const rows = list.slice(0, MAX_ROWS).map((w) => ({ date: w.day, glasses: w.glasses, goal, done: w.glasses >= goal ? 'Yes' : 'No' }));
      const avg = rows.length ? r1(rows.reduce((a, r) => a + r.glasses, 0) / rows.length) : 0;
      return { rows, truncated: list.length > MAX_ROWS, stats: [{ label: 'Days with water logged', value: rows.length }, { label: 'Average glasses per day', value: avg }] };
    },
  },

  targets: {
    title: 'Daily Targets',
    description: 'Your calorie, macro and water targets.',
    columns: [col('field', 'Target', 4), col('value', 'Value', 3)],
    async collect({ prefs }) {
      const t = prefs.nutritionTargets;
      return { rows: [{ field: 'Calories (kcal)', value: t.calories }, { field: 'Protein (g)', value: t.protein }, { field: 'Carbs (g)', value: t.carbs }, { field: 'Fat (g)', value: t.fat }, { field: 'Water (glasses)', value: t.water }] };
    },
  },
};

exports.SECTION_KEYS = Object.keys(SECTIONS);
exports.SECTION_INFO = Object.fromEntries(Object.entries(SECTIONS).map(([k, s]) => [k, { title: s.title, description: s.description }]));
exports.MAX_ROWS = MAX_ROWS;

// from/to ('YYYY-MM-DD', user ke apne din) -> Mongo date query
const makeDateQuery = (from, to, tz) => {
  const start = from ? dayRange(from, tz)[0] : null;
  const end = to ? dayRange(to, tz)[1] : null;
  return (field) => (start || end ? { [field]: { ...(start && { $gte: start }), ...(end && { $lt: end }) } } : {});
};

// Export ka poora "pack": meta + summary + chune hue sections
exports.collect = async (userId, { sections, from, to, tz }) => {
  const dateQuery = makeDateQuery(from, to, tz);
  const prefs = await UserPreference.forUser(userId);
  const shared = {};
  const out = [];
  let truncated = false;

  // nutrition pehle (daily summary uski rows dobara use kar sakta hai)
  const order = ['profile', 'workouts', 'routines', 'nutrition', 'nutritionDaily', 'water', 'targets'].filter((k) => sections.includes(k));
  for (const key of order) {
    const def = SECTIONS[key];
    const res = await def.collect({ userId, tz, from, to, dateQuery, prefs, shared });
    if (res._entries) shared.nutritionEntries = res._entries;
    if (res.truncated) truncated = true;
    out.push({ key, title: def.title, description: def.description, columns: def.columns, rows: res.rows, stats: res.stats || [], truncated: !!res.truncated });
  }

  const u = await User.findById(userId).select('name email username');
  return {
    meta: {
      title: 'FitTrack Data Export',
      user: { name: u?.name || '', email: u?.email || '', username: u?.username || '' },
      generatedAt: new Date().toISOString(),
      tz,
      range: from || to ? { from: from || null, to: to || null } : null,
      truncated,
      maxRows: MAX_ROWS,
    },
    summary: out.flatMap((s) => s.stats),
    sections: out.map(({ stats, ...rest }) => rest),
    totalRows: out.reduce((a, s) => a + s.rows.length, 0),
  };
};

// Export page par har section mein kitni rows aayengi (sirf ginti, data nahi)
exports.counts = async (userId, { from, to, tz }) => {
  const dateQuery = makeDateQuery(from, to, tz);
  const byDay = (f) => ({ $dateToString: { format: '%Y-%m-%d', date: f, timezone: tz } });
  const [workouts, routines, nutrition, days, water] = await Promise.all([
    WorkoutSession.countDocuments({ userId, ...dateQuery('date') }),
    WorkoutPlan.countDocuments({ ownerType: 'user', ownerId: userId }),
    NutritionEntry.countDocuments({ userId, ...dateQuery('eatenAt') }),
    NutritionEntry.aggregate([{ $match: { userId, ...dateQuery('eatenAt') } }, { $group: { _id: byDay('$eatenAt') } }, { $count: 'n' }]),
    WaterLog.countDocuments({ userId, ...(from || to ? { day: { ...(from && { $gte: from }), ...(to && { $lte: to }) } } : {}) }),
  ]);
  return { profile: 1, workouts, routines, nutrition, nutritionDaily: days[0]?.n || 0, water, targets: 5 };
};