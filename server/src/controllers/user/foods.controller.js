// Reusable food search + save (AI Coach, Add Meal, Nutrition page sab yahi use karte hain)
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { safeTz } = require('../../utils/dates');
const { searchFoods } = require('../../services/foodSearch.service');
const { saveFood, saveMeals } = require('../../services/foodLog.service');
const { once, markCardSaved } = require('../../services/coachUtil.service');

const ctxOf = (req) => ({ userId: req.user._id, user: req.user, tz: safeTz(req.body?.tz || req.query?.tz || 'UTC') });

// Validation errors (service ke fail()) ko 422 bana do, baaki errors errorHandler ko
const guard = (fn) => asyncHandler(async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e.userFacing) throw new ApiError(422, e.message, { code: 'VALIDATION_ERROR' });
    throw e;
  }
});

// GET /api/foods/search?q=beef biryani&source=all|database|online
exports.search = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) throw new ApiError(422, 'Type at least 2 letters to search.', { code: 'VALIDATION_ERROR' });
  const source = ['database', 'online'].includes(req.query.source) ? req.query.source : 'all';
  ok(res, await searchFoods(q, source));
});

const saved = (out) => ({ at: new Date().toISOString(), label: out.label, ids: out.ids, kind: out.kind });

// POST /api/foods/log  { requestId, source, meal, date?, time?, quantity, ... , messageId?, cardId? }
exports.log = guard(async (req, res) => {
  const ctx = ctxOf(req);
  const out = await once(ctx.userId, req.body?.requestId, () => saveFood(ctx, req.body || {}));
  await markCardSaved(ctx.userId, req.body?.messageId, req.body?.cardId, saved(out));
  ok(res, out, out.duplicate ? 'Already added' : 'Added to your log', 201);
});

// POST /api/foods/log-batch  { requestId, date?, items:[{meal,name,serving,kcal,protein,carbs,fat}], messageId?, cardId? }
exports.logBatch = guard(async (req, res) => {
  const ctx = ctxOf(req);
  const out = await once(ctx.userId, req.body?.requestId, () => saveMeals(ctx, req.body || {}));
  await markCardSaved(ctx.userId, req.body?.messageId, req.body?.cardId, saved(out));
  ok(res, out, out.duplicate ? 'Already added' : 'Added to your log', 201);
});