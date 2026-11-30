const AdminHelperMessage = require('../../models/AdminHelperMessage');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const { safeTz } = require('../../utils/dates');
const { runHelper } = require('../../services/adminHelper.service');
const { runTool } = require('../../services/adminHelperTools.service');
const { undo, executeConfirm, newId } = require('../../services/adminHelperCore.service');

const MAX_TEXT = 800;
const HISTORY_FOR_AI = 16;
const QUICK = new Set(['set_user_status', 'get_user_card', 'get_ticket', 'update_ticket']); // buttons jo AI ke baghair chalte hain

const ctxOf = (req, tz) => ({ admin: req.admin, req, tz: safeTz(tz || 'UTC') });
const wrap = (fn) => asyncHandler(async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e.userFacing) throw new ApiError(e.message.startsWith('You do not have permission') ? 403 : 422, e.message, { code: e.message.startsWith('You do not have permission') ? 'PERMISSION_DENIED' : 'VALIDATION_ERROR' });
    throw e;
  }
});

async function saveExchange(adminId, text, reply) {
  const now = Date.now();
  const [, assistant] = await AdminHelperMessage.create([
    { adminId, role: 'user', text, createdAt: new Date(now - 1) },
    { adminId, role: 'assistant', text: reply.text, actions: reply.actions || [], cards: reply.cards || [], createdAt: new Date(now) },
  ]);
  return assistant;
}

// GET /api/admin/helper/history
exports.history = asyncHandler(async (req, res) => {
  const list = await AdminHelperMessage.find({ adminId: req.admin._id }).sort({ createdAt: -1 }).limit(40);
  ok(res, { messages: list.reverse().map((m) => m.toJSON()) });
});

// POST /api/admin/helper/message  { text, tz }
exports.message = wrap(async (req, res) => {
  const text = str(req.body?.text);
  if (!text) throw new ApiError(422, 'Type a message first.', { code: 'VALIDATION_ERROR' });
  if (text.length > MAX_TEXT) throw new ApiError(422, `Message is too long (max ${MAX_TEXT} characters).`, { code: 'VALIDATION_ERROR' });
  const ctx = ctxOf(req, req.body?.tz);
  const prev = await AdminHelperMessage.find({ adminId: req.admin._id }).sort({ createdAt: -1 }).limit(HISTORY_FOR_AI);
  const out = await runHelper({ ctx, history: prev.reverse(), text });
  const msg = await saveExchange(req.admin._id, text, out);
  const changed = out.actions.length > 0;
  ok(res, { message: msg.toJSON(), changed });
});

// POST /api/admin/helper/quick  { tool, args, label, tz }  -> card ka button: AI ke baghair seedha tool
exports.quick = wrap(async (req, res) => {
  const tool = str(req.body?.tool);
  if (!QUICK.has(tool)) throw new ApiError(422, 'Unknown quick action.', { code: 'VALIDATION_ERROR' });
  const ctx = ctxOf(req, req.body?.tz);
  const args = req.body?.args && typeof req.body.args === 'object' ? req.body.args : {};
  const r = await runTool(tool, args, ctx);
  const label = str(req.body?.label).slice(0, 120) || tool;
  const text = r.result?.ok ? 'Done.' : 'Here you go.';
  const cards = r.card ? [{ ...r.card, id: newId() }] : [];
  const msg = await saveExchange(req.admin._id, label, { text, actions: r.action ? [r.action] : [], cards });
  ok(res, { message: msg.toJSON(), changed: !!r.action });
});

// POST /api/admin/helper/confirm  { messageId, cardId, decision }
exports.confirm = wrap(async (req, res) => {
  const { messageId, cardId } = req.body || {};
  const decision = req.body?.decision === 'cancel' ? 'cancel' : 'confirm';
  const base = { _id: messageId, adminId: req.admin._id };
  const claim = (to, from = 'pending') => AdminHelperMessage.findOneAndUpdate({ ...base, cards: { $elemMatch: { id: cardId, state: from } } }, { $set: { 'cards.$.state': to } }, { returnDocument: 'before' });

  if (decision === 'cancel') {
    if (!(await claim('cancelled'))) throw new ApiError(409, 'This card was already handled.', { code: 'ALREADY_DONE' });
    return ok(res, { state: 'cancelled', text: 'Cancelled. Nothing was changed.' });
  }
  const before = await claim('running'); // atomic: double click / retry se dobara execute nahi hota
  if (!before) throw new ApiError(409, 'This card was already handled.', { code: 'ALREADY_DONE' });
  const card = before.cards.find((c) => c.id === cardId);
  const ctx = ctxOf(req, req.body?.tz);
  try {
    const out = await executeConfirm(ctx, card.data?.kind, card.payload || {});
    const set = { 'cards.$[c].state': 'done', 'cards.$[c].resultText': out.text };
    const upd = { $set: set };
    if (out.action) upd.$push = { actions: out.action };
    await AdminHelperMessage.updateOne(base, upd, { arrayFilters: [{ 'c.id': cardId }] });
    ok(res, { state: 'done', text: out.text, action: out.action || null, changed: true });
  } catch (e) {
    await AdminHelperMessage.updateOne(base, { $set: { 'cards.$[c].state': 'failed', 'cards.$[c].resultText': e.userFacing ? e.message : 'Failed unexpectedly' } }, { arrayFilters: [{ 'c.id': cardId }] });
    if (!e.userFacing) throw e;
    throw new ApiError(422, e.message, { code: 'VALIDATION_ERROR' });
  }
});

// POST /api/admin/helper/undo  { messageId, actionId, tz }
exports.undo = wrap(async (req, res) => {
  const { messageId, actionId } = req.body || {};
  const msg = await AdminHelperMessage.findOneAndUpdate({ _id: messageId, adminId: req.admin._id, actions: { $elemMatch: { id: actionId, undone: false } } }, { $set: { 'actions.$.undone': true } }, { returnDocument: 'before' });
  if (!msg) throw new ApiError(409, 'This action was already undone.', { code: 'ALREADY_DONE' });
  const action = msg.actions.find((a) => a.id === actionId);
  try {
    const text = await undo(ctxOf(req, req.body?.tz), action);
    ok(res, { text, changed: true });
  } catch (e) {
    await AdminHelperMessage.updateOne({ _id: messageId }, { $set: { 'actions.$[a].undone': false } }, { arrayFilters: [{ 'a.id': actionId }] }); // fail hua to dobara try ho sakta hai
    if (!e.userFacing) throw e;
    throw new ApiError(422, e.message, { code: 'VALIDATION_ERROR' });
  }
});

// DELETE /api/admin/helper/history
exports.clear = asyncHandler(async (req, res) => {
  await AdminHelperMessage.deleteMany({ adminId: req.admin._id });
  ok(res, null, 'History cleared');
});