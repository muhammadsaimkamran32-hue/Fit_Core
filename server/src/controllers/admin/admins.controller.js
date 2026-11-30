const mongoose = require('mongoose');
const User = require('../../models/User');
const AdminInvite = require('../../models/AdminInvite');
const AuditLog = require('../../models/AuditLog');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str, escapeRegex } = require('../../utils/sanitize');
const { getPage, pageMeta } = require('../../utils/pagination');
const token = require('../../services/token.service');
const audit = require('../../services/audit.service');
const email = require('../../services/email.service');
const env = require('../../config/env');
const { ROLES, STAFF_ROLES } = require('../../config/roles');
const { effectivePermissions } = require('../../config/permissions');

// Admin Management (sirf Owner): invite, role + module permissions, suspend / revoke. Har action audit log mein.
const INVITE_HOURS = 48;
const ASSIGNABLE = [ROLES.ADMIN, ROLES.SUPPORT_AGENT]; // Owner role kabhi assign nahi hota
const ROLE_LABEL = { owner: 'Owner', admin: 'Admin', support_agent: 'Support Agent' };
const MODULE_LABELS = {
  dashboard: ['Dashboard', 'Overview cards and platform summary'],
  users: ['User management', 'View and edit user accounts'],
  accountStatus: ['Account status', 'Suspend, reactivate or deactivate users'],
  workouts: ['Workout management', 'Exercises, plans and categories'],
  nutrition: ['Nutrition management', 'Food catalogue and categories'],
  support: ['Support & feedback', 'Tickets and website messages'],
  notifications: ['Notifications & reminders', 'Announcements and reminder rules'],
  activityLogs: ['Activity logs', 'Read the audit trail'],
};

const defaultsFor = (role) => effectivePermissions({ role, permissions: {} });
const MODULES = Object.keys(defaultsFor(ROLES.ADMIN));

// Owner jo matrix bhejta hai => sirf role defaults se farak wale overrides store hote hain (edit ke saath view lazmi)
function overridesFor(role, input) {
  const base = defaultsFor(role);
  const out = {};
  if (!input || typeof input !== 'object') return out;
  MODULES.forEach((m) => {
    const want = input[m];
    if (!want || typeof want !== 'object') return;
    const edit = want.edit === true;
    const view = want.view === true || edit;
    if (view !== base[m].view || edit !== base[m].edit) out[m] = { view, edit };
  });
  return out;
}

const row = (u, invite) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  username: u.username,
  role: u.role,
  status: u.status,
  avatarUrl: u.avatarUrl,
  lastLoginAt: u.lastLoginAt,
  createdAt: u.createdAt,
  customized: Object.keys(u.permissions || {}).length > 0,
  invite: invite ? { expiresAt: invite.expiresAt, expired: invite.expiresAt < new Date(), invitedBy: invite.invitedByName } : null,
});

async function findStaff(req, { mutate = false } = {}) {
  const { id } = req.params;
  const u = mongoose.isValidObjectId(id) ? await User.findById(id) : null;
  if (!u || !STAFF_ROLES.includes(u.role)) throw new ApiError(404, 'Admin account not found.', { code: 'NOT_FOUND' });
  if (mutate && u.role === ROLES.OWNER) throw new ApiError(403, 'The Owner account cannot be changed here.', { code: 'OWNER_PROTECTED' });
  if (mutate && String(u._id) === String(req.admin._id)) throw new ApiError(403, 'You cannot change your own access.', { code: 'SELF_PROTECTED' });
  return u;
}

async function freeUsername(mail) {
  const base = (mail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') || 'staff').slice(0, 12).padEnd(3, 'x');
  for (let i = 0; i < 6; i += 1) {
    const cand = i === 0 ? base : `${base}${Math.floor(1000 + Math.random() * 9000)}`;
    if (!(await User.exists({ username: cand }))) return cand;
  }
  return `${base}${Date.now().toString(36)}`.slice(0, 20);
}

// Purane invites invalid, naya token + email. Email fail ho to bhi account bana rehta hai (Owner "Resend" kar sakta hai)
async function sendInvite(user, req) {
  await AdminInvite.deleteMany({ userId: user._id });
  const raw = token.randomToken();
  const invite = await AdminInvite.create({
    userId: user._id,
    tokenHash: token.sha256(raw),
    expiresAt: new Date(Date.now() + INVITE_HOURS * 3600000),
    invitedBy: req.admin._id,
    invitedByName: req.admin.name,
  });
  const link = `${env.clientUrl}/admin/accept-invite?token=${raw}`;
  let delivered = false;
  try {
    const sent = await email.sendMail({ to: user.email, ...email.adminInviteEmail({ name: user.name, roleLabel: ROLE_LABEL[user.role], invitedBy: req.admin.name, link, hours: INVITE_HOURS }) });
    delivered = !!sent.delivered;
  } catch (err) {
    console.error('Invite email failed:', err.message);
  }
  return { invite, delivered, devLink: !delivered && !env.isProd ? link : undefined }; // dev link sirf development mein
}

const label = (u) => `${u.name} (${ROLE_LABEL[u.role]})`;

// GET /api/admin/admins/permissions  (matrix ke liye modules + har role ke defaults)
exports.meta = asyncHandler(async (_req, res) => {
  ok(res, {
    modules: MODULES.map((key) => ({ key, label: MODULE_LABELS[key]?.[0] || key, hint: MODULE_LABELS[key]?.[1] || '' })),
    roles: Object.fromEntries(ASSIGNABLE.map((r) => [r, defaultsFor(r)])),
  });
});

// GET /api/admin/admins
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 8);
  const f = { role: { $in: STAFF_ROLES } };
  if (STAFF_ROLES.includes(req.query.role)) f.role = req.query.role;
  if (['pending', 'active', 'suspended', 'deactivated'].includes(req.query.status)) f.status = req.query.status;
  const s = str(req.query.search);
  if (s) {
    const rx = new RegExp(escapeRegex(s), 'i');
    f.$or = [{ name: rx }, { email: rx }, { username: rx }];
  }
  const [items, total] = await Promise.all([User.find(f).sort({ createdAt: 1 }).skip(skip).limit(limit), User.countDocuments(f)]);
  const pendingIds = items.filter((u) => u.status === 'pending').map((u) => u._id);
  const invites = pendingIds.length ? await AdminInvite.find({ userId: { $in: pendingIds } }) : [];
  const byUser = Object.fromEntries(invites.map((i) => [String(i.userId), i]));
  ok(res, { items: items.map((u) => row(u, byUser[String(u._id)])), pagination: pageMeta(page, limit, total) });
});

// GET /api/admin/admins/:id
exports.getOne = asyncHandler(async (req, res) => {
  const u = await findStaff(req);
  const invite = u.status === 'pending' ? await AdminInvite.findOne({ userId: u._id }).sort({ createdAt: -1 }) : null;
  const recent = await AuditLog.find({ adminId: u._id }).sort({ createdAt: -1 }).limit(8).select('actionLabel result targetLabel createdAt');
  ok(res, {
    admin: {
      ...row(u, invite),
      permissions: effectivePermissions(u),
      defaults: defaultsFor(u.role),
      statusHistory: [...(u.statusHistory || [])].reverse().slice(0, 20),
    },
    recent: recent.map((r) => ({ id: String(r._id), label: r.actionLabel, result: r.result, target: r.targetLabel, at: r.createdAt })),
  });
});

// POST /api/admin/admins/invite  { name, email, role, permissions? }
exports.invite = asyncHandler(async (req, res) => {
  const name = str(req.body.name);
  const mail = str(req.body.email).toLowerCase();
  const { role } = req.body;
  if (await User.exists({ email: mail })) {
    throw new ApiError(409, 'An account with this email already exists.', { code: 'EMAIL_TAKEN', errors: { email: 'An account with this email already exists' } });
  }
  const user = await User.create({
    name,
    email: mail,
    username: await freeUsername(mail),
    role,
    status: 'pending', // invite accept hone tak login nahi
    passwordHash: await User.hashPassword(token.randomToken()), // random: invite accept par Owner ka diya password set hota hai
    permissions: overridesFor(role, req.body.permissions),
    statusHistory: [{ status: 'pending', reason: `Invited as ${ROLE_LABEL[role]}`, changedBy: req.admin._id, changedByName: req.admin.name, at: new Date() }],
  });
  const { invite, delivered, devLink } = await sendInvite(user, req);
  await audit.log(req, { action: 'admin_invited', targetType: 'admin', targetId: user._id, targetLabel: label(user), meta: { role, emailSent: delivered, customModules: Object.keys(user.permissions || {}) } });
  ok(res, { admin: row(user, invite), emailSent: delivered, devLink }, delivered ? 'Invite sent' : 'Account created, but the invite email could not be sent');
});

// PUT /api/admin/admins/:id  { role, permissions, reason }
exports.update = asyncHandler(async (req, res) => {
  const u = await findStaff(req, { mutate: true });
  const role = req.body.role || u.role;
  if (!ASSIGNABLE.includes(role)) throw new ApiError(422, 'Choose Admin or Support Agent.', { code: 'VALIDATION_ERROR', errors: { role: 'Choose Admin or Support Agent' } });
  const reason = str(req.body.reason);
  const before = effectivePermissions(u);
  const nextOverrides = req.body.permissions ? overridesFor(role, req.body.permissions) : role !== u.role ? {} : u.permissions || {};
  const after = effectivePermissions({ role, permissions: nextOverrides });
  const changed = MODULES.filter((m) => before[m].view !== after[m].view || before[m].edit !== after[m].edit).map((m) => ({ module: m, from: before[m], to: after[m] }));
  if (role === u.role && !changed.length) throw new ApiError(400, 'No changes to save.', { code: 'NO_CHANGE' });

  const fromRole = u.role;
  u.role = role;
  u.permissions = nextOverrides;
  u.markModified('permissions');
  u.lastEditedBy = { id: req.admin._id, name: req.admin.name, at: new Date() };
  await u.save(); // adminAuth har request par DB se role/permissions padhta hai => change turant lagu
  await audit.log(req, { action: 'admin_updated', targetType: 'admin', targetId: u._id, targetLabel: label(u), reason, meta: { role: { from: fromRole, to: role }, changed } });
  ok(res, { admin: { ...row(u), permissions: after } }, 'Access updated');
});

// PATCH /api/admin/admins/:id/status  { status: active|suspended|deactivated, reason }
exports.changeStatus = asyncHandler(async (req, res) => {
  const u = await findStaff(req, { mutate: true });
  if (u.status === 'pending') throw new ApiError(409, 'This person has not accepted the invite yet. Cancel the invite instead.', { code: 'INVITE_PENDING' });
  const next = req.body.status;
  if (u.status === next) throw new ApiError(400, `Account is already ${next}.`, { code: 'NO_CHANGE' });
  const reason = str(req.body.reason);
  const prev = u.status;
  u.status = next;
  u.statusHistory.push({ status: next, previousStatus: prev, reason, changedBy: req.admin._id, changedByName: req.admin.name, at: new Date() });
  u.lastEditedBy = { id: req.admin._id, name: req.admin.name, at: new Date() };
  await u.save(); // adminAuth har request par status check karta hai => suspend / revoke par turant bahar
  const action = next === 'suspended' ? 'admin_suspended' : next === 'active' ? 'admin_reactivated' : 'admin_revoked';
  await audit.log(req, { action, targetType: 'admin', targetId: u._id, targetLabel: label(u), reason, meta: { from: prev, to: next } });
  ok(res, { admin: row(u) }, next === 'active' ? 'Access restored' : next === 'suspended' ? 'Admin suspended' : 'Access revoked');
});

// POST /api/admin/admins/:id/resend-invite
exports.resendInvite = asyncHandler(async (req, res) => {
  const u = await findStaff(req, { mutate: true });
  if (u.status !== 'pending') throw new ApiError(409, 'This account is already set up.', { code: 'NOT_PENDING' });
  const { invite, delivered, devLink } = await sendInvite(u, req);
  await audit.log(req, { action: 'admin_invite_resent', targetType: 'admin', targetId: u._id, targetLabel: label(u), meta: { emailSent: delivered } });
  ok(res, { admin: row(u, invite), emailSent: delivered, devLink }, delivered ? 'Invite sent again' : 'The invite email could not be sent');
});

// DELETE /api/admin/admins/:id/invite  (sirf pending: kabhi activate nahi hua, isliye account hata dete hain)
exports.cancelInvite = asyncHandler(async (req, res) => {
  const u = await findStaff(req, { mutate: true });
  if (u.status !== 'pending') throw new ApiError(409, 'Only pending invites can be cancelled. Use Revoke access instead.', { code: 'NOT_PENDING' });
  await AdminInvite.deleteMany({ userId: u._id });
  await u.deleteOne();
  await audit.log(req, { action: 'admin_invite_cancelled', targetType: 'admin', targetId: u._id, targetLabel: label(u) });
  ok(res, null, 'Invite cancelled');
});

/* ---------- Public (invite link wala banda, abhi login nahi) ---------- */
async function findInvite(raw) {
  const rec = await AdminInvite.findOne({ tokenHash: token.sha256(str(raw)), expiresAt: { $gt: new Date() } });
  const user = rec ? await User.findById(rec.userId) : null;
  if (!rec || !user || user.status !== 'pending' || !STAFF_ROLES.includes(user.role)) {
    throw new ApiError(410, 'This invite link is invalid or has expired. Ask the Owner to send a new one.', { code: 'INVITE_INVALID' });
  }
  return { rec, user };
}

// GET /api/admin/invite/:token
exports.inviteInfo = asyncHandler(async (req, res) => {
  const { rec, user } = await findInvite(req.params.token);
  ok(res, { name: user.name, email: user.email, role: user.role, roleLabel: ROLE_LABEL[user.role], invitedBy: rec.invitedByName, expiresAt: rec.expiresAt });
});

// POST /api/admin/invite/accept  { token, password, confirmPassword }
exports.acceptInvite = asyncHandler(async (req, res) => {
  const { user } = await findInvite(req.body.token);
  user.passwordHash = await User.hashPassword(req.body.password);
  user.status = 'active';
  user.statusHistory.push({ status: 'active', previousStatus: 'pending', reason: 'Invite accepted', changedByName: user.name, at: new Date() });
  await user.save();
  await AdminInvite.deleteMany({ userId: user._id }); // link ek hi baar chalta hai
  await audit.log(req, { actor: user, action: 'admin_invite_accepted', targetType: 'admin', targetId: user._id, targetLabel: label(user) });
  ok(res, null, 'Your account is ready. Sign in to continue.');
});