const mongoose = require('mongoose');
const Goal = require('../../models/Goal');
const ProgressRecord = require('../../models/ProgressRecord');
const PersonalRecord = require('../../models/PersonalRecord');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const { METRICS, PR_KINDS } = require('../../config/metrics');
const goals = require('../../services/goal.service');

const MAX_ACTIVE = 20;
const need = (field, msg) => new ApiError(422, msg, { code: 'VALIDATION_ERROR', errors: { [field]: msg } });
const notFound = () => new ApiError(404, 'Goal not found.', { code: 'NOT_FOUND' });

// GET /api/goals  (pehle progress dobara nikalta hai, phir list)
exports.list = asyncHandler(async (req, res) => {
  await goals.evaluate(req.user._id);
  const items = await Goal.find({ userId: req.user._id }).sort({ status: 1, createdAt: -1 });
  ok(res, { items: items.map(goals.json), summary: { achieved: items.filter((g) => g.status === 'achieved').length, total: items.length } });
});

// Goal ka starting point = us waqt ki asli value (taake % sahi nikle)
async function startFor(b, user) {
  if (b.type === 'weight') {
    const last = await ProgressRecord.findOne({ userId: user._id, metric: 'weight' }).sort({ date: -1 });
    const v = last?.value ?? user.currentWeightKg;
    if (!v) throw need('targetValue', 'Log your current weight first, so we know where you are starting from.');
    return v;
  }
  if (b.type === 'measurement') {
    const last = await ProgressRecord.findOne({ userId: user._id, metric: b.metric }).sort({ date: -1 });
    if (!last) throw need('targetValue', `Log your current ${METRICS[b.metric].label.toLowerCase()} first.`);
    return last.value;
  }
  if (b.type === 'performance') {
    const list = await PersonalRecord.find({ userId: user._id, nameKey: str(b.prName).toLowerCase() });
    if (list.length) return goals.bestOf(list, b.prKind);
    return PR_KINDS[b.prKind].better === 'lower' ? Number(b.targetValue) * 2 : 0; // koi record nahi: neutral start
  }
  return 0; // workout frequency
}

const autoTitle = (b) => {
  const t = Number(b.targetValue);
  if (b.type === 'weight') return `Reach ${t} kg`;
  if (b.type === 'measurement') return `${METRICS[b.metric].label} to ${t} cm`;
  if (b.type === 'performance') return `${str(b.prName)}: ${PR_KINDS[b.prKind].unit === 'time' ? 'beat target time' : `${t} ${PR_KINDS[b.prKind].unit}`}`;
  return `${t} workouts per week`;
};

exports.create = asyncHandler(async (req, res) => {
  const b = req.body;
  if ((await Goal.countDocuments({ userId: req.user._id, status: 'active' })) >= MAX_ACTIVE) throw new ApiError(400, `You can have up to ${MAX_ACTIVE} active goals.`, { code: 'LIMIT' });
  const startValue = await startFor(b, req.user);
  if (b.type !== 'workout_frequency' && Number(b.targetValue) === startValue) throw need('targetValue', 'Target must be different from where you are now.');
  const g = await Goal.create({
    userId: req.user._id, type: b.type, title: str(b.title) || autoTitle(b),
    metric: b.type === 'weight' ? 'weight' : b.type === 'measurement' ? b.metric : undefined,
    prName: b.type === 'performance' ? str(b.prName) : undefined, prKind: b.type === 'performance' ? b.prKind : undefined,
    startValue, targetValue: Number(b.targetValue), currentValue: startValue, deadline: b.deadline ? new Date(b.deadline) : undefined,
  });
  await goals.evaluate(req.user._id);
  ok(res, { goal: { id: String(g._id) } }, 'Goal created', 201);
});

exports.remove = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
  const g = await Goal.findOneAndDelete({ _id: req.params.id, userId: req.user._id }); // sirf apna goal
  if (!g) throw notFound();
  ok(res, null, 'Goal deleted');
});