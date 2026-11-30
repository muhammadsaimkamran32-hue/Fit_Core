const ReminderRule = require('../../models/ReminderRule');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const { safeTz } = require('../../utils/dates');
const audit = require('../../services/audit.service');
const runner = require('../../services/ruleRunner.service');
const defs = require('../../config/ruleDefaults');

// Pehli baar defaults khud ban jate hain (sab OFF, taake owner soch samajh kar on kare)
async function ensureRules() {
  for (const [key, d] of Object.entries(defs)) {
    await ReminderRule.updateOne({ key }, { $setOnInsert: { key, enabled: false, time: d.time, tz: 'UTC', threshold: d.threshold, weekday: d.weekday, title: d.title, message: d.message } }, { upsert: true });
  }
}
const json = (r) => {
  const d = defs[r.key];
  return {
    key: r.key, label: d.label, description: d.description, unit: d.unit || null, hasThreshold: d.threshold !== undefined, hasWeekday: d.weekday !== undefined,
    enabled: r.enabled, time: r.time, tz: r.tz, threshold: r.threshold, weekday: r.weekday, title: r.title, message: r.message,
    lastRunAt: r.lastRunAt, lastRunCount: r.lastRunCount, updatedBy: r.updatedBy?.name,
  };
};
const find = async (key) => {
  const r = defs[key] ? await ReminderRule.findOne({ key }) : null;
  if (!r) throw new ApiError(404, 'Rule not found.', { code: 'NOT_FOUND' });
  return r;
};

exports.list = asyncHandler(async (_req, res) => {
  await ensureRules();
  const rules = await ReminderRule.find();
  ok(res, { items: Object.keys(defs).map((k) => json(rules.find((r) => r.key === k))) });
});

exports.update = asyncHandler(async (req, res) => {
  const r = await find(req.params.key);
  const b = req.body;
  const d = defs[r.key];
  r.enabled = b.enabled; r.time = b.time; r.tz = safeTz(b.tz || r.tz); r.title = str(b.title); r.message = str(b.message);
  if (d.threshold !== undefined && b.threshold !== undefined) r.threshold = Number(b.threshold);
  if (d.weekday !== undefined && b.weekday !== undefined) r.weekday = Number(b.weekday);
  r.updatedBy = { id: req.admin._id, name: req.admin.name };
  r.lastRunDay = undefined; // settings badli to aaj dobara chal sakta hai
  await r.save();
  await audit.log(req, { action: 'rule_updated', targetType: 'reminder-rule', targetId: r._id, targetLabel: d.label, meta: { enabled: r.enabled } });
  ok(res, { rule: json(r) }, r.enabled ? 'Rule saved and ON' : 'Rule saved');
});

// Kitne users ko jata (bhejne se pehle dekhne ke liye)
exports.preview = asyncHandler(async (req, res) => {
  const r = await find(req.params.key);
  ok(res, { eligible: (await runner.audience(r)).length });
});

// "Run now": abhi chalao (har user ko dedupe ke hisaab se sirf ek baar)
exports.runNow = asyncHandler(async (req, res) => {
  const r = await find(req.params.key);
  const out = await runner.run(r);
  await audit.log(req, { action: 'rule_run', targetType: 'reminder-rule', targetId: r._id, targetLabel: defs[r.key].label, meta: out });
  ok(res, { ...out, rule: json(r) }, out.sent ? `Sent to ${out.sent} user${out.sent === 1 ? '' : 's'}` : 'Nobody new to notify right now');
});