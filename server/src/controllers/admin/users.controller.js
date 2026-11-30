const User = require('../../models/User');
const WorkoutSession = require('../../models/WorkoutSession');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str, escapeRegex, csvCell } = require('../../utils/sanitize');
const { getPage, pageMeta } = require('../../utils/pagination');
const { removeUpload } = require('../../utils/fileHelpers');
const { hasPermission } = require('../../config/permissions');
const audit = require('../../services/audit.service');  

const SORTS = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, name: { name: 1 } };
const SINCE = { today: 1, '7d': 7, '30d': 30, '90d': 90 };

// Query params => MongoDB filter. Search text escape hota hai (regex injection se bachao)
function buildFilter(q) {
  const f = { role: 'user' }; // staff accounts Admin Management (Phase 8) mein
  if (['active', 'pending', 'suspended', 'deactivated'].includes(q.status)) f.status = q.status;
  const s = str(q.search);
  if (s) {
    const rx = new RegExp(escapeRegex(s), 'i');
    f.$or = [{ name: rx }, { email: rx }, { username: rx }];
  }
  if (SINCE[q.registered]) f.createdAt = { $gte: new Date(Date.now() - SINCE[q.registered] * 86400000) };
  if (q.registered === 'year') f.createdAt = { $gte: new Date(new Date().getFullYear(), 0, 1) };
  return f;
}

async function getTarget(req) {
  const target = await User.findById(req.params.id);
  if (!target || target.role !== 'user') throw new ApiError(404, 'User not found.', { code: 'NOT_FOUND' });
  return target;
}

const label = (u) => `@${u.username}`;

// GET /api/admin/users
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 8);
  const filter = buildFilter(req.query);
  const [items, total] = await Promise.all([
    User.find(filter).sort(SORTS[req.query.sort] || SORTS.newest).skip(skip).limit(limit).select('name email username status createdAt avatarUrl lastLoginAt'),
    User.countDocuments(filter),
  ]);
  ok(res, { items, pagination: pageMeta(page, limit, total) });
});

// GET /api/admin/users/export  (current filters ke saath CSV)
exports.exportCsv = asyncHandler(async (req, res) => {
  const rows = await User.find(buildFilter(req.query)).sort(SORTS[req.query.sort] || SORTS.newest).limit(5000);
  const head = ['Name', 'Email', 'Username', 'Registered', 'Status', 'Last login'];
  const lines = rows.map((u) => [u.name, u.email, u.username, u.createdAt.toISOString(), u.status, u.lastLoginAt ? u.lastLoginAt.toISOString() : ''].map(csvCell).join(','));
  await audit.log(req, { action: 'users_exported', targetType: 'users', targetLabel: `${rows.length} users` });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="users.csv"');
  res.send('\uFEFF' + [head.map(csvCell).join(','), ...lines].join('\n'));
});

// GET /api/admin/users/:id   (password/token kabhi nahi bhejte; private fitness records bhi nahi)
exports.getOne = asyncHandler(async (req, res) => {
  const u = await getTarget(req);
  const json = u.toJSON();
  json.statusHistory = [...(u.statusHistory || [])].reverse().slice(0, 20);
  delete json.permissions;
    const workoutsLogged = await WorkoutSession.countDocuments({ userId: u._id, status: 'completed' });
  ok(res, { user: json, stats: { workoutsLogged } });
});

// PATCH /api/admin/users/:id/status
exports.changeStatus = asyncHandler(async (req, res) => {
  const u = await getTarget(req);
  const next = req.body.status;
  if (u.status === next) throw new ApiError(400, `Account is already ${next}.`, { code: 'NO_CHANGE' });
  const reason = str(req.body.reason);
  const prev = u.status;
  u.status = next;
  u.statusHistory.push({ status: next, previousStatus: prev, reason, changedBy: req.admin._id, changedByName: req.admin.name, at: new Date() });
  u.lastEditedBy = { id: req.admin._id, name: req.admin.name, at: new Date() };
  await u.save();
  const action = next === 'suspended' ? 'account_suspended' : next === 'active' ? 'account_reactivated' : 'account_deactivated';
  await audit.log(req, { action, targetType: 'user', targetId: u._id, targetLabel: label(u), reason, meta: { from: prev, to: next } });
  ok(res, { user: u }, `Account ${next}`);
});

// PUT /api/admin/users/:id   (Edit User page)
exports.update = asyncHandler(async (req, res) => {
  const u = await getTarget(req);
  const b = req.body;
  const changed = [];
  const name = str(b.name);
  const username = str(b.username).toLowerCase();
  const mail = str(b.email).toLowerCase();

  if (username !== u.username && (await User.exists({ username, _id: { $ne: u._id } }))) throw new ApiError(409, 'Username is already taken.', { code: 'DUPLICATE', errors: { username: 'Username is already taken.' } });
  if (mail !== u.email && (await User.exists({ email: mail, _id: { $ne: u._id } }))) throw new ApiError(409, 'Email is already in use.', { code: 'DUPLICATE', errors: { email: 'Email is already in use.' } });

  // Status badalne ke liye alag permission (Zoe Hart wali "Denied" entry isi se banti hai)
  const statusChange = b.status && b.status !== u.status;
  if (statusChange && !hasPermission(req.admin, 'accountStatus', 'edit')) {
    await audit.log(req, { action: 'permission_denied', label: 'Attempted account status change', targetType: 'user', targetId: u._id, targetLabel: label(u), result: 'denied' });
    throw new ApiError(403, 'You do not have permission to change account status.', { code: 'PERMISSION_DENIED' });
  }
  if (name !== u.name) changed.push('name');
  if (username !== u.username) changed.push('username');
  if (mail !== u.email) changed.push('email');
  const reason = str(b.reason);
  const prev = u.status;
  u.name = name;
  u.username = username;
  u.email = mail;
  if (statusChange) {
    u.status = b.status;
    u.statusHistory.push({ status: b.status, previousStatus: prev, reason, changedBy: req.admin._id, changedByName: req.admin.name, at: new Date() });
    changed.push('status');
  }
  if (!changed.length) throw new ApiError(400, 'Nothing was changed.', { code: 'NO_CHANGE' });
  u.lastEditedBy = { id: req.admin._id, name: req.admin.name, at: new Date() };
  await u.save();
  await audit.log(req, { action: 'user_edited', targetType: 'user', targetId: u._id, targetLabel: label(u), reason, meta: { fields: changed } });
  ok(res, { user: u }, 'User updated');
});

// DELETE /api/admin/users/:id/photo  (admin sirf inappropriate photo hata sakta hai)
exports.removePhoto = asyncHandler(async (req, res) => {
  const u = await getTarget(req);
  if (!u.avatarUrl) throw new ApiError(400, 'This user has no profile photo.', { code: 'NO_CHANGE' });
  removeUpload(u.avatarUrl);
  u.avatarUrl = '';
  u.lastEditedBy = { id: req.admin._id, name: req.admin.name, at: new Date() };
  await u.save();
  await audit.log(req, { action: 'photo_removed', targetType: 'user', targetId: u._id, targetLabel: label(u), reason: str(req.body?.reason) || undefined });
  ok(res, { user: u }, 'Photo removed');
});