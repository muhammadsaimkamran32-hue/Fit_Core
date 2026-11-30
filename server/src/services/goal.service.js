const Goal = require('../models/Goal');
const ProgressRecord = require('../models/ProgressRecord');
const PersonalRecord = require('../models/PersonalRecord');
const WorkoutSession = require('../models/WorkoutSession');
const { METRICS, PR_KINDS } = require('../config/metrics');
const notifications = require('./notification.service');

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
const bestOf = (list, kind) => list.reduce((b, r) => (b === null || (PR_KINDS[kind].better === 'lower' ? r.value < b : r.value > b) ? r.value : b), null);

// Goal ki direction: target start se neeche hai to "down" (weight/waist/time), warna "up"
const directionOf = (g) => (g.targetValue < g.startValue ? 'down' : 'up');

async function currentFor(g, userId, weekCount) {
  if (g.type === 'workout_frequency') return weekCount;
  if (g.type === 'performance') {
    const list = await PersonalRecord.find({ userId, nameKey: g.prName.toLowerCase() });
    return list.length ? bestOf(list, g.prKind) : null;
  }
  const last = await ProgressRecord.findOne({ userId, metric: g.metric }).sort({ date: -1 });
  return last ? last.value : null;
}

function progressOf(g, current) {
  if (current === null || current === undefined) return { current: g.startValue, percent: 0, achieved: false };
  if (g.type === 'workout_frequency') return { current, percent: clamp((current / g.targetValue) * 100), achieved: current >= g.targetValue };
  const down = directionOf(g) === 'down';
  const span = Math.abs(g.targetValue - g.startValue) || 1;
  const moved = down ? g.startValue - current : current - g.startValue;
  return { current, percent: clamp((moved / span) * 100), achieved: down ? current <= g.targetValue : current >= g.targetValue };
}

// Active goals ka progress dobara nikalta hai; target mil gaya to "achieved" mark + notification
exports.evaluate = async (userId) => {
  const goals = await Goal.find({ userId, status: 'active' });
  if (!goals.length) return;
  const weekCount = goals.some((g) => g.type === 'workout_frequency')
    ? await WorkoutSession.countDocuments({ userId, status: 'completed', date: { $gte: new Date(Date.now() - 7 * 86400000) } })
    : 0;
  for (const g of goals) {
    const p = progressOf(g, await currentFor(g, userId, weekCount));
    g.currentValue = p.current;
    g.percent = p.achieved ? 100 : p.percent;
    if (p.achieved) { g.status = 'achieved'; g.achievedAt = new Date(); }
    await g.save();
    if (p.achieved) {
      notifications.create(userId, { category: 'progress', type: 'goal_achieved', title: 'Goal achieved', body: `You reached your goal: ${g.title}. Great work!`, link: '/progress', priority: 'high', dedupeKey: `goal:${g._id}`, meta: { goalId: String(g._id) } })
        .catch((e) => console.error('Goal notification failed:', e.message));
    }
  }
};

exports.json = (g) => ({
  id: String(g._id), type: g.type, title: g.title, metric: g.metric, prName: g.prName, prKind: g.prKind,
  unit: g.type === 'workout_frequency' ? 'per week' : g.type === 'performance' ? PR_KINDS[g.prKind].unit : METRICS[g.metric].unit,
  startValue: g.startValue, targetValue: g.targetValue, currentValue: g.currentValue, percent: g.percent,
  deadline: g.deadline, status: g.status, achievedAt: g.achievedAt, direction: directionOf(g), createdAt: g.createdAt,
});

exports.bestOf = bestOf;