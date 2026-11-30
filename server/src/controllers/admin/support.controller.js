const mongoose = require('mongoose');
const User = require('../../models/User');
const SupportTicket = require('../../models/SupportTicket');
const SupportRequest = require('../../models/SupportRequest');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str, escapeRegex } = require('../../utils/sanitize');
const { getPage, pageMeta } = require('../../utils/pagination');
const env = require('../../config/env');
const audit = require('../../services/audit.service');
const notifications = require('../../services/notification.service');
const email = require('../../services/email.service');
const { ACTIVE, CATEGORIES, STATUSES, STATUS_KEYS, PRIORITIES, CATEGORY_KEYS } = require('../../config/support');

const notFound = (w = 'Ticket') => new ApiError(404, `${w} not found.`, { code: 'NOT_FOUND' });
const snippet = (s) => (s.length > 110 ? `${s.slice(0, 107)}...` : s);
const needsStaff = (t) => ACTIVE.includes(t.status) && t.lastReplyBy === 'user';

const listJson = (t, u) => ({
  id: String(t._id), code: t.code, subject: t.subject, category: t.category, categoryLabel: CATEGORIES[t.category], priority: t.priority, status: t.status, statusLabel: STATUSES[t.status],
  userName: u?.name || 'Deleted user', username: u?.username, lastMessageAt: t.lastMessageAt, lastReplyBy: t.lastReplyBy, needsStaff: needsStaff(t),
  assignedTo: t.assignedTo?.name || null, assignedToMe: false, messageCount: t.messages.length, createdAt: t.createdAt,
});

/* ---------------- Summary ---------------- */
exports.summary = asyncHandler(async (_req, res) => {
  const since7 = new Date(Date.now() - 7 * 86400000);
  const since30 = new Date(Date.now() - 30 * 86400000);
  const [open, progress, waiting, resolved7, awaiting, fresh, fr] = await Promise.all([
    SupportTicket.countDocuments({ status: 'open' }), SupportTicket.countDocuments({ status: 'in_progress' }), SupportTicket.countDocuments({ status: 'waiting' }),
    SupportTicket.countDocuments({ resolvedAt: { $gte: since7 } }),
    SupportTicket.countDocuments({ status: { $in: [...ACTIVE] }, lastReplyBy: 'user' }),
    SupportRequest.countDocuments({ status: 'new' }),
    SupportTicket.aggregate([{ $match: { firstResponseAt: { $gte: since30 } } }, { $group: { _id: null, avg: { $avg: { $subtract: ['$firstResponseAt', '$createdAt'] } } } }]),
  ]);
  ok(res, { open, inProgress: progress, waiting, resolved7, awaitingStaff: awaiting, websiteNew: fresh, avgFirstResponseHours: fr[0] ? Math.round((fr[0].avg / 3600000) * 10) / 10 : null });
});

/* ---------------- Tickets ---------------- */
// GET /api/admin/support/tickets?status=active|all|<status>&category=&priority=&assigned=me|none&needs=staff&search=&page=
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 10);
  const q = req.query;
  const f = {};
  if (STATUS_KEYS.includes(q.status)) f.status = q.status; else if (q.status !== 'all') f.status = { $in: [...ACTIVE] };
  if (CATEGORY_KEYS.includes(q.category)) f.category = q.category;
  if (PRIORITIES.includes(q.priority)) f.priority = q.priority;
  if (q.assigned === 'me') f['assignedTo.id'] = req.admin._id;
  if (q.assigned === 'none') f['assignedTo.id'] = { $exists: false };
  if (q.needs === 'staff') { f.status = { $in: [...ACTIVE] }; f.lastReplyBy = 'user'; }
  const s = str(q.search);
  if (s) {
    const rx = new RegExp(escapeRegex(s), 'i');
    const ids = await User.find({ $or: [{ name: rx }, { username: rx }, { email: rx }] }).limit(50).distinct('_id');
    f.$or = [{ code: rx }, { subject: rx }, { userId: { $in: ids } }];
  }
  const [items, total] = await Promise.all([SupportTicket.find(f).sort({ lastMessageAt: -1 }).skip(skip).limit(limit), SupportTicket.countDocuments(f)]);
  const users = await User.find({ _id: { $in: items.map((t) => t.userId) } }).select('name username');
  const um = Object.fromEntries(users.map((u) => [String(u._id), u]));
  ok(res, { items: items.map((t) => ({ ...listJson(t, um[String(t.userId)]), assignedToMe: String(t.assignedTo?.id) === String(req.admin._id) })), pagination: pageMeta(page, limit, total) });
});

// GET /api/admin/support/tickets/:id  (internal notes samet)
exports.get = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
  const t = await SupportTicket.findById(req.params.id);
  if (!t) throw notFound();
  const [u, count] = await Promise.all([User.findById(t.userId).select('name username email createdAt status'), SupportTicket.countDocuments({ userId: t.userId })]);
  ok(res, {
    ticket: {
      ...listJson(t, u), assignedToMe: String(t.assignedTo?.id) === String(req.admin._id), resolvedAt: t.resolvedAt, firstResponseAt: t.firstResponseAt, resolutionNote: t.resolutionNote || '', resolvedBy: t.resolvedBy?.name || null,
      messages: t.messages.map((m) => ({ id: String(m._id), from: m.from, author: m.authorName, internal: m.internal, body: m.body, createdAt: m.createdAt })),
      user: u ? { id: String(u._id), name: u.name, username: u.username, email: u.email, joinedAt: u.createdAt, status: u.status, tickets: count } : null,
    },
  });
});

// POST /api/admin/support/tickets/:id/reply  { body, internal?, status? }
exports.reply = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
  const t = await SupportTicket.findById(req.params.id);
  if (!t) throw notFound();
  const internal = !!req.body.internal;
  if (t.status === 'closed' && !internal) throw new ApiError(409, 'This ticket is closed. Reopen it first.', { code: 'TICKET_CLOSED' });
  const body = str(req.body.body);
  t.messages.push({ from: 'staff', authorId: req.admin._id, authorName: req.admin.name, body, internal });
  let notifyStatus = null;

  if (!internal) {
    t.lastMessageAt = new Date();
    t.lastReplyBy = 'staff';
    if (!t.firstResponseAt) t.firstResponseAt = t.lastMessageAt;
    if (t.status === 'open' || t.status === 'resolved') t.status = 'in_progress';
    if (!t.assignedTo?.id) t.assignedTo = { id: req.admin._id, name: req.admin.name }; // jawab dene wala khud assign
  }
  if (!internal && ['waiting', 'resolved', 'in_progress'].includes(req.body.status)) {
    t.status = req.body.status;
        if (t.status === 'resolved') { t.resolvedAt = new Date(); t.resolutionNote = body; t.resolvedBy = { id: req.admin._id, name: req.admin.name }; notifyStatus = 'resolved'; }
  }
  await t.save();
  await audit.log(req, { action: internal ? 'ticket_note' : 'ticket_replied', targetType: 'ticket', targetId: t._id, targetLabel: `${t.code} ${t.subject}` });

  if (!internal) { // user ko Support group mein live notification (sound + popup) aur email
    const link = `/support?ticket=${t._id}`;
    notifications.create(t.userId, { category: 'support', type: 'support_reply', title: `Reply on ${t.code}`, body: snippet(body), link, meta: { ticketId: String(t._id) } }).catch(() => {});
    User.findById(t.userId).then((u) => u && email.sendMail({ to: u.email, ...email.supportReplyEmail({ name: u.name, code: t.code, subject: t.subject, body, link: `${env.clientUrl}${link}` }) })).catch((e) => console.error('Support email failed:', e.message));
  }
  ok(res, { status: t.status, notifyStatus }, internal ? 'Note added' : 'Reply sent');
});

// PATCH /api/admin/support/tickets/:id  { status?, priority?, assign?: 'me' | 'none' }
exports.update = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
  const t = await SupportTicket.findById(req.params.id);
  if (!t) throw notFound();
  const b = req.body;
  const changes = [];
  if (b.status && b.status !== t.status) {
    if (!STATUS_KEYS.includes(b.status)) throw new ApiError(422, 'Invalid status.', { code: 'VALIDATION_ERROR' });
        const note = str(b.resolutionNote);
    if (b.status === 'resolved' && (note.length < 5 || note.length > 1000)) {
      throw new ApiError(422, 'Add a resolution note (5 to 1000 characters).', { code: 'VALIDATION_ERROR', errors: { resolutionNote: 'Add a resolution note (5 to 1000 characters)' } });
    }
    t.status = b.status;
    if (b.status === 'resolved') {
      t.resolutionNote = note;
      t.resolvedBy = { id: req.admin._id, name: req.admin.name };
      t.messages.push({ from: 'staff', authorId: req.admin._id, authorName: req.admin.name, body: `Resolution: ${note}` }); // user ko thread mein dikhta hai
      t.lastMessageAt = new Date();
      t.lastReplyBy = 'staff';
      if (!t.firstResponseAt) t.firstResponseAt = t.lastMessageAt;
    } else if (['open', 'in_progress', 'waiting'].includes(b.status)) {
      t.resolutionNote = undefined;
      t.resolvedBy = undefined;
    }
    t.resolvedAt = b.status === 'resolved' ? new Date() : undefined;
    t.closedAt = b.status === 'closed' ? new Date() : undefined;
    changes.push(`status: ${b.status}`);
    if (['resolved', 'closed'].includes(b.status)) {
      notifications.create(t.userId, { category: 'support', type: 'support_status', title: `Ticket ${t.code} ${b.status}`, body: b.status === 'resolved' ? 'We marked this as resolved. If it is not fixed, reply to reopen it.' : 'This ticket has been closed.', link: `/support?ticket=${t._id}`, meta: { ticketId: String(t._id) } }).catch(() => {});
    }
  }
  if (b.priority && b.priority !== t.priority) {
    if (!PRIORITIES.includes(b.priority)) throw new ApiError(422, 'Invalid priority.', { code: 'VALIDATION_ERROR' });
    t.priority = b.priority; changes.push(`priority: ${b.priority}`);
  }
  if (b.assign === 'me') { t.assignedTo = { id: req.admin._id, name: req.admin.name }; changes.push('assigned to self'); }
  if (b.assign === 'none') { t.assignedTo = undefined; changes.push('unassigned'); }
  if (!changes.length) throw new ApiError(400, 'Nothing was changed.', { code: 'NO_CHANGE' });
  await t.save();
  await audit.log(req, { action: 'ticket_updated', targetType: 'ticket', targetId: t._id, targetLabel: t.code, meta: { changes } });
  ok(res, { status: t.status, priority: t.priority }, 'Ticket updated');
});

/* ---------------- Website contact messages (landing page form) ---------------- */
exports.messages = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 10);
  const f = ['new', 'in_progress', 'resolved'].includes(req.query.status) ? { status: req.query.status } : {};
  const [items, total] = await Promise.all([SupportRequest.find(f).sort({ createdAt: -1 }).skip(skip).limit(limit), SupportRequest.countDocuments(f)]);
  ok(res, { items: items.map((m) => ({ id: String(m._id), name: m.name, email: m.email, topic: m.topic, subject: m.subject, message: m.message, status: m.status, resolutionNote: m.resolutionNote || '', resolvedAt: m.resolvedAt, resolvedBy: m.resolvedBy?.name || null, createdAt: m.createdAt })), pagination: pageMeta(page, limit, total) });
});

exports.messageStatus = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || !['new', 'in_progress', 'resolved'].includes(req.body.status)) throw notFound('Message');
  const note = str(req.body.resolutionNote);
  if (req.body.status === 'resolved' && (note.length < 5 || note.length > 1000)) {
    throw new ApiError(422, 'Add a resolution note (5 to 1000 characters).', { code: 'VALIDATION_ERROR', errors: { resolutionNote: 'Add a resolution note (5 to 1000 characters)' } });
  }
  const m = await SupportRequest.findById(req.params.id);
  if (!m) throw notFound('Message');
  m.status = req.body.status;
  if (m.status === 'resolved') {
    m.resolutionNote = note;
    m.resolvedAt = new Date();
    m.resolvedBy = { id: req.admin._id, name: req.admin.name };
  } else {
    m.resolutionNote = undefined;
    m.resolvedAt = undefined;
    m.resolvedBy = undefined;
  }
  await m.save();
  await audit.log(req, { action: 'ticket_updated', targetType: 'website-message', targetId: m._id, targetLabel: m.topic || 'Website message', meta: { changes: [`status: ${m.status}`], resolutionNote: m.resolutionNote } });
  ok(res, { status: m.status }, 'Status updated');
});

// Visitor ko email se jawab
exports.messageReply = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound('Message');
  const m = await SupportRequest.findById(req.params.id);
  if (!m || !m.email) throw notFound('Message');
  const body = str(req.body.body);
  await email.sendMail({ to: m.email, ...email.contactReplyEmail({ name: m.name || 'there', body, original: m.message }) });
  if (m.status === 'new') m.status = 'in_progress';
  await m.save();
  await audit.log(req, { action: 'message_replied', targetType: 'website-message', targetId: m._id, targetLabel: m.topic || 'Website message' });
  ok(res, { status: m.status }, 'Reply emailed');
});