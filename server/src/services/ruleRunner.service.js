const User = require('../models/User');
const Goal = require('../models/Goal');
const WorkoutSession = require('../models/WorkoutSession');
const ReminderRule = require('../models/ReminderRule');
const notifications = require('./notification.service');
const defs = require('../config/ruleDefaults');
const { safeTz } = require('../utils/dates');

const DAY = 86400000;
const LIMIT = 2000; // ek run mein zyada se zyada itne users
const render = (tpl, vars) => String(tpl).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
const base = { role: 'user', status: 'active' };

// Har rule ka audience: [{ userId, vars, dedupeKey }]
const AUDIENCE = {
  async inactive_nudge(rule) {
    const cutoff = new Date(Date.now() - rule.threshold * DAY);
    const users = await User.find({ ...base, createdAt: { $lt: cutoff }, $or: [{ lastLoginAt: null }, { lastLoginAt: { $lt: cutoff } }] }).select('name').limit(LIMIT);
    const period = Math.floor(Date.now() / (14 * DAY)); // 14 din mein ek baar
    return users.map((u) => ({ userId: u._id, vars: { name: u.name.split(' ')[0] }, dedupeKey: `rule:inactive:${period}` }));
  },
  async weekly_summary() {
    const since = new Date(Date.now() - 7 * DAY);
    const [users, agg] = await Promise.all([
      User.find(base).select('name').limit(LIMIT),
      WorkoutSession.aggregate([{ $match: { status: 'completed', date: { $gte: since } } }, { $group: { _id: '$userId', workouts: { $sum: 1 }, minutes: { $sum: '$durationMin' } } }]),
    ]);
    const m = Object.fromEntries(agg.map((a) => [String(a._id), a]));
    const week = Math.floor(Date.now() / (7 * DAY));
    return users.map((u) => ({ userId: u._id, vars: { name: u.name.split(' ')[0], workouts: m[String(u._id)]?.workouts || 0, minutes: m[String(u._id)]?.minutes || 0 }, dedupeKey: `rule:weekly:${week}` }));
  },
  async profile_incomplete(rule) {
    const users = await User.find({
      ...base, createdAt: { $lt: new Date(Date.now() - rule.threshold * DAY), $gt: new Date(Date.now() - 30 * DAY) },
      $or: [{ avatarUrl: '' }, { location: '' }, { dateOfBirth: { $exists: false } }, { heightCm: { $exists: false } }, { currentWeightKg: { $exists: false } }],
    }).select('name').limit(LIMIT);
    return users.map((u) => ({ userId: u._id, vars: { name: u.name.split(' ')[0] }, dedupeKey: 'rule:profile' })); // zindagi mein ek baar
  },
  async goal_deadline(rule) {
    const now = new Date();
    const goals = await Goal.find({ status: 'active', deadline: { $gte: now, $lte: new Date(now.getTime() + rule.threshold * DAY) } }).limit(LIMIT);
    const users = await User.find({ ...base, _id: { $in: goals.map((g) => g.userId) } }).select('name');
    const nm = Object.fromEntries(users.map((u) => [String(u._id), u.name.split(' ')[0]]));
    return goals.filter((g) => nm[String(g.userId)]).map((g) => ({ userId: g.userId, vars: { name: nm[String(g.userId)], goal: g.title, days: Math.max(1, Math.ceil((g.deadline - now) / DAY)) }, dedupeKey: `rule:goal:${g._id}` }));
  },
};

exports.audience = (rule) => AUDIENCE[rule.key](rule);

// Rule chalata hai: notifications bhejta hai, run ka record rule par save
exports.run = async (rule) => {
  const d = defs[rule.key];
  const list = await exports.audience(rule);
  const items = list.map((a) => ({
    userId: a.userId,
    payload: { category: d.category, type: `rule_${rule.key}`, title: render(rule.title, a.vars), body: render(rule.message, a.vars), link: d.link, priority: 'normal', dedupeKey: a.dedupeKey, meta: { ruleKey: rule.key } },
  }));
  const sent = await notifications.broadcast(items);
  rule.lastRunAt = new Date();
  rule.lastRunCount = sent;
  await rule.save();
  return { eligible: list.length, sent };
};

// Rule ke timezone mein abhi din/minute/weekday
function localNow(tz) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });
  const p = Object.fromEntries(fmt.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute), weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) };
}

// Har 5 minute: jo enabled rules ka time aa gaya (aur aaj abhi tak nahi chale) unhe chalao
exports.tick = async () => {
  const rules = await ReminderRule.find({ enabled: true });
  for (const rule of rules) {
    if (!defs[rule.key]) continue;
    const ln = localNow(safeTz(rule.tz));
    if (defs[rule.key].weekday !== undefined && rule.weekday !== ln.weekday) continue;
    const [h, m] = rule.time.split(':').map(Number);
    const diff = ln.minutes - (h * 60 + m);
    if (diff < 0 || diff > 60 || rule.lastRunDay === ln.day) continue;
    const claim = await ReminderRule.updateOne({ _id: rule._id, lastRunDay: { $ne: ln.day } }, { $set: { lastRunDay: ln.day } }); // ek hi baar
    if (claim.modifiedCount !== 1) continue;
    try { await exports.run(rule); } catch (err) { console.error(`Rule ${rule.key} failed:`, err.message); }
  }
};