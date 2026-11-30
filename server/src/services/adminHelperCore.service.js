// Admin Helper ka core: permission check, audit log, user/ticket lookup, undo aur "Confirm" card ka execution.
// Rules:
//  - Admin hamesha session se aata hai (ctx.admin). AI kabhi nahi batata ke action kaun kar raha hai.
//  - Har tool apne module ki permission (config/permissions) check karta hai, deny hone par audit log mein "Denied".
//  - Sirf role === 'user' accounts par kaam hota hai. Staff accounts (owner/admin/support) helper se nahi chhede jate.
//  - Har change audit log mein jata hai (meta.via = 'admin_helper'), isliye Activity Logs page par dikhta hai.
const mongoose = require('mongoose');
const User = require('../models/User');
const SupportTicket = require('../models/SupportTicket');
const ReminderRule = require('../models/ReminderRule');
const Announcement = require('../models/Announcement');
const WorkoutSession = require('../models/WorkoutSession');
const Exercise = require('../models/Exercise');
const WorkoutPlan = require('../models/WorkoutPlan');
const WorkoutCategory = require('../models/WorkoutCategory');
const FoodItem = require('../models/FoodItem');
const FoodCategory = require('../models/FoodCategory');
const { hasPermission } = require('../config/permissions');
const { str, escapeRegex, isEmail, usernameIssue } = require('../utils/sanitize');
const { removeUpload } = require('../utils/fileHelpers');
const { CATEGORIES, STATUSES, STATUS_KEYS, PRIORITIES, ACTIVE } = require('../config/support');
const { AUDIENCES } = require('../validators/adminNotify.validator');
const defs = require('../config/ruleDefaults');
const audit = require('./audit.service');
const notifications = require('./notification.service');
const email = require('./email.service');
const runner = require('./ruleRunner.service');
const env = require('../config/env');

const DAY = 86400000;
const STATUS_VALUES = ['active', 'suspended', 'deactivated'];
const VERB = { active: 'Activated', suspended: 'Suspended', deactivated: 'Deactivated' };
const AUD_LABELS = { all: 'All active users', inactive: 'Inactive for 7+ days', new: 'New users (last 7 days)', no_workout: 'No workout logged yet' };

const fail = (m) => { const e = new Error(m); e.userFacing = true; throw e; };
const oid = (v) => mongoose.isValidObjectId(v);
const newId = () => new mongoose.Types.ObjectId().toString();
const clamp = (n, lo, hi, d) => { const x = Number(n); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : d; };
const snip = (s, n = 160) => (String(s || '').length > n ? `${String(s).slice(0, n - 3)}...` : String(s || ''));

/* ---------------- permission + audit ---------------- */
async function need(ctx, mod, lvl, label) {
  if (hasPermission(ctx.admin, mod, lvl)) return;
  if (lvl === 'edit') await audit.log(ctx.req, { action: 'permission_denied', label: label || 'Attempted restricted action (Admin Helper)', targetType: mod, targetLabel: `${mod} (${lvl})`, result: 'denied' });
  fail(`You do not have permission for this (${mod}: ${lvl}).`);
}
const log = (ctx, e) => audit.log(ctx.req, { ...e, meta: { ...(e.meta || {}), via: 'admin_helper' } });
const reasonOf = (ctx, r) => { const s = str(r); return (s.length >= 5 ? s : `Requested by ${ctx.admin.name} via Admin Helper`).slice(0, 300); };

/* ---------------- users ---------------- */
async function findUser(_ctx, a) {
  if (a.userId) {
    if (!oid(a.userId)) fail('Invalid user id.');
    const u = await User.findById(a.userId);
    if (!u || u.role !== 'user') fail('User not found.');
    return u;
  }
  const q = str(a.query || a.username || a.email || a.name).replace(/^@/, '');
  if (!q) fail('Tell me which user (username, email or name).');
  const exact = await User.findOne({ role: 'user', $or: [{ username: q.toLowerCase() }, { email: q.toLowerCase() }] });
  if (exact) return exact;
  const rx = new RegExp(escapeRegex(q), 'i');
  const list = await User.find({ role: 'user', $or: [{ name: rx }, { username: rx }, { email: rx }] }).limit(6);
  if (!list.length) fail(`No user found for "${q}".`);
  if (list.length > 1) fail(`Several users match "${q}": ${list.map((u) => `@${u.username} (${u.name})`).join(', ')}. Ask the admin which one they mean.`);
  return list[0];
}

const userLite = (u) => ({ id: String(u._id), name: u.name, username: u.username, email: u.email, status: u.status, avatarUrl: u.avatarUrl || '', lastLoginAt: u.lastLoginAt || null, createdAt: u.createdAt || null });

async function userCardData(ctx, u) {
  const since7 = new Date(Date.now() - 7 * DAY);
  const [workoutsLogged, workouts7d, tickets, openTickets] = await Promise.all([
    WorkoutSession.countDocuments({ userId: u._id, status: 'completed' }),
    WorkoutSession.countDocuments({ userId: u._id, status: 'completed', date: { $gte: since7 } }),
    SupportTicket.countDocuments({ userId: u._id }),
    SupportTicket.countDocuments({ userId: u._id, status: { $in: [...ACTIVE] } }),
  ]);
  return {
    ...userLite(u), location: u.location || '', bio: u.bio || '', heightCm: u.heightCm || null, currentWeightKg: u.currentWeightKg || null,
    stats: { workoutsLogged, workouts7d, tickets, openTickets },
    history: [...(u.statusHistory || [])].slice(-5).reverse().map((h) => ({ status: h.status, previousStatus: h.previousStatus, reason: h.reason, by: h.changedByName, at: h.at })),
    can: { status: hasPermission(ctx.admin, 'accountStatus', 'edit'), edit: hasPermission(ctx.admin, 'users', 'edit') },
  };
}

// Status badalna (suspend / activate / deactivate): admin panel jaisa hi record + audit log
async function applyStatus(ctx, u, next, reason, meta = {}) {
  const prev = u.status;
  u.status = next;
  u.statusHistory.push({ status: next, previousStatus: prev, reason, changedBy: ctx.admin._id, changedByName: ctx.admin.name, at: new Date() });
  u.lastEditedBy = { id: ctx.admin._id, name: ctx.admin.name, at: new Date() };
  await u.save();
  const action = next === 'suspended' ? 'account_suspended' : next === 'active' ? 'account_reactivated' : 'account_deactivated';
  await log(ctx, { action, targetType: 'user', targetId: u._id, targetLabel: `@${u.username}`, reason, meta: { from: prev, to: next, ...meta } });
  return prev;
}

/* ---------------- enable / disable (catalogue) ---------------- */
const TOGGLE = {
  Exercise: { Model: Exercise, mod: 'workouts', type: 'exercise', en: 'exercise_enabled', dis: 'exercise_disabled' },
  WorkoutPlan: { Model: WorkoutPlan, mod: 'workouts', type: 'plan', en: 'plan_enabled', dis: 'plan_disabled' },
  WorkoutCategory: { Model: WorkoutCategory, mod: 'workouts', type: 'category', en: 'category_updated', dis: 'category_updated' },
  FoodItem: { Model: FoodItem, mod: 'nutrition', type: 'food', en: 'food_enabled', dis: 'food_disabled' },
  FoodCategory: { Model: FoodCategory, mod: 'nutrition', type: 'food-category', en: 'food_category_updated', dis: 'food_category_updated' },
};

async function setActive(ctx, modelName, doc, active, meta = {}) {
  const t = TOGGLE[modelName];
  const prev = doc.active;
  doc.active = active;
  doc.lastEditedBy = { name: ctx.admin.name, at: new Date() };
  await doc.save();
  await log(ctx, { action: active ? t.en : t.dis, targetType: t.type, targetId: doc._id, targetLabel: doc.name, meta: { ...(t.en === t.dis ? { changes: [active ? 'enabled' : 'disabled'] } : {}), ...meta } });
  return prev;
}

/* ---------------- support tickets ---------------- */
async function findTicket(a) {
  let t = null;
  if (a.ticketId && oid(a.ticketId)) t = await SupportTicket.findById(a.ticketId);
  else {
    const code = str(a.code || a.ticket || a.ticketId).toUpperCase();
    if (/^SUP-\d+$/.test(code)) t = await SupportTicket.findOne({ code });
  }
  if (!t) fail('Ticket not found. Use its code like SUP-0004.');
  return t;
}

async function ticketCard(t) {
  const u = await User.findById(t.userId).select('name username email status');
  return {
    id: String(t._id), code: t.code, subject: t.subject, status: t.status, statusLabel: STATUSES[t.status], priority: t.priority, category: CATEGORIES[t.category] || t.category,
    user: u ? { id: String(u._id), name: u.name, username: u.username, status: u.status } : null, assignedTo: t.assignedTo?.name || null,
    needsStaff: ACTIVE.includes(t.status) && t.lastReplyBy === 'user', lastMessageAt: t.lastMessageAt,
    messages: (t.messages || []).slice(-8).map((m) => ({ from: m.from, author: m.authorName, internal: !!m.internal, body: snip(m.body, 400), at: m.createdAt })),
  };
}

/* ---------------- announcements ---------------- */
const baseAud = { role: 'user', status: 'active' };
async function audienceIds(key) {
  if (key === 'all') return User.find(baseAud).distinct('_id');
  if (key === 'new') return User.find({ ...baseAud, createdAt: { $gte: new Date(Date.now() - 7 * DAY) } }).distinct('_id');
  if (key === 'inactive') { const c = new Date(Date.now() - 7 * DAY); return User.find({ ...baseAud, createdAt: { $lt: c }, $or: [{ lastLoginAt: null }, { lastLoginAt: { $lt: c } }] }).distinct('_id'); }
  const done = await WorkoutSession.distinct('userId', { status: 'completed' });
  return User.find({ ...baseAud, _id: { $nin: done } }).distinct('_id');
}

/* ---------------- reminder rules ---------------- */
async function ensureRules() {
  for (const [key, d] of Object.entries(defs)) {
    await ReminderRule.updateOne({ key }, { $setOnInsert: { key, enabled: false, time: d.time, tz: 'UTC', threshold: d.threshold, weekday: d.weekday, title: d.title, message: d.message } }, { upsert: true });
  }
}
async function findRule(key) {
  const k = str(key);
  if (!defs[k]) fail(`Unknown rule. Available: ${Object.keys(defs).join(', ')}.`);
  await ensureRules();
  const r = await ReminderRule.findOne({ key: k });
  if (!r) fail('Rule not found.');
  return r;
}

/* ---------------- UNDO ---------------- */
async function undo(ctx, a) {
  const p = a.prev || {};
  switch (a.kind) {
    case 'user_status': {
      await need(ctx, 'accountStatus', 'edit');
      const u = await findUser(ctx, { userId: a.refs[0] });
      if (u.status !== p.after) fail(`@${u.username} is now ${u.status}, so this cannot be undone automatically.`);
      await applyStatus(ctx, u, p.status, 'Undo via Admin Helper', { undo: true });
      return `@${u.username} is back to ${p.status}.`;
    }
    case 'bulk_status': {
      await need(ctx, 'accountStatus', 'edit');
      let n = 0;
      for (const it of p.items || []) {
        const u = await User.findById(it.id);
        if (u && u.role === 'user' && u.status === p.after) { await applyStatus(ctx, u, it.status, 'Undo via Admin Helper', { undo: true, bulk: true }); n += 1; }
      }
      return `Restored ${n} account${n === 1 ? '' : 's'}.`;
    }
    case 'user_edit': {
      await need(ctx, 'users', 'edit');
      const u = await findUser(ctx, { userId: a.refs[0] });
      for (const k of ['username', 'email']) {
        if (p[k] !== undefined && p[k] !== u[k] && (await User.exists({ [k]: p[k], _id: { $ne: u._id } }))) fail(`Cannot restore: that ${k} is now used by someone else.`);
      }
      for (const k of ['name', 'username', 'email']) if (p[k] !== undefined) u[k] = p[k];
      u.lastEditedBy = { id: ctx.admin._id, name: ctx.admin.name, at: new Date() };
      await u.save();
      await log(ctx, { action: 'user_edited', targetType: 'user', targetId: u._id, targetLabel: `@${u.username}`, reason: 'Undo via Admin Helper', meta: { fields: Object.keys(p), undo: true } });
      return `Restored @${u.username}'s details.`;
    }
    case 'toggle': {
      const t = TOGGLE[p.model];
      if (!t) fail('Cannot undo this.');
      await need(ctx, t.mod, 'edit');
      const doc = await t.Model.findById(a.refs[0]);
      if (!doc) fail('Item no longer exists.');
      await setActive(ctx, p.model, doc, p.active, { undo: true });
      return `${doc.name} is ${p.active ? 'enabled' : 'disabled'} again.`;
    }
    case 'ticket': {
      await need(ctx, 'support', 'edit');
      const t = await SupportTicket.findById(a.refs[0]);
      if (!t) fail('Ticket no longer exists.');
      t.status = p.status; t.priority = p.priority; t.assignedTo = p.assignedTo || undefined; t.resolvedAt = p.resolvedAt || undefined; t.closedAt = p.closedAt || undefined;
      await t.save();
      await log(ctx, { action: 'ticket_updated', targetType: 'ticket', targetId: t._id, targetLabel: t.code, meta: { changes: ['undo'] } });
      return `${t.code} restored.`;
    }
    case 'rule': {
      await need(ctx, 'notifications', 'edit');
      const r = await findRule(p.key);
      for (const k of ['enabled', 'time', 'threshold']) if (p[k] !== undefined) r[k] = p[k];
      r.updatedBy = { id: ctx.admin._id, name: ctx.admin.name };
      await r.save();
      await log(ctx, { action: 'rule_updated', targetType: 'reminder-rule', targetId: r._id, targetLabel: defs[r.key].label, meta: { enabled: r.enabled, undo: true } });
      return `${defs[r.key].label} restored.`;
    }
    case 'food_edit': {
      await need(ctx, 'nutrition', 'edit');
      const f = await FoodItem.findById(a.refs[0]);
      if (!f) fail('Food item no longer exists.');
      Object.assign(f, p.fields || {}, { lastEditedBy: { name: ctx.admin.name, at: new Date() } });
      await f.save();
      await log(ctx, { action: 'food_updated', targetType: 'food', targetId: f._id, targetLabel: f.name, meta: { undo: true } });
      return `${f.name} restored.`;
    }
    default:
      return fail('This action cannot be undone.');
  }
}

/* ---------------- CONFIRM cards ---------------- */
// payload server ne DB mein rakha hota hai; yahan dobara permission aur validation hoti hai
async function executeConfirm(ctx, kind, p) {
  switch (kind) {
    case 'bulk_status': {
      await need(ctx, 'accountStatus', 'edit', 'Attempted bulk status change (Admin Helper)');
      if (!STATUS_VALUES.includes(p.status)) fail('Invalid status.');
      const items = [];
      let skipped = 0;
      for (const id of (p.ids || []).slice(0, 25)) {
        const u = oid(id) ? await User.findById(id) : null;
        if (!u || u.role !== 'user' || u.status === p.status) { skipped += 1; continue; }
        const prev = await applyStatus(ctx, u, p.status, p.reason, { bulk: true });
        items.push({ id: String(u._id), status: prev });
      }
      return {
        text: `${VERB[p.status]} ${items.length} account${items.length === 1 ? '' : 's'}${skipped ? ` (${skipped} skipped)` : ''}.`,
        action: items.length ? { id: newId(), kind: 'bulk_status', label: `${VERB[p.status]} ${items.length} accounts`, refs: items.map((i) => i.id), prev: { items, after: p.status } } : undefined,
      };
    }
    case 'remove_photo': {
      await need(ctx, 'users', 'edit', 'Attempted photo removal (Admin Helper)');
      const u = await findUser(ctx, { userId: p.userId });
      if (!u.avatarUrl) fail('This user has no profile photo.');
      removeUpload(u.avatarUrl);
      u.avatarUrl = '';
      u.lastEditedBy = { id: ctx.admin._id, name: ctx.admin.name, at: new Date() };
      await u.save();
      await log(ctx, { action: 'photo_removed', targetType: 'user', targetId: u._id, targetLabel: `@${u.username}`, reason: p.reason });
      return { text: `Removed @${u.username}'s profile photo.` };
    }
    case 'announcement': {
      await need(ctx, 'notifications', 'edit', 'Attempted to send announcement (Admin Helper)');
      if (!AUDIENCES.includes(p.audience)) fail('Invalid audience.');
      if ((await Announcement.countDocuments({ createdAt: { $gte: new Date(Date.now() - 3600000) } })) >= 10) fail('Too many announcements in the last hour. Please wait a bit.');
      const ids = await audienceIds(p.audience);
      if (!ids.length) fail('No users match this audience right now.');
      const a = await Announcement.create({ title: p.title, body: p.body, audience: p.audience, link: '', priority: p.priority, sentBy: { id: ctx.admin._id, name: ctx.admin.name } });
      const payload = { category: 'system', type: 'announcement', title: a.title, body: a.body, link: a.link, priority: a.priority, dedupeKey: `ann:${a._id}`, meta: { announcementId: String(a._id) } };
      const sent = await notifications.broadcast(ids.map((userId) => ({ userId, payload })));
      a.recipients = sent;
      await a.save();
      await log(ctx, { action: 'announcement_sent', targetType: 'announcement', targetId: a._id, targetLabel: a.title, meta: { audience: p.audience, recipients: sent } });
      return { text: `Announcement sent to ${sent} user${sent === 1 ? '' : 's'}.` };
    }
    case 'ticket_reply': {
      await need(ctx, 'support', 'edit', 'Attempted to reply to ticket (Admin Helper)');
      const t = await findTicket({ ticketId: p.ticketId });
      if (t.status === 'closed') fail('This ticket is closed. Reopen it first.');
      const body = str(p.body);
      t.messages.push({ from: 'staff', authorId: ctx.admin._id, authorName: ctx.admin.name, body, internal: false });
      t.lastMessageAt = new Date(); t.lastReplyBy = 'staff';
      if (!t.firstResponseAt) t.firstResponseAt = t.lastMessageAt;
      if (t.status === 'open' || t.status === 'resolved') t.status = 'in_progress';
      if (!t.assignedTo?.id) t.assignedTo = { id: ctx.admin._id, name: ctx.admin.name };
      if (['waiting', 'resolved', 'in_progress'].includes(p.status)) { t.status = p.status; if (p.status === 'resolved') t.resolvedAt = new Date(); }
      await t.save();
      await log(ctx, { action: 'ticket_replied', targetType: 'ticket', targetId: t._id, targetLabel: `${t.code} ${t.subject}` });
      const link = `/support?ticket=${t._id}`;
      notifications.create(t.userId, { category: 'support', type: 'support_reply', title: `Reply on ${t.code}`, body: snip(body, 110), link, meta: { ticketId: String(t._id) } }).catch(() => {});
      User.findById(t.userId).then((u) => u && email.sendMail({ to: u.email, ...email.supportReplyEmail({ name: u.name, code: t.code, subject: t.subject, body, link: `${env.clientUrl}${link}` }) })).catch((e) => console.error('Support email failed:', e.message));
      return { text: `Reply sent on ${t.code}.` };
    }
    case 'rule_run': {
      await need(ctx, 'notifications', 'edit', 'Attempted to run reminder rule (Admin Helper)');
      const r = await findRule(p.key);
      const out = await runner.run(r);
      await log(ctx, { action: 'rule_run', targetType: 'reminder-rule', targetId: r._id, targetLabel: defs[r.key].label, meta: out });
      return { text: out.sent ? `Sent to ${out.sent} user${out.sent === 1 ? '' : 's'}.` : 'Nobody new to notify right now.' };
    }
    default:
      return fail('Unknown confirmation.');
  }
}

module.exports = {
  DAY, STATUS_VALUES, VERB, AUD_LABELS, fail, oid, newId, clamp, snip, need, log, reasonOf,
  findUser, userLite, userCardData, applyStatus, TOGGLE, setActive, findTicket, ticketCard, audienceIds, ensureRules, findRule,
  undo, executeConfirm,
  // tools file ke liye re-export
  deps: { User, SupportTicket, Exercise, WorkoutPlan, WorkoutCategory, FoodItem, FoodCategory, Announcement, ReminderRule, WorkoutSession, defs, runner, STATUS_KEYS, PRIORITIES, STATUSES, CATEGORIES, ACTIVE, AUDIENCES, isEmail, usernameIssue },
};