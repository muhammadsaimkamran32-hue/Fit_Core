// AI Workout Scanner. Pose detection browser mein hoti hai (video server par nahi jati).
// Server sirf user ka CONFIRMED result existing WorkoutSession model mein save karta hai.
// WorkoutSession mein reps ki field nahi, is liye reps "notes" mein likhi jati hain: "AI Scan · 12 reps".
const WorkoutSession = require('../../models/WorkoutSession');
const WorkoutCategory = require('../../models/WorkoutCategory');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');

// POST /api/ai/workout/confirm  { name, category, durationMin, reps, date, calories?, notes? }
exports.confirm = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!(await WorkoutCategory.exists({ _id: b.category, active: true }))) {
    throw new ApiError(422, 'Choose a valid workout type', { code: 'VALIDATION_ERROR', errors: { category: 'Choose a valid workout type' } });
  }
  const reps = Math.round(Number(b.reps));
  const extra = str(b.notes);
  const doc = {
    userId: req.user._id, name: str(b.name), category: b.category, durationMin: Math.round(Number(b.durationMin)),
    calories: Math.round(Number(b.calories)) || 0, date: new Date(b.date), status: 'completed',
    notes: `AI Scan · ${reps} reps${extra ? ` · ${extra}` : ''}`,
  };

  // Duplicate se bachao (double-click / retry)
  const dup = await WorkoutSession.findOne({
    userId: doc.userId, name: doc.name, date: doc.date, durationMin: doc.durationMin, notes: /^AI Scan · /,
    createdAt: { $gte: new Date(Date.now() - 60000) },
  });
  if (dup) return ok(res, { session: { id: String(dup._id), status: dup.status }, duplicate: true }, 'Workout already saved');

  const s = await WorkoutSession.create(doc);
  ok(res, { session: { id: String(s._id), status: s.status }, duplicate: false }, 'Workout saved', 201);
});