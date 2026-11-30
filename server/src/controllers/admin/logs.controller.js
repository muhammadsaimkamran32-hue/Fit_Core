const mongoose = require('mongoose');
const AuditLog = require('../../models/AuditLog');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str, escapeRegex, csvCell } = require('../../utils/sanitize');
const { getPage, pageMeta } = require('../../utils/pagination');
const { safeTz, dayRange } = require('../../utils/dates');
const { AUDIT_ACTIONS } = require('../../config/constants');
const audit = require('../../services/audit.service');

function buildFilter(q) {
  const f = {};
  if (AUDIT_ACTIONS[q.action]) f.action = q.action;
  if (q.admin && mongoose.isValidObjectId(q.admin)) f.adminId = q.admin;
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.date || '')) {
    const [s, e] = dayRange(q.date, safeTz(q.tz || 'UTC'));
    f.createdAt = { $gte: s, $lt: e };
  }
  const s = str(q.search);
  if (s) {
    const rx = new RegExp(escapeRegex(s), 'i');
    f.$or = [{ adminName: rx }, { actionLabel: rx }, { targetLabel: rx }];
  }
  return f;
}

// GET /api/admin/activity
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 10);
  const filter = buildFilter(req.query);
  const [items, total] = await Promise.all([AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit), AuditLog.countDocuments(filter)]);
  ok(res, { items, pagination: pageMeta(page, limit, total) });
});

// GET /api/admin/activity/filters  (dropdown options: actions + admins)
exports.filters = asyncHandler(async (_req, res) => {
  const admins = await AuditLog.aggregate([{ $group: { _id: '$adminId', name: { $last: '$adminName' } } }, { $sort: { name: 1 } }]);
  ok(res, {
    actions: Object.entries(AUDIT_ACTIONS).map(([key, label]) => ({ key, label })),
    admins: admins.filter((a) => a._id).map((a) => ({ id: String(a._id), name: a.name })),
  });
});

// GET /api/admin/activity/export
exports.exportCsv = asyncHandler(async (req, res) => {
  const rows = await AuditLog.find(buildFilter(req.query)).sort({ createdAt: -1 }).limit(5000);
  const head = ['Timestamp', 'Admin', 'Role', 'Action', 'Target', 'Result', 'Reason'];
  const lines = rows.map((r) => [r.createdAt.toISOString(), r.adminName, r.adminRole, r.actionLabel, r.targetLabel, r.result, r.reason].map(csvCell).join(','));
  await audit.log(req, { action: 'logs_exported', targetType: 'logs', targetLabel: `${rows.length} entries` });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="activity-logs.csv"');
  res.send('\uFEFF' + [head.map(csvCell).join(','), ...lines].join('\n'));
});