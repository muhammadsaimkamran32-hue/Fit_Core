// Real-world notification triggers: sirf meaningful events par (har click par nahi), dedupe ke saath
const WorkoutSession = require('../models/WorkoutSession');
const NutritionEntry = require('../models/NutritionEntry');
const UserPreference = require('../models/UserPreference');
const notifications = require('./notification.service');
const goals = require('./goal.service');
const { safeTz, dayKeys, dayRange } = require('../utils/dates');
const { PR_KINDS } = require('../config/metrics');

const quiet = (fn) => async (...args) => {
  try { await fn(...args); } catch (err) { console.error('Notification trigger failed:', err.message); } // trigger fail hone se asli action nahi rukta
};
const fmtTime = (s) => { const m = Math.floor(s / 60); return `${m}:${String(Math.round(s % 60)).padStart(2, '0')}`; };

const MILESTONES = { 1: 'Your first workout is logged. Every journey starts here.', 10: 'You have completed 10 workouts. Consistency is building.', 25: 'You have completed 25 workouts. Keep this rhythm going.', 50: 'You have completed 50 workouts. That is real dedication.', 100: 'You have completed 100 workouts. Outstanding commitment.', 250: 'You have completed 250 workouts. You are unstoppable.' };

exports.workoutLogged = quiet(async (user) => {
  const total = await WorkoutSession.countDocuments({ userId: user._id, status: 'completed' });
  if (MILESTONES[total]) {
    await notifications.create(user._id, { category: 'workouts', type: 'workout_milestone', title: total === 1 ? 'First workout logged' : `${total} workouts completed`, body: MILESTONES[total], link: '/workouts', priority: 'high', dedupeKey: `workout-milestone:${total}` });
  }
  const week = await WorkoutSession.countDocuments({ userId: user._id, status: 'completed', date: { $gte: new Date(Date.now() - 7 * 86400000) } });
  if (week === 3) {
    await notifications.create(user._id, { category: 'workouts', type: 'weekly_consistency', title: '3 workouts in 7 days', body: 'You have trained three times in the last 7 days. Great consistency!', link: '/workouts', dedupeKey: `week3:${Math.floor(Date.now() / 604800000)}` });
  }
  await goals.evaluate(user._id); // workout-frequency goals auto update
});

// Meal log hone ke baad aaj ke totals ko targets se compare
exports.nutritionChanged = quiet(async (user, tz) => {
  const zone = safeTz(tz || 'UTC');
  const today = dayKeys(1, zone)[0];
  const [start, end] = dayRange(today, zone);
  const [entries, prefs] = await Promise.all([NutritionEntry.find({ userId: user._id, eatenAt: { $gte: start, $lt: end } }), UserPreference.forUser(user._id)]);
  const sum = (k) => entries.reduce((a, e) => a + (e[k] || 0), 0);
  const t = prefs.nutritionTargets;
  const kcal = Math.round(sum('kcal'));
  if (kcal >= t.calories) {
    await notifications.create(user._id, { category: 'nutrition', type: 'calorie_target', title: 'Calorie target reached', body: `You have logged ${kcal.toLocaleString('en-US')} of ${t.calories.toLocaleString('en-US')} kcal today.`, link: '/nutrition', dedupeKey: `cal-target:${today}` });
  }
  if (kcal > t.calories * 1.1) {
    await notifications.create(user._id, { category: 'nutrition', type: 'calorie_over', title: 'Over your calorie target', body: `You are ${(kcal - t.calories).toLocaleString('en-US')} kcal above today's target of ${t.calories.toLocaleString('en-US')} kcal.`, link: '/nutrition', priority: 'high', dedupeKey: `cal-over:${today}` });
  }
  if (t.protein > 0 && sum('protein') >= t.protein) {
    await notifications.create(user._id, { category: 'nutrition', type: 'protein_target', title: 'Protein target reached', body: `You hit your ${t.protein} g protein target for today.`, link: '/nutrition', dedupeKey: `protein:${today}` });
  }
});

exports.waterChanged = quiet(async (user, day, glasses) => {
  const prefs = await UserPreference.forUser(user._id);
  if (glasses >= prefs.nutritionTargets.water) {
    await notifications.create(user._id, { category: 'nutrition', type: 'water_goal', title: 'Water goal complete', body: `You drank ${glasses} of ${prefs.nutritionTargets.water} glasses today. Stay hydrated!`, link: '/nutrition', dedupeKey: `water:${day}` });
  }
});

// previousBest = pehle ka best (null agar pehla record)
exports.prSet = quiet(async (user, { name, kind, value, previousBest }) => {
  const lower = PR_KINDS[kind].better === 'lower';
  if (previousBest !== null && (lower ? value >= previousBest : value <= previousBest)) return; // naya best nahi
  const show = (v) => (kind === 'time' ? fmtTime(v) : `${v} ${PR_KINDS[kind].unit}`);
  await notifications.create(user._id, {
    category: 'progress', type: 'new_pr', priority: 'high', link: '/progress',
    title: previousBest === null ? 'First personal record' : 'New personal record',
    body: previousBest === null ? `${name}: ${show(value)} is now on your records.` : `${name}: ${show(value)} (previous best ${show(previousBest)}).`,
    dedupeKey: `pr:${name.toLowerCase()}:${value}`,
  });
});