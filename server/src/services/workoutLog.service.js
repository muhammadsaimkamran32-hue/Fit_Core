// Workout save (card se): exercises exercise-catalogue se, duplicate entry se protection ke saath
const WorkoutSession = require('../models/WorkoutSession');
const WorkoutCategory = require('../models/WorkoutCategory');
const Exercise = require('../models/Exercise');
const { str } = require('../utils/sanitize');
const { WORKOUT_HOUR, fail, oid, num, optNum, todayKey, addDays, validDay, whenOn } = require('./coachUtil.service');

/**
 * b = { name, categoryId, durationMin, calories?, date?, time?, notes?, exercises:[{ exerciseId, sets, reps, weightKg?, durationMin? }] }
 */
async function saveWorkout(ctx, b) {
  const list = Array.isArray(b.exercises) ? b.exercises.slice(0, 20) : [];
  if (!list.length) fail('Select at least one exercise.');
  const name = str(b.name).slice(0, 80);
  if (!name) fail('Workout name is required.');
  if (!oid(b.categoryId)) fail('Choose a workout type.');
  const cat = await WorkoutCategory.findOne({ _id: b.categoryId, active: true });
  if (!cat) fail('Choose a valid workout type.');
  const duration = Math.round(num(b.durationMin, 1, 600, 'Duration (minutes)'));
  const calories = Math.round(optNum(b.calories, 0, 5000, 'Calories burned'));

  const day = b.date ? validDay(b.date) : todayKey(ctx.tz);
  if (day > addDays(todayKey(ctx.tz), 60)) fail('Workouts can be planned up to 60 days ahead.');
  const date = whenOn(day, ctx.tz, WORKOUT_HOUR, b.time);

  // Exercise names catalogue se (client ke naam par bharosa nahi)
  const ids = list.map((x) => x.exerciseId);
  if (ids.some((id) => !oid(id))) fail('Choose exercises from the list.');
  const found = await Exercise.find({ _id: { $in: ids }, active: true });
  const byId = Object.fromEntries(found.map((x) => [String(x._id), x]));
  const lines = list.map((x) => {
    const ex = byId[String(x.exerciseId)];
    if (!ex) fail('One of the exercises is no longer available.');
    const sets = Math.round(num(x.sets, 1, 20, `Sets for ${ex.name}`));
    const reps = Math.round(num(x.reps, 1, 100, `Reps for ${ex.name}`));
    const w = optNum(x.weightKg, 0, 1000, `Weight for ${ex.name}`);
    const d = optNum(x.durationMin, 0, 600, `Duration for ${ex.name}`);
    return `${ex.name} ${sets}x${reps}${w ? ` @ ${w}kg` : ''}${d ? ` · ${d} min` : ''}`;
  });
  const notes = [lines.join('; '), str(b.notes)].filter(Boolean).join(' | ').slice(0, 300);
  const status = date.getTime() > Date.now() ? 'planned' : 'completed';

  // Duplicate: wahi naam + wahi waqt + abhi abhi bana hua
  const dup = await WorkoutSession.findOne({ userId: ctx.userId, name, date, createdAt: { $gte: new Date(Date.now() - 5 * 60000) } });
  if (dup) return { kind: 'workout', ids: [String(dup._id)], label: `${name} was already added`, status: dup.status, duplicate: true, day };

  const s = await WorkoutSession.create({ userId: ctx.userId, name, category: cat._id, durationMin: duration, calories, date, notes, status });
  return {
    kind: 'workout',
    ids: [String(s._id)],
    label: `${status === 'planned' ? 'Workout planned' : 'Workout added'}: ${name} · ${duration} min${calories ? ` · ${calories} kcal` : ''}`,
    status,
    day,
  };
}

module.exports = { saveWorkout };