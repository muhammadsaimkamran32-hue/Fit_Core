// Coach + food/workout save ke shared helpers (dates, validation, duplicate-save protection)
const mongoose = require('mongoose');
const NutritionEntry = require('../models/NutritionEntry');
const ProgressRecord = require('../models/ProgressRecord');
const CoachMessage = require('../models/CoachMessage');
const { dayRange, dayKeys } = require('../utils/dates');

const MEAL_HOUR = { breakfast: 8, lunch: 13, dinner: 20, snack: 17 };
const WORKOUT_HOUR = 18;

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
const fail = (m) => { const e = new Error(m); e.userFacing = true; throw e; };
const newId = () => new mongoose.Types.ObjectId().toString();
const oid = (v) => mongoose.isValidObjectId(v);

const num = (v, min, max, name) => {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || !Number.isFinite(n) || n < min || n > max) fail(`${name} must be a number between ${min} and ${max}`);
  return n;
};
const optNum = (v, min, max, name) => (v === '' || v === null || v === undefined ? 0 : num(v, min, max, name));

const todayKey = (tz) => dayKeys(1, tz)[0];
const addDays = (key, n) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const validDay = (d) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) fail('date must be in YYYY-MM-DD format');
  const t = new Date(`${d}T00:00:00Z`);
  if (Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== d || d < '2000-01-01') fail('Invalid date');
  return d;
};
const weekdayLabel = (day, tz) =>
  new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(dayRange(day, tz)[0].getTime() + 12 * 3600000));

// Us din ka (user ke timezone mein) ek time. Aaj ka default time agar abhi se aage ho to "abhi" le leta hai
function whenOn(day, tz, hour, time) {
  const start = dayRange(day, tz)[0].getTime();
  let t = start + hour * 3600000;
  if (time && /^\d{1,2}:\d{2}$/.test(time)) {
    const [h, m] = time.split(':').map(Number);
    if (h > 23 || m > 59) fail('time must be HH:MM (24 hour)');
    t = start + (h * 60 + m) * 60000;
  } else if (day === todayKey(tz) && t > Date.now()) {
    t = Date.now();
  }
  return new Date(t);
}

async function dayTotals(ctx, day) {
  const [s, e] = dayRange(day, ctx.tz);
  const list = await NutritionEntry.find({ userId: ctx.userId, eatenAt: { $gte: s, $lt: e } });
  const sum = (k) => r1(list.reduce((a, x) => a + (x[k] || 0), 0));
  return { kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), fibre: sum('fibre') };
}

async function syncWeight(user) {
  const last = await ProgressRecord.findOne({ userId: user._id, metric: 'weight' }).sort({ date: -1 });
  if (last && user.currentWeightKg !== last.value) { user.currentWeightKg = last.value; await user.save(); }
}

/* ---------- duplicate save protection ----------
   Card ka button 2 baar dabe, ya network retry ho => ek hi requestId se sirf ek baar save hota hai */
const seen = new Map();
const TTL = 15 * 60 * 1000;
function once(userId, requestId, fn) {
  const rid = typeof requestId === 'string' ? requestId.slice(0, 64) : '';
  if (!rid) return Promise.resolve().then(fn);
  const key = `${userId}:${rid}`;
  const hit = seen.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.promise.then((r) => ({ ...r, duplicate: true }));
  const promise = Promise.resolve().then(fn);
  seen.set(key, { at: Date.now(), promise });
  promise.catch(() => seen.delete(key)); // fail hua to dobara try ho sakta hai
  if (seen.size > 500) for (const [k, v] of seen) if (Date.now() - v.at > TTL) seen.delete(k);
  return promise;
}

// Card se save hone par us card ko "saved" mark karo (chat reload par dobara save na ho)
async function markCardSaved(userId, messageId, cardId, saved) {
  if (!oid(messageId) || typeof cardId !== 'string' || !cardId) return;
  await CoachMessage.updateOne({ _id: messageId, userId, 'cards.id': cardId }, { $set: { 'cards.$.saved': saved } });
}

module.exports = { MEAL_HOUR, WORKOUT_HOUR, r1, fail, newId, oid, num, optNum, todayKey, addDays, validDay, weekdayLabel, whenOn, dayTotals, syncWeight, once, markCardSaved };