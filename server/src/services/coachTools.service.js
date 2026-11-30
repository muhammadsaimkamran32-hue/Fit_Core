// Chatbot ke "haath". userId hamesha ctx se aata hai (login session), AI ke input se kabhi nahi.
// Zaroori badlav: AI ab food KHUD save nahi karta. Wo sirf options ka card dikhata hai; save user ke confirm par hota hai.
const Exercise = require('../models/Exercise');
const NutritionEntry = require('../models/NutritionEntry');
const WorkoutSession = require('../models/WorkoutSession');
const WorkoutCategory = require('../models/WorkoutCategory');
const WorkoutPlan = require('../models/WorkoutPlan');
const WaterLog = require('../models/WaterLog');
const ProgressRecord = require('../models/ProgressRecord');
const Goal = require('../models/Goal');
const UserPreference = require('../models/UserPreference');
const { MEALS, MUSCLE_GROUPS } = require('../config/constants');
const { METRICS, MEASUREMENTS } = require('../config/metrics');
const { dayRange, dayKeys } = require('../utils/dates');
const { str, escapeRegex } = require('../utils/sanitize');
const goalService = require('./goal.service');
const { searchFoods } = require('./foodSearch.service');
const { WORKOUT_HOUR, r1, fail, newId, oid, num, optNum, todayKey, addDays, validDay, weekdayLabel, whenOn, dayTotals, syncWeight } = require('./coachUtil.service');

const MAX_ROUTINES = 50;
const card = (type, data) => ({ id: newId(), type, data });

async function resolveCategory(name) {
  const cats = await WorkoutCategory.find({ active: true }).sort({ order: 1 });
  const n = str(name).toLowerCase();
  const hit = n && (cats.find((c) => c.key === n || c.name.toLowerCase() === n) || cats.find((c) => c.name.toLowerCase().includes(n) || n.includes(c.name.toLowerCase())));
  if (!hit) fail(`Unknown workout category "${name}". Available: ${cats.map((c) => c.name).join(', ') || 'none'}`);
  return hit;
}

async function resolveExercise(name) {
  const n = str(name);
  if (!n) return null;
  return (await Exercise.findOne({ active: true, name: new RegExp(`^${escapeRegex(n)}$`, 'i') })) || (await Exercise.findOne({ active: true, name: new RegExp(escapeRegex(n), 'i') }));
}

const hourIn = (tz) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
const guessMeal = (tz) => { const h = hourIn(tz); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 21 ? 'dinner' : 'snack'; };

// AI ke diye hue meal items ko card ke liye saaf/validate karna
function cleanItem(m) {
  const meal = String(m.meal || '').toLowerCase();
  if (!MEALS.includes(meal)) fail(`meal must be one of: ${MEALS.join(', ')}`);
  const name = str(m.name).slice(0, 80);
  if (!name) fail('Each meal item needs a name');
  return {
    meal, name, serving: str(m.serving).slice(0, 40),
    kcal: Math.round(num(m.kcal, 0, 5000, `kcal for "${name}"`)), protein: r1(optNum(m.protein, 0, 500, 'protein')), carbs: r1(optNum(m.carbs, 0, 1000, 'carbs')), fat: r1(optNum(m.fat, 0, 400, 'fat')),
  };
}
const mealProps = {
  meal: { type: 'string', enum: MEALS },
  name: { type: 'string' },
  serving: { type: 'string', description: "jaise '1 plate' ya '2 rotis'" },
  kcal: { type: 'number' },
  protein: { type: 'number' },
  carbs: { type: 'number' },
  fat: { type: 'number' },
};

/* ---------------- day report (chatbot + chart card) ---------------- */
async function buildDayReport(ctx, day) {
  const { userId, tz } = ctx;
  const [start, end] = dayRange(day, tz);
  const [meals, sessions, water, progress, prefs] = await Promise.all([
    NutritionEntry.find({ userId, eatenAt: { $gte: start, $lt: end } }).sort({ eatenAt: 1 }),
    WorkoutSession.find({ userId, date: { $gte: start, $lt: end } }).sort({ date: 1 }).populate('category', 'name'),
    WaterLog.findOne({ userId, day }),
    ProgressRecord.find({ userId, date: { $gte: start, $lt: end } }).sort({ date: 1 }),
    UserPreference.forUser(userId),
  ]);
  const t = prefs.nutritionTargets;
  const sum = (list, k) => r1(list.reduce((a, x) => a + (x[k] || 0), 0));
  const done = sessions.filter((s) => s.status === 'completed');
  return {
    day,
    label: weekdayLabel(day, tz),
    isToday: day === todayKey(tz),
    empty: !meals.length && !sessions.length && !progress.length && !(water?.glasses > 0),
    nutrition: {
      totals: { kcal: sum(meals, 'kcal'), protein: sum(meals, 'protein'), carbs: sum(meals, 'carbs'), fat: sum(meals, 'fat'), fibre: sum(meals, 'fibre') },
      targets: { calories: t.calories, protein: t.protein, carbs: t.carbs, fat: t.fat, water: t.water },
      byMeal: MEALS.map((m) => ({ meal: m, kcal: Math.round(sum(meals.filter((e) => e.meal === m), 'kcal')) })),
      entries: meals.map((e) => ({ id: String(e._id), meal: e.meal, name: e.name, servingLabel: e.servingLabel, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, source: e.source || null, at: e.eatenAt })),
    },
    workouts: {
      count: done.length,
      totalMin: done.reduce((a, s) => a + s.durationMin, 0),
      burned: Math.round(done.reduce((a, s) => a + (s.calories || 0), 0)),
      items: sessions.map((s) => ({ id: String(s._id), name: s.name, category: s.category?.name || '', durationMin: s.durationMin, calories: s.calories || 0, status: s.status, notes: s.notes || '', at: s.date })),
    },
    water: { glasses: water?.glasses || 0, target: t.water },
    progress: progress.map((p) => ({ metric: p.metric, label: METRICS[p.metric]?.label || p.metric, unit: METRICS[p.metric]?.unit || '', value: p.value })),
  };
}

/* ---------------- tools ---------------- */
const tools = [
  {
    name: 'get_overview',
    description: "User ka snapshot: aaj ka nutrition/workout/water, pichhle 7 din ka trend, targets, active goals, latest weight, haal ke foods aur apne routines. Daily plan ya suggestion dene se PEHLE ye call karo.",
    input_schema: { type: 'object', properties: {} },
    async run(_input, ctx) {
      const { userId, tz } = ctx;
      const keys = dayKeys(7, tz);
      const from = dayRange(keys[0], tz)[0];
      const to = dayRange(keys[6], tz)[1];
      const fmt = (field) => ({ $dateToString: { format: '%Y-%m-%d', date: field, timezone: tz } });
      const [nut, wk, prefs, weights, goals, recent, routines, water] = await Promise.all([
        NutritionEntry.aggregate([
          { $match: { userId, eatenAt: { $gte: from, $lt: to } } },
          { $group: { _id: fmt('$eatenAt'), kcal: { $sum: '$kcal' }, protein: { $sum: '$protein' }, carbs: { $sum: '$carbs' }, fat: { $sum: '$fat' } } },
        ]),
        WorkoutSession.aggregate([
          { $match: { userId, status: 'completed', date: { $gte: from, $lt: to } } },
          { $group: { _id: fmt('$date'), count: { $sum: 1 }, minutes: { $sum: '$durationMin' }, calories: { $sum: '$calories' } } },
        ]),
        UserPreference.forUser(userId),
        ProgressRecord.find({ userId, metric: 'weight' }).sort({ date: -1 }).limit(3),
        Goal.find({ userId, status: 'active' }).sort({ createdAt: -1 }).limit(5),
        NutritionEntry.find({ userId }).sort({ eatenAt: -1 }).limit(40),
        WorkoutPlan.find({ ownerType: 'user', ownerId: userId }).sort({ updatedAt: -1 }).limit(8).populate('category', 'name').populate('exercises.exercise', 'name'),
        WaterLog.findOne({ userId, day: keys[6] }),
      ]);
      const nm = Object.fromEntries(nut.map((x) => [x._id, x]));
      const wm = Object.fromEntries(wk.map((x) => [x._id, x]));
      const seen = new Set();
      const recentFoods = [];
      for (const e of recent) {
        const k = e.name.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        recentFoods.push({ name: e.name, meal: e.meal, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat });
        if (recentFoods.length === 10) break;
      }
      const t = prefs.nutritionTargets;
      const td = nm[keys[6]];
      return {
        result: {
          today: keys[6],
          targets: { calories: t.calories, protein: t.protein, carbs: t.carbs, fat: t.fat, water_glasses: t.water },
          today_so_far: { kcal: Math.round(td?.kcal || 0), protein: r1(td?.protein), carbs: r1(td?.carbs), fat: r1(td?.fat), water_glasses: water?.glasses || 0, workouts: wm[keys[6]]?.count || 0 },
          last_7_days: keys.map((d) => ({ date: d, kcal: Math.round(nm[d]?.kcal || 0), workouts: wm[d]?.count || 0, workout_minutes: wm[d]?.minutes || 0 })),
          weight_kg: { latest: weights[0]?.value ?? ctx.user.currentWeightKg ?? null, previous: weights[1]?.value ?? null },
          height_cm: ctx.user.heightCm ?? null,
          active_goals: goals.map((g) => ({ title: g.title, type: g.type, target: g.targetValue, current: g.currentValue, percent: g.percent })),
          recent_foods: recentFoods,
          my_routines: routines.map((p) => ({ name: p.name, category: p.category?.name, exercises: p.exercises.map((x) => `${x.exercise?.name} ${x.sets}x${x.reps}`).slice(0, 8) })),
        },
      };
    },
  },
  {
    name: 'get_day_report',
    description: "Kisi bhi ek din ka poora record (khana, workouts, water, progress). Chat mein chart card khud dikhta hai. Result mein entry/workout ids hote hain (delete ke liye).",
    input_schema: { type: 'object', properties: { date: { type: 'string', description: 'YYYY-MM-DD (user ke timezone ki date)' } }, required: ['date'] },
    async run(input, ctx) {
      const rep = await buildDayReport(ctx, validDay(input.date));
      return { card: card('day_report', rep), result: rep };
    },
  },
  {
    name: 'find_food_options',
    description:
      "User jab koi khana add karna chahe to ye call karo. Ye FitTrack database aur online (USDA) dono mein dhoondta hai aur user ko selection card dikhata hai (database / online / custom). Ye kuch SAVE nahi karta. Food ka saaf naam do (jaise 'beef biryani').",
    input_schema: { type: 'object', properties: { query: { type: 'string', description: 'food ka naam' }, meal: { type: 'string', enum: MEALS }, date: { type: 'string', description: 'YYYY-MM-DD, na do to aaj' } }, required: ['query'] },
    async run(input, ctx) {
      const query = str(input.query).slice(0, 60);
      if (!query) fail('query is required');
      const meal = MEALS.includes(String(input.meal || '').toLowerCase()) ? String(input.meal).toLowerCase() : guessMeal(ctx.tz);
      const day = input.date ? validDay(input.date) : todayKey(ctx.tz);
      const found = await searchFoods(query, 'all');
      return {
        card: card('food_options', { query, meal, date: day, database: found.database, online: found.online }),
        result: {
          options_card_shown_to_user: true,
          database_matches: found.database.items.length,
          online_status: found.online.status,
          online_matches: found.online.items.length,
          instruction: 'Nothing is saved yet. Tell the user in one short line to choose an option in the card. Do not repeat the nutrition numbers.',
        },
      };
    },
  },
  {
    name: 'find_workout_options',
    description: "Workout add karne ke liye exercise catalogue se options ka card dikhata hai (user select/edit karke confirm karta hai). Ye kuch SAVE nahi karta. muscle_group ya query do.",
    input_schema: { type: 'object', properties: { muscle_group: { type: 'string', enum: MUSCLE_GROUPS }, query: { type: 'string', description: 'exercise ka naam ya equipment' }, date: { type: 'string' } } },
    async run(input, ctx) {
      const f = { active: true };
      if (input.muscle_group) { if (!MUSCLE_GROUPS.includes(input.muscle_group)) fail(`muscle_group must be one of: ${MUSCLE_GROUPS.join(', ')}`); f.muscleGroup = input.muscle_group; }
      const q = str(input.query).slice(0, 40);
      if (q) { const rx = new RegExp(escapeRegex(q), 'i'); f.$or = [{ name: rx }, { equipment: rx }]; }
      if (!f.muscleGroup && !q) fail('Give a muscle_group or a query');
      const [items, cats] = await Promise.all([Exercise.find(f).sort({ name: 1 }).limit(12).populate('category', 'name'), WorkoutCategory.find({ active: true }).sort({ order: 1 })]);
      if (!items.length) return { result: { found: 0, note: 'No matching exercises in the database. Tell the user and suggest another muscle group.', available_muscle_groups: MUSCLE_GROUPS } };
      const day = input.date ? validDay(input.date) : todayKey(ctx.tz);
      const label = input.muscle_group || q;
      return {
        card: card('workout_options', {
          title: `${label[0].toUpperCase()}${label.slice(1)} workout`,
          date: day,
          categories: cats.map((c) => ({ id: String(c._id), name: c.name })),
          exercises: items.map((e) => ({ id: String(e._id), name: e.name, muscleGroup: e.muscleGroup, equipment: e.equipment, categoryId: String(e.category?._id || e.category), categoryName: e.category?.name || '', sets: 3, reps: 10, weightKg: 0 })),
        }),
        result: { options_card_shown_to_user: true, exercises_found: items.length, instruction: 'Nothing is saved yet. Tell the user in one short line to select exercises and confirm in the card.' },
      };
    },
  },
  {
    name: 'show_daily_plan',
    description: "Aaj ka plan structured card mein dikhao (meals + workout + water + tips). Ye sirf SUGGESTION hai, kuch save nahi hota. Pehle get_overview call karo. Calories andaza (estimate) hoti hain.",
    input_schema: {
      type: 'object',
      properties: {
        meals: { type: 'array', minItems: 1, maxItems: 10, items: { type: 'object', properties: mealProps, required: ['meal', 'name', 'kcal'] } },
        workout: { type: 'object', properties: { name: { type: 'string' }, category: { type: 'string' }, duration_min: { type: 'number' }, exercises: { type: 'array', maxItems: 8, items: { type: 'object', properties: { name: { type: 'string' }, sets: { type: 'number' }, reps: { type: 'number' } }, required: ['name'] } } } },
        water_glasses: { type: 'number' },
        tips: { type: 'array', maxItems: 4, items: { type: 'string' } },
      },
      required: ['meals'],
    },
    async run(input, ctx) {
      const day = todayKey(ctx.tz);
      const [s, e] = dayRange(day, ctx.tz);
      const [actual, prefs, done] = await Promise.all([dayTotals(ctx, day), UserPreference.forUser(ctx.userId), WorkoutSession.countDocuments({ userId: ctx.userId, status: 'completed', date: { $gte: s, $lt: e } })]);
      const meals = (Array.isArray(input.meals) ? input.meals : []).slice(0, 10).map(cleanItem);
      if (!meals.length) fail('meals is required');
      const w = input.workout && typeof input.workout === 'object' ? input.workout : null;
      const workout = w && str(w.name) ? {
        name: str(w.name).slice(0, 80), category: str(w.category).slice(0, 30), durationMin: Math.round(optNum(w.duration_min, 0, 600, 'duration_min')),
        exercises: (Array.isArray(w.exercises) ? w.exercises : []).slice(0, 8).map((x) => ({ name: str(x.name).slice(0, 50), sets: Math.round(optNum(x.sets, 0, 20, 'sets')), reps: Math.round(optNum(x.reps, 0, 100, 'reps')) })).filter((x) => x.name),
      } : null;
      const t = prefs.nutritionTargets;
      return {
        card: card('daily_plan', {
          date: day, label: weekdayLabel(day, ctx.tz), meals,
          planned: { kcal: meals.reduce((a, m) => a + m.kcal, 0), protein: r1(meals.reduce((a, m) => a + m.protein, 0)) },
          actual: { ...actual, workoutsDone: done },
          targets: { calories: t.calories, protein: t.protein, carbs: t.carbs, fat: t.fat, water: t.water },
          workout, water: input.water_glasses ? Math.round(optNum(input.water_glasses, 0, 30, 'water_glasses')) : t.water,
          tips: (Array.isArray(input.tips) ? input.tips : []).slice(0, 4).map((x) => str(x).slice(0, 140)).filter(Boolean),
        }),
        result: { plan_card_shown_to_user: true, saved: false, instruction: 'The plan is only a suggestion. Tell the user in one short line they can review and add the meals from the card.' },
      };
    },
  },
  {
    name: 'propose_meals',
    description: "Jab user kahe 'ye saare meals add kar do' (plan ya meal pack): items ko review card mein dikhao. User review/edit karke confirm karega tab save hoga. Ye khud kuch SAVE nahi karta.",
    input_schema: { type: 'object', properties: { date: { type: 'string', description: 'YYYY-MM-DD, na do to aaj' }, title: { type: 'string' }, items: { type: 'array', minItems: 1, maxItems: 15, items: { type: 'object', properties: mealProps, required: ['meal', 'name', 'kcal'] } } }, required: ['items'] },
    async run(input, ctx) {
      const items = (Array.isArray(input.items) ? input.items : []).slice(0, 15).map(cleanItem);
      if (!items.length) fail('items is required');
      const day = input.date ? validDay(input.date) : todayKey(ctx.tz);
      return {
        card: card('meal_review', { date: day, title: str(input.title).slice(0, 60) || 'Review meals', items }),
        result: { review_card_shown_to_user: true, saved: false, instruction: 'Nothing is saved yet. Tell the user in one short line to review and confirm in the card.' },
      };
    },
  },
  {
    name: 'log_workout',
    description: "Workout seedha save karo, sirf tab jab user ne poori detail khud di ho (naam, type, duration). Warna find_workout_options use karo. Future date par plan ban jata hai. Duplicate entry nahi banti.",
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        category: { type: 'string', description: "Workout type, jaise Strength ya Cardio" },
        duration_min: { type: 'number' },
        calories_burned: { type: 'number' },
        date: { type: 'string', description: 'YYYY-MM-DD. Na do to aaj.' },
        time: { type: 'string', description: 'HH:MM 24h (optional)' },
        notes: { type: 'string' },
        exercises: { type: 'array', maxItems: 20, items: { type: 'object', properties: { name: { type: 'string' }, sets: { type: 'number' }, reps: { type: 'number' }, weight_kg: { type: 'number' } }, required: ['name'] } },
      },
      required: ['name', 'category', 'duration_min'],
    },
    async run(input, ctx) {
      const name = str(input.name).slice(0, 80);
      if (!name) fail('name is required');
      const cat = await resolveCategory(input.category);
      const duration = Math.round(num(input.duration_min, 1, 600, 'duration_min'));
      const calories = input.calories_burned === undefined ? 0 : Math.round(num(input.calories_burned, 0, 5000, 'calories_burned'));
      const day = input.date ? validDay(input.date) : todayKey(ctx.tz);
      if (day > addDays(todayKey(ctx.tz), 60)) fail('Workouts can be planned up to 60 days ahead.');
      const date = whenOn(day, ctx.tz, WORKOUT_HOUR, input.time);
      const ex = (Array.isArray(input.exercises) ? input.exercises : []).slice(0, 20).map((x) => {
        const bits = [str(x.name).slice(0, 40)];
        if (x.sets && x.reps) bits.push(`${Math.round(x.sets)}x${Math.round(x.reps)}`);
        else if (x.reps) bits.push(`${Math.round(x.reps)} reps`);
        if (x.weight_kg) bits.push(`@ ${r1(x.weight_kg)}kg`);
        return bits.join(' ');
      }).filter(Boolean);
      const notes = [ex.join('; '), str(input.notes)].filter(Boolean).join(' | ').slice(0, 300);
      const status = date.getTime() > Date.now() ? 'planned' : 'completed';
      const dup = await WorkoutSession.findOne({ userId: ctx.userId, name, date, createdAt: { $gte: new Date(Date.now() - 5 * 60000) } });
      if (dup) return { result: { already_added: true, workout_id: String(dup._id), name } };
      const s = await WorkoutSession.create({ userId: ctx.userId, name, category: cat._id, durationMin: duration, calories, date, notes, status });
      return {
        action: { id: newId(), kind: 'workout', label: `${status === 'planned' ? 'Workout planned' : 'Workout added'}: ${name} · ${duration} min${calories ? ` · ${calories} kcal` : ''}`, refs: [String(s._id)] },
        result: { workout_id: String(s._id), name, category: cat.name, duration_min: duration, calories_burned: calories, status, date: day },
      };
    },
  },
  {
    name: 'create_routine',
    description: "User ke liye naya workout routine (exercise list ke saath). Exercise naam catalogue se match hote hain; jo na milen wo skip hote hain.",
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        category: { type: 'string' },
        exercises: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'object', properties: { name: { type: 'string' }, sets: { type: 'number' }, reps: { type: 'number' }, weight_kg: { type: 'number' } }, required: ['name'] } },
      },
      required: ['name', 'category', 'exercises'],
    },
    async run(input, ctx) {
      if ((await WorkoutPlan.countDocuments({ ownerType: 'user', ownerId: ctx.userId })) >= MAX_ROUTINES) fail(`You can keep up to ${MAX_ROUTINES} routines.`);
      const name = str(input.name).slice(0, 80);
      if (!name) fail('name is required');
      const cat = await resolveCategory(input.category);
      const rows = [];
      const skipped = [];
      for (const x of (Array.isArray(input.exercises) ? input.exercises : []).slice(0, 20)) {
        const ex = await resolveExercise(x.name);
        if (!ex) { skipped.push(str(x.name)); continue; }
        rows.push({ exercise: ex._id, sets: Math.min(20, Math.max(1, Math.round(Number(x.sets) || 3))), reps: Math.min(100, Math.max(1, Math.round(Number(x.reps) || 10))), weight: Math.min(1000, Math.max(0, Number(x.weight_kg) || 0)) });
      }
      if (!rows.length) fail(`None of the exercises exist in the catalogue (${skipped.join(', ')}).`);
      const p = await WorkoutPlan.create({ name, category: cat._id, exercises: rows, ownerType: 'user', ownerId: ctx.userId });
      return {
        action: { id: newId(), kind: 'routine', label: `Routine created: ${name} (${rows.length} exercises)`, refs: [String(p._id)] },
        result: { routine_id: String(p._id), name, exercises_added: rows.length, skipped_not_in_catalogue: skipped },
      };
    },
  },
  {
    name: 'log_water',
    description: "Paani ke glasses: mode 'add' (pehle se zyada) ya 'set' (exact total).",
    input_schema: { type: 'object', properties: { glasses: { type: 'number' }, mode: { type: 'string', enum: ['add', 'set'] }, date: { type: 'string' } }, required: ['glasses'] },
    async run(input, ctx) {
      const day = input.date ? validDay(input.date) : todayKey(ctx.tz);
      if (day > todayKey(ctx.tz)) fail('Water can only be logged for today or earlier days.');
      const g = Math.round(num(input.glasses, 0, 30, 'glasses'));
      const cur = await WaterLog.findOne({ userId: ctx.userId, day });
      const prev = cur?.glasses || 0;
      const next = Math.min(30, input.mode === 'set' ? g : prev + g);
      await WaterLog.findOneAndUpdate({ userId: ctx.userId, day }, { $set: { glasses: next } }, { upsert: true, returnDocument: 'after' });
      const prefs = await UserPreference.forUser(ctx.userId);
      return {
        action: { id: newId(), kind: 'water', label: `Water: ${next} glass${next === 1 ? '' : 'es'} (target ${prefs.nutritionTargets.water})`, refs: [day], prev },
        result: { date: day, glasses: next, target: prefs.nutritionTargets.water },
      };
    },
  },
  {
    name: 'log_progress',
    description: `Progress entry: metric ${Object.keys(METRICS).join(', ')}. Units: weight kg, bodyFat %, measurements cm, distance km.`,
    input_schema: { type: 'object', properties: { metric: { type: 'string', enum: Object.keys(METRICS) }, value: { type: 'number' }, date: { type: 'string' }, note: { type: 'string' } }, required: ['metric', 'value'] },
    async run(input, ctx) {
      const m = METRICS[input.metric];
      if (!m) fail(`metric must be one of: ${Object.keys(METRICS).join(', ')}`);
      const value = num(input.value, m.min, m.max, `${m.label} (${m.unit})`);
      const day = input.date ? validDay(input.date) : todayKey(ctx.tz);
      if (day > todayKey(ctx.tz)) fail('Progress can only be logged for today or earlier days.');
      const rec = await ProgressRecord.create({ userId: ctx.userId, metric: input.metric, value, date: whenOn(day, ctx.tz, 9), note: str(input.note).slice(0, 100) });
      if (input.metric === 'weight') await syncWeight(ctx.user);
      await goalService.evaluate(ctx.userId);
      return {
        action: { id: newId(), kind: 'progress', label: `${m.label} logged: ${value} ${m.unit}`, refs: [String(rec._id)] },
        result: { record_id: String(rec._id), metric: input.metric, value, unit: m.unit, date: day },
      };
    },
  },
  {
    name: 'create_goal',
    description: "Goal banao. type: 'weight' (target kg), 'workout_frequency' (target workouts per week) ya 'measurement' (metric + target cm). Start value user ke latest record se li jati hai.",
    input_schema: { type: 'object', properties: { type: { type: 'string', enum: ['weight', 'workout_frequency', 'measurement'] }, target: { type: 'number' }, metric: { type: 'string', enum: MEASUREMENTS }, title: { type: 'string' }, deadline: { type: 'string', description: 'YYYY-MM-DD (optional)' } }, required: ['type', 'target'] },
    async run(input, ctx) {
      const type = input.type;
      let doc;
      if (type === 'workout_frequency') {
        const t = Math.round(num(input.target, 1, 14, 'target (workouts per week)'));
        doc = { type, title: str(input.title).slice(0, 80) || `${t} workouts per week`, startValue: 0, targetValue: t };
      } else if (type === 'weight' || type === 'measurement') {
        const metric = type === 'weight' ? 'weight' : input.metric;
        if (!METRICS[metric] || (type === 'measurement' && !MEASUREMENTS.includes(metric))) fail(`metric must be one of: ${MEASUREMENTS.join(', ')}`);
        const m = METRICS[metric];
        const t = num(input.target, m.min, m.max, `target (${m.unit})`);
        const last = await ProgressRecord.findOne({ userId: ctx.userId, metric }).sort({ date: -1 });
        const start = last?.value ?? (metric === 'weight' ? ctx.user.currentWeightKg : undefined);
        if (start === undefined || start === null) fail(`No ${m.label} record yet. Log the current ${m.label} first (log_progress), then create the goal.`);
        doc = { type, metric, title: str(input.title).slice(0, 80) || `${m.label} ${t} ${m.unit}`, startValue: start, targetValue: t };
      } else {
        fail('type must be weight, workout_frequency or measurement');
      }
      if (input.deadline) doc.deadline = new Date(`${validDay(input.deadline)}T23:59:59Z`);
      const g = await Goal.create({ ...doc, userId: ctx.userId, currentValue: doc.startValue });
      await goalService.evaluate(ctx.userId);
      return {
        action: { id: newId(), kind: 'goal', label: `Goal created: ${g.title}`, refs: [String(g._id)] },
        result: { goal_id: String(g._id), title: g.title, start: g.startValue, target: g.targetValue },
      };
    },
  },
  {
    name: 'set_nutrition_targets',
    description: "Daily targets badlo (jo fields do wahi badlengi): calories, protein, carbs, fat (grams), water (glasses). Sirf tab jab user khud kahe.",
    input_schema: { type: 'object', properties: { calories: { type: 'number' }, protein: { type: 'number' }, carbs: { type: 'number' }, fat: { type: 'number' }, water: { type: 'number' } } },
    async run(input, ctx) {
      const lim = { calories: [800, 8000], protein: [0, 500], carbs: [0, 1000], fat: [0, 400], water: [1, 30] };
      const prefs = await UserPreference.forUser(ctx.userId);
      const old = { calories: prefs.nutritionTargets.calories, protein: prefs.nutritionTargets.protein, carbs: prefs.nutritionTargets.carbs, fat: prefs.nutritionTargets.fat, water: prefs.nutritionTargets.water };
      const next = { ...old };
      let changed = 0;
      for (const k of Object.keys(lim)) {
        if (input[k] === undefined) continue;
        next[k] = Math.round(num(input[k], lim[k][0], lim[k][1], k));
        changed += 1;
      }
      if (!changed) fail('Give at least one target to change');
      prefs.nutritionTargets = next;
      await prefs.save();
      return { action: { id: newId(), kind: 'targets', label: `Targets updated: ${next.calories} kcal · P ${next.protein}g · C ${next.carbs}g · F ${next.fat}g`, refs: [], prev: old }, result: { targets: next } };
    },
  },
  {
    name: 'delete_entries',
    description: "Nutrition entries ya workouts delete karo (ids get_day_report se). Sirf tab jab user saaf kahe 'delete/hata do'. Is ka undo nahi hota.",
    input_schema: { type: 'object', properties: { kind: { type: 'string', enum: ['nutrition', 'workout'] }, ids: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 30 } }, required: ['kind', 'ids'] },
    async run(input, ctx) {
      const ids = (Array.isArray(input.ids) ? input.ids : []).filter(oid).slice(0, 30);
      if (!ids.length) fail('No valid ids');
      const Model = input.kind === 'workout' ? WorkoutSession : input.kind === 'nutrition' ? NutritionEntry : fail('kind must be nutrition or workout');
      const r = await Model.deleteMany({ _id: { $in: ids }, userId: ctx.userId }); // sirf apni
      return { action: { id: newId(), kind: 'deleted', label: `Deleted ${r.deletedCount} ${input.kind === 'workout' ? 'workout(s)' : 'food entr(ies)'}`, refs: [] }, result: { deleted: r.deletedCount } };
    },
  },
];

const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
const toolDefs = tools.map(({ name, description, input_schema }) => ({ name, description, input_schema }));

async function runTool(name, input, ctx) {
  const t = byName[name];
  if (!t) fail(`Unknown tool ${name}`);
  return t.run(input && typeof input === 'object' ? input : {}, ctx);
}

/* ---------------- undo (purani chat actions ke liye) ---------------- */
async function undoAction(ctx, a) {
  const { userId } = ctx;
  const ids = (Array.isArray(a.refs) ? a.refs : []).filter(oid).slice(0, 50);
  switch (a.kind) {
    case 'nutrition': await NutritionEntry.deleteMany({ _id: { $in: ids }, userId }); break;
    case 'workout': await WorkoutSession.deleteMany({ _id: { $in: ids }, userId }); break;
    case 'routine': await WorkoutPlan.deleteMany({ _id: { $in: ids }, ownerType: 'user', ownerId: userId }); break;
    case 'goal': await Goal.deleteMany({ _id: { $in: ids }, userId }); break;
    case 'progress':
      await ProgressRecord.deleteMany({ _id: { $in: ids }, userId });
      await syncWeight(ctx.user);
      await goalService.evaluate(userId);
      break;
    case 'water': {
      const day = validDay(a.refs?.[0]);
      await WaterLog.findOneAndUpdate({ userId, day }, { $set: { glasses: Math.min(30, Math.max(0, Math.round(Number(a.prev) || 0))) } }, { upsert: true });
      break;
    }
    case 'targets': {
      const p = a.prev || {};
      const prefs = await UserPreference.forUser(userId);
      prefs.nutritionTargets = { calories: Number(p.calories), protein: Number(p.protein), carbs: Number(p.carbs), fat: Number(p.fat), water: Number(p.water) };
      await prefs.save();
      break;
    }
    default: fail('This action cannot be undone.');
  }
}

module.exports = { toolDefs, runTool, undoAction, buildDayReport, todayKey, weekdayLabel };