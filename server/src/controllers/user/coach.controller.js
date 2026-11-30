const mongoose = require('mongoose');
const CoachMessage = require('../../models/CoachMessage');
const NutritionEntry = require('../../models/NutritionEntry');
const WorkoutSession = require('../../models/WorkoutSession');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const { safeTz } = require('../../utils/dates');
const { runCoach } = require('../../services/coach.service');
const { undoAction, buildDayReport } = require('../../services/coachTools.service');
const { matchDayRecord, replyFor } = require('../../services/coachIntents.service');
const { saveWorkout } = require('../../services/workoutLog.service');
const { once, markCardSaved, validDay, newId, oid } = require('../../services/coachUtil.service');

const MAX_TEXT = 800;
const HISTORY_FOR_AI = 16; // AI ko pichhle itne messages (text) milte hain

const ctxOf = (req, tz) => ({ userId: req.user._id, user: req.user, tz: safeTz(tz || 'UTC') });
const guard = (fn) => asyncHandler(async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e.userFacing) throw new ApiError(422, e.message, { code: 'VALIDATION_ERROR' });
    throw e;
  }
});

// Dono messages jawab milne ke baad save hote hain (fail hone par history mein aadha message nahi rehta)
async function saveExchange(ctx, text, reply) {
  const now = Date.now();
  const [, assistant] = await CoachMessage.create([
    { userId: ctx.userId, role: 'user', text, createdAt: new Date(now - 1) },
    { userId: ctx.userId, role: 'assistant', text: reply.text, actions: reply.actions || [], cards: reply.cards || [], createdAt: new Date(now) },
  ]);
  return assistant;
}

// GET /api/coach/history  (UI ke liye pichhle 40 messages, purana -> naya)
exports.history = asyncHandler(async (req, res) => {
  const list = await CoachMessage.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(40);
  ok(res, { messages: list.reverse().map((m) => m.toJSON()) });
});

// POST /api/coach/message  { text, tz }
exports.message = asyncHandler(async (req, res) => {
  const text = str(req.body?.text);
  if (!text) throw new ApiError(422, 'Type a message first.', { code: 'VALIDATION_ERROR' });
  if (text.length > MAX_TEXT) throw new ApiError(422, `Message is too long (max ${MAX_TEXT} characters).`, { code: 'VALIDATION_ERROR' });
  const ctx = ctxOf(req, req.body?.tz);

  // Saaf database-only sawal ("Show my Nov 22 record") => AI call ke baghair seedha jawab
  const day = matchDayRecord(text, ctx.tz);
  if (day) {
    const rep = await buildDayReport(ctx, day);
    const msg = await saveExchange(ctx, text, { text: replyFor(text, rep.label), cards: [{ id: newId(), type: 'day_report', data: rep }] });
    return ok(res, { message: msg.toJSON(), changed: false, viaAi: false });
  }

  const prev = await CoachMessage.find({ userId: ctx.userId }).sort({ createdAt: -1 }).limit(HISTORY_FOR_AI);
  const out = await runCoach({ ctx, history: prev.reverse(), text });
  const msg = await saveExchange(ctx, text, out);
  ok(res, { message: msg.toJSON(), changed: out.actions.length > 0, viaAi: true });
});

// GET /api/coach/day?date=YYYY-MM-DD&tz=  (AI ke baghair, seedha database)
exports.day = guard(async (req, res) => {
  const ctx = ctxOf(req, req.query.tz);
  ok(res, { report: await buildDayReport(ctx, validDay(String(req.query.date || ''))) });
});

// POST /api/coach/workout/save  (workout card se, user ke confirm par)
exports.saveWorkout = guard(async (req, res) => {
  const ctx = ctxOf(req, req.body?.tz);
  const out = await once(ctx.userId, req.body?.requestId, () => saveWorkout(ctx, req.body || {}));
  await markCardSaved(ctx.userId, req.body?.messageId, req.body?.cardId, { at: new Date().toISOString(), label: out.label, ids: out.ids, kind: out.kind });
  ok(res, out, out.duplicate ? 'Already added' : out.label, 201);
});

// POST /api/coach/undo-save  { kind: 'nutrition'|'workout', ids:[], messageId?, cardId? }  (sirf apni entries)
exports.undoSave = asyncHandler(async (req, res) => {
  const { kind, messageId, cardId } = req.body || {};
  const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).filter(oid).slice(0, 30);
  if (!ids.length || !['nutrition', 'workout'].includes(kind)) throw new ApiError(422, 'Nothing to undo.', { code: 'VALIDATION_ERROR' });
  const Model = kind === 'workout' ? WorkoutSession : NutritionEntry;
  const r = await Model.deleteMany({ _id: { $in: ids }, userId: req.user._id });
  if (oid(messageId) && typeof cardId === 'string') await CoachMessage.updateOne({ _id: messageId, userId: req.user._id, 'cards.id': cardId }, { $unset: { 'cards.$.saved': '' } });
  ok(res, { removed: r.deletedCount }, 'Undone');
});

// POST /api/coach/undo  { messageId, actionId, tz }  (AI ki automatic actions: water, weight, goal...)
exports.undo = asyncHandler(async (req, res) => {
  const { messageId, actionId } = req.body || {};
  if (!mongoose.isValidObjectId(messageId) || typeof actionId !== 'string') throw new ApiError(404, 'Action not found.', { code: 'NOT_FOUND' });
  const msg = await CoachMessage.findOne({ _id: messageId, userId: req.user._id }); // sirf apna message
  const action = msg?.actions.find((a) => a.id === actionId);
  if (!action) throw new ApiError(404, 'Action not found.', { code: 'NOT_FOUND' });
  if (action.undone) throw new ApiError(400, 'Already undone.', { code: 'ALREADY_UNDONE' });
  try {
    await undoAction(ctxOf(req, req.body?.tz), action);
  } catch (e) {
    throw new ApiError(400, e.message || 'Could not undo this.', { code: 'UNDO_FAILED' });
  }
  await CoachMessage.updateOne({ _id: msg._id, 'actions.id': actionId }, { $set: { 'actions.$.undone': true } });
  ok(res, { actionId }, 'Undone');
});

// DELETE /api/coach/history
exports.clear = asyncHandler(async (req, res) => {
  await CoachMessage.deleteMany({ userId: req.user._id });
  ok(res, null, 'Chat cleared');
});