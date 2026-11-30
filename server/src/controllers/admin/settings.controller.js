const mongoose = require('mongoose');
const User = require('../../models/User');
const AuditLog = require('../../models/AuditLog');
const SupportTicket = require('../../models/SupportTicket');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const env = require('../../config/env');
const cfg = require('../../config/systemSettings');
const settings = require('../../services/settings.service');
const audit = require('../../services/audit.service');
const email = require('../../services/email.service');
const { ROLES } = require('../../config/roles');

const HISTORY_ACTIONS = ['settings_updated', 'settings_reset', 'maintenance_on', 'maintenance_off'];
const summary = (changes) => changes.map((c) => c.path).join(', ').slice(0, 140);
const reasonError = () => new ApiError(422, 'A reason is required for this change (at least 5 characters).', { code: 'VALIDATION_ERROR', errors: { reason: 'A reason is required (at least 5 characters)' } });

// GET /api/admin/settings
exports.get = asyncHandler(async (_req, res) => {
  const [current, meta, hist] = await Promise.all([
    settings.get(),
    settings.meta(),
    AuditLog.find({ action: { $in: HISTORY_ACTIONS } }).sort({ createdAt: -1 }).limit(12),
  ]);
  ok(res, {
    settings: current,
    defaults: cfg.DEFAULTS,
    featureLabels: cfg.FEATURES,
    maintenanceActive: cfg.isMaintenanceActive(current),
    meta,
    history: hist.map((h) => ({ id: String(h._id), label: h.actionLabel, by: h.adminName, at: h.createdAt, reason: h.reason || '', changes: h.meta?.changes || [] })),
  });
});

// PUT /api/admin/settings  { general?, maintenance?, registration?, banner?, features?, reason? }
exports.update = asyncHandler(async (req, res) => {
  const current = await settings.get();
  const input = {};
  cfg.SECTIONS.forEach((s) => { if (req.body[s] && typeof req.body[s] === 'object') input[s] = req.body[s]; });
  if (!Object.keys(input).length) throw new ApiError(422, 'Nothing to update.', { code: 'VALIDATION_ERROR' });

  const { errors, value } = cfg.validate(input, current);
  if (Object.keys(errors).length) throw new ApiError(422, Object.values(errors)[0], { code: 'VALIDATION_ERROR', errors });
  const changes = cfg.diff(current, value);
  if (!changes.length) throw new ApiError(400, 'No changes to save.', { code: 'NO_CHANGE' });

  const reason = str(req.body.reason);
  if (cfg.riskyChanges(changes).length && reason.length < 5) throw reasonError();

  await settings.save(value, req.admin);
  await audit.log(req, { action: 'settings_updated', targetType: 'settings', targetLabel: summary(changes), reason: reason || undefined, meta: { changes } });
  const m = changes.find((c) => c.path === 'maintenance.enabled');
  if (m) await audit.log(req, { action: m.to ? 'maintenance_on' : 'maintenance_off', targetType: 'settings', targetLabel: 'Maintenance mode', reason: reason || undefined });
  ok(res, { settings: value, maintenanceActive: cfg.isMaintenanceActive(value), meta: await settings.meta() }, 'Settings saved');
});

// POST /api/admin/settings/reset  { section, reason }
exports.reset = asyncHandler(async (req, res) => {
  const { section } = req.body;
  if (!cfg.SECTIONS.includes(section)) throw new ApiError(422, 'Choose a valid section.', { code: 'VALIDATION_ERROR', errors: { section: 'Choose a valid section' } });
  const reason = str(req.body.reason);
  if (reason.length < 5) throw reasonError();
  const current = await settings.get();
  const value = cfg.clone(current);
  value[section] = cfg.clone(cfg.DEFAULTS[section]);
  const changes = cfg.diff(current, value);
  if (!changes.length) throw new ApiError(400, 'This section already has the default values.', { code: 'NO_CHANGE' });
  await settings.save(value, req.admin);
  await audit.log(req, { action: 'settings_reset', targetType: 'settings', targetLabel: `${section} reset to defaults`, reason, meta: { changes } });
  ok(res, { settings: value, maintenanceActive: cfg.isMaintenanceActive(value), meta: await settings.meta() }, 'Section reset to defaults');
});

// GET /api/admin/settings/status  (system health: API, database, email, kuch counts)
exports.status = asyncHandler(async (_req, res) => {
  const t0 = Date.now();
  let dbOk = false;
  let latency = null;
  try { await mongoose.connection.db.admin().ping(); dbOk = true; latency = Date.now() - t0; } catch { /* db down */ }
  const smtp = await Promise.race([email.verifySmtp(), new Promise((r) => setTimeout(() => r(null), 3000))]);
  const [users, staff, openTickets] = await Promise.all([
    User.countDocuments({ role: ROLES.USER }).catch(() => null),
    User.countDocuments({ role: { $ne: ROLES.USER } }).catch(() => null),
    SupportTicket.countDocuments({ status: { $in: ['open', 'in_progress', 'waiting'] } }).catch(() => null),
  ]);
  const mem = process.memoryUsage();
  ok(res, {
    checkedAt: new Date().toISOString(),
    api: { uptimeSeconds: Math.round(process.uptime()), node: process.version, env: env.isProd ? 'production' : 'development', memoryMb: Math.round(mem.rss / 1048576) },
    database: { ok: dbOk, latencyMs: latency, name: mongoose.connection.name || null },
    email: { state: smtp === true ? 'ok' : smtp === null ? 'timeout' : 'unavailable' },
    counts: { users, staff, openTickets },
  });
});