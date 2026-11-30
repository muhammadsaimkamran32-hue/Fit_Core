const { str } = require('../utils/sanitize');
const { METRICS, PR_KINDS, GOAL_TYPES } = require('../config/metrics');

exports.goal = (req) => {
  const b = req.body || {};
  const e = {};
  if (!GOAL_TYPES.includes(b.type)) e.type = 'Choose a goal type';
  const t = Number(b.targetValue);
  if (b.targetValue === '' || b.targetValue == null || Number.isNaN(t) || t <= 0) e.targetValue = 'Enter a target';
  if (b.type === 'weight' && !(t >= METRICS.weight.min && t <= METRICS.weight.max)) e.targetValue = 'Target weight must be 20 to 400 kg';
  if (b.type === 'measurement') {
    const m = METRICS[b.metric];
    if (!m || b.metric === 'weight' || b.metric === 'distance') e.metric = 'Choose a measurement';
    else if (!(t >= m.min && t <= m.max)) e.targetValue = `${m.label} must be ${m.min} to ${m.max} ${m.unit}`;
  }
  if (b.type === 'performance') {
    if (str(b.prName).length < 2 || str(b.prName).length > 40) e.prName = 'Enter the exercise or activity name';
    if (!PR_KINDS[b.prKind]) e.prKind = 'Choose a type';
  }
  if (b.type === 'workout_frequency' && !(Number.isInteger(t) && t >= 1 && t <= 14)) e.targetValue = 'Workouts per week must be 1 to 14';
  if (b.deadline) { const d = new Date(b.deadline); if (Number.isNaN(d.getTime()) || d.getTime() < Date.now() - 86400000) e.deadline = 'Deadline must be a future date'; }
  if (str(b.title).length > 80) e.title = 'Title is too long (max 80)';
  return e;
};