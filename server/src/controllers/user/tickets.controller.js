const mongoose = require('mongoose');
const SupportTicket = require('../../models/SupportTicket');
const Counter = require('../../models/Counter');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const { getPage, pageMeta } = require('../../utils/pagination');
const notifications = require('../../services/notification.service');
const { ACTIVE } = require('../../config/support');

const MAX_MESSAGES = 100;
const notFound = () => new ApiError(404, 'Ticket not found.', { code: 'NOT_FOUND' });
const snippet = (s) => (s.length > 110 ? `${s.slice(0, 107)}...` : s);

// Sirf public messages (internal staff notes kabhi nahi)
const publicMessages = (t) => t.messages.filter((m) => !m.internal);
const listJson = (t) => {
  const last = publicMessages(t).slice(-1)[0];
  return {
    id: String(t._id), code: t.code, subject: t.subject, category: t.category, priority: t.priority, status: t.status,
    lastMessageAt: t.lastMessageAt, lastReplyBy: t.lastReplyBy, messageCount: publicMessages(t).length, preview: last ? snippet(last.body) : '',
    unread: t.lastReplyBy === 'staff' && (!t.userSeenAt || t.userSeenAt < t.lastMessageAt), // staff ka naya jawab jo abhi dekha nahi
    createdAt: t.createdAt,
  };
};
const detailJson = (t) => ({
  ...listJson(t), assignedName: t.assignedTo?.name || null, resolvedAt: t.resolvedAt, closedAt: t.closedAt,
  messages: publicMessages(t).map((m) => ({ id: String(m._id), from: m.from, author: m.from === 'staff' ? `${m.authorName} (Support)` : 'You', body: m.body, createdAt: m.createdAt })),
});
const own = async (req) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
  const t = await SupportTicket.findOne({ _id: req.params.id, userId: req.user._id }); // sirf apna ticket
  if (!t) throw notFound();
  return t;
};

// GET /api/tickets?status=active|done|all&page=
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 12);
  const f = { userId: req.user._id };
  if (req.query.status === 'active') f.status = { $in: [...ACTIVE] };
  if (req.query.status === 'done') f.status = { $in: ['resolved', 'closed'] };
  const [items, total, activeCount, unread] = await Promise.all([
    SupportTicket.find(f).sort({ lastMessageAt: -1 }).skip(skip).limit(limit),
    SupportTicket.countDocuments(f),
    SupportTicket.countDocuments({ userId: req.user._id, status: { $in: [...ACTIVE] } }),
    SupportTicket.find({ userId: req.user._id, lastReplyBy: 'staff' }).select('userSeenAt lastMessageAt'),
  ]);
  ok(res, { items: items.map(listJson), pagination: pageMeta(page, limit, total), activeCount, unreadCount: unread.filter((t) => !t.userSeenAt || t.userSeenAt < t.lastMessageAt).length });
});

// GET /api/tickets/:id  (kholte hi "seen")
exports.get = asyncHandler(async (req, res) => {
  const t = await own(req);
  t.userSeenAt = new Date();
  await t.save();
  ok(res, { ticket: detailJson(t) });
});

// POST /api/tickets
exports.create = asyncHandler(async (req, res) => {
  if ((await SupportTicket.countDocuments({ userId: req.user._id, createdAt: { $gte: new Date(Date.now() - 86400000) } })) >= 10) throw new ApiError(429, 'You have opened many tickets today. Please wait for replies before opening more.', { code: 'RATE_LIMITED' });
  const b = req.body;
  const code = `SUP-${String(await Counter.next('support')).padStart(4, '0')}`;
  const t = await SupportTicket.create({
    code, userId: req.user._id, subject: str(b.subject), category: b.category, priority: b.priority || 'normal',
    messages: [{ from: 'user', authorId: req.user._id, authorName: req.user.name, body: str(b.body) }], userSeenAt: new Date(),
  });
  notifications.create(req.user._id, { category: 'support', type: 'ticket_created', title: `Ticket ${code} received`, body: 'We have your request and will reply as soon as we can.', link: `/support?ticket=${t._id}`, dedupeKey: `ticket-created:${t._id}` }).catch(() => {});
  ok(res, { ticket: detailJson(t) }, 'Ticket created', 201);
});

// POST /api/tickets/:id/messages
exports.reply = asyncHandler(async (req, res) => {
  const t = await own(req);
  if (t.status === 'closed') throw new ApiError(409, 'This ticket is closed. Reopen it to reply.', { code: 'TICKET_CLOSED' });
  if (t.messages.length >= MAX_MESSAGES) throw new ApiError(400, 'This conversation is very long. Please open a new ticket.', { code: 'LIMIT' });
  t.messages.push({ from: 'user', authorId: req.user._id, authorName: req.user.name, body: str(req.body.body) });
  t.lastMessageAt = new Date();
  t.lastReplyBy = 'user';
  t.userSeenAt = t.lastMessageAt;
  if (t.status === 'resolved' || t.status === 'waiting') { t.status = t.status === 'resolved' ? 'open' : 'in_progress'; t.resolvedAt = undefined; } // jawab dene par wapas active
  await t.save();
  ok(res, { ticket: detailJson(t) }, 'Reply sent');
});

// PATCH /api/tickets/:id/status  { status: 'closed' | 'open' }
exports.setStatus = asyncHandler(async (req, res) => {
  const t = await own(req);
  const next = req.body.status;
  if (next === 'closed') {
    if (t.status === 'closed') throw new ApiError(400, 'Ticket is already closed.', { code: 'NO_CHANGE' });
    t.status = 'closed'; t.closedAt = new Date();
  } else if (next === 'open') {
    if (!['resolved', 'closed'].includes(t.status)) throw new ApiError(400, 'Ticket is already open.', { code: 'NO_CHANGE' });
    const since = t.closedAt || t.resolvedAt;
    if (since && Date.now() - since.getTime() > 14 * 86400000) throw new ApiError(400, 'This ticket was closed over 14 days ago. Please open a new ticket.', { code: 'TOO_OLD' });
    t.status = 'open'; t.closedAt = undefined; t.resolvedAt = undefined; t.lastReplyBy = 'user'; t.lastMessageAt = new Date();
  } else throw new ApiError(422, 'Invalid status.', { code: 'VALIDATION_ERROR' });
  await t.save();
  ok(res, { ticket: detailJson(t) }, next === 'closed' ? 'Ticket closed' : 'Ticket reopened');
});