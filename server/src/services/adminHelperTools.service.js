// Admin Helper ke tools. Har tool: { name, mod, lvl, description, input_schema, run(args, ctx) } -> { result, card?, action? }
//  - read tools card dikhate hain (user card, tables, metrics)
//  - reversible changes seedha hoti hain + Undo action milta hai
//  - na-wapas-hone-wali / bulk cheezein (announcement, bulk suspend, ticket reply...) pehle "Confirm" card dikhati hain
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const Counter = require('../models/Counter');
const NutritionEntry = require('../models/NutritionEntry');
const ProgressRecord = require('../models/ProgressRecord');
const Goal = require('../models/Goal');
const PersonalRecord = require('../models/PersonalRecord');
const SupportRequest = require('../models/SupportRequest');
const { hasPermission } = require('../config/permissions');
const { MUSCLE_GROUPS, LEVELS, FOOD_UNITS, AUDIT_ACTIONS } = require('../config/constants');
const { str, escapeRegex } = require('../utils/sanitize');
const { safeTz, dayKeys, dayRange } = require('../utils/dates');
const notifications = require('./notification.service');
const C = require('./adminHelperCore.service');

const { fail, oid, newId, clamp, snip, need, log, reasonOf, findUser, userLite, userCardData, applyStatus, setActive, findTicket, ticketCard, audienceIds, findRule, DAY } = C;
const { SupportTicket, Exercise, WorkoutPlan, WorkoutCategory, FoodItem, FoodCategory, ReminderRule, WorkoutSession, defs, runner, STATUS_KEYS, PRIORITIES, STATUSES, ACTIVE, AUDIENCES } = C.deps;

/* ---------- small helpers ---------- */
const S = (properties = {}, required = []) => ({ type: 'object', properties, required });
const T = (description, extra = {}) => ({ type: 'string', description, ...extra });
const N = (description) => ({ type: 'number', description });
const B = (description) => ({ type: 'boolean', description });
const USER_REF = { userId: T('User id (from an earlier result)'), query: T('Username (with or without @), email or name') };

const metrics = (title, tiles, extra = {}) => ({ type: 'metrics', data: { title, tiles, ...extra } });
const table = (title, columns, rows, note) => ({ type: 'table', data: { title, columns, rows, note } });
const confirm = (kind, title, lines, payload, danger = false) => ({ type: 'confirm', data: { kind, title, lines, danger }, payload, state: 'pending' });
const awaiting = (what) => ({ ok: true, awaitingConfirmation: true, note: `A confirmation card for "${what}" is shown to the admin. NOTHING has changed yet. Tell the admin to press Confirm.` });
const pct = (cur, prev) => (prev ? Math.round(((cur - prev) / prev) * 100) : null);

// naam ya id se ek document (catalogue items)
async function findNamed(Model, ref, what, extra = {}) {
  const s = str(ref);
  if (!s) fail(`Which ${what}?`);
  if (oid(s)) { const d = await Model.findOne({ _id: s, ...extra }); if (d) return d; }
  let d = await Model.find({ name: new RegExp(`^${escapeRegex(s)}$`, 'i'), ...extra }).limit(3);
  if (!d.length) d = await Model.find({ name: new RegExp(escapeRegex(s), 'i'), ...extra }).limit(6);
  if (!d.length) fail(`No ${what} found for "${s}".`);
  if (d.length > 1) fail(`Several ${what}s match "${s}": ${d.map((x) => x.name).join(', ')}. Ask which one.`);
  return d[0];
}
const edited = (ctx) => ({ name: ctx.admin.name, at: new Date() });
const numIn = (v, lo, hi, name) => { const n = Number(v); if (v === '' || v === null || v === undefined || !Number.isFinite(n) || n < lo || n > hi) fail(`${name} must be a number between ${lo} and ${hi}.`); return n; };

const PAGES = {
  dashboard: '/admin', users: '/admin/users', workouts: '/admin/workouts', exercises: '/admin/workouts/exercises', 'workout-categories': '/admin/workouts/categories',
  nutrition: '/admin/nutrition', 'food-categories': '/admin/nutrition/categories', progress: '/admin/progress', analytics: '/admin/analytics', 'ai-activity': '/admin/ai-activity',
  notifications: '/admin/notifications', reminders: '/admin/reminders', support: '/admin/support', 'activity-logs': '/admin/activity-logs',
};

const TOOLS = [];
const tool = (name, mod, lvl, description, input_schema, run) => TOOLS.push({ name, mod, lvl, description, input_schema, run });

/* =====================================================================
   USERS
   ===================================================================== */
tool('find_users', 'users', 'view',
  'Search/list normal user accounts. Use for "show users", "who joined this week", "inactive users", "suspended users". Shows a list card.',
  S({ search: T('Name, username or email text'), status: T('Filter', { enum: ['active', 'pending', 'suspended', 'deactivated'] }), registered: T('Joined within', { enum: ['today', '7d', '30d', '90d'] }), inactiveDays: N('Only users with no sign-in for this many days'), limit: N('Max 25, default 10') }),
  async (a) => {
    const f = { role: 'user' };
    if (['active', 'pending', 'suspended', 'deactivated'].includes(a.status)) f.status = a.status;
    const and = [];
    const s = str(a.search);
    if (s) { const rx = new RegExp(escapeRegex(s), 'i'); and.push({ $or: [{ name: rx }, { email: rx }, { username: rx }] }); }
    const SINCE = { today: 1, '7d': 7, '30d': 30, '90d': 90 };
    if (SINCE[a.registered]) f.createdAt = { $gte: new Date(Date.now() - SINCE[a.registered] * DAY) };
    const idays = Number(a.inactiveDays);
    if (idays > 0) { const c = new Date(Date.now() - idays * DAY); f.createdAt = { ...(f.createdAt || {}), $lt: c }; and.push({ $or: [{ lastLoginAt: null }, { lastLoginAt: { $lt: c } }] }); }
    if (and.length) f.$and = and;
    const limit = clamp(a.limit, 1, 25, 10);
    const [items, total] = await Promise.all([User.find(f).sort({ createdAt: -1 }).limit(limit), User.countDocuments(f)]);
    const list = items.map(userLite);
    return { result: { total, shown: list.length, users: list.map((u) => ({ id: u.id, name: u.name, username: u.username, email: u.email, status: u.status, lastLoginAt: u.lastLoginAt })) }, card: { type: 'user_list', data: { title: 'Users', total, items: list } } };
  });

tool('get_user_card', 'users', 'view',
  'Open one user\'s profile as a card (account info, status, last login, workout/ticket counts, recent status history). Use for "show me this user\'s data". Individual private fitness records are never exposed.',
  S(USER_REF),
  async (a, ctx) => {
    const u = await findUser(ctx, a);
    const d = await userCardData(ctx, u);
    return { result: { id: d.id, name: d.name, username: d.username, email: d.email, status: d.status, joinedAt: d.createdAt, lastLoginAt: d.lastLoginAt, stats: d.stats, recentHistory: d.history }, card: { type: 'user_profile', data: d } };
  });

tool('set_user_status', 'accountStatus', 'edit',
  'Suspend, activate (reactivate) or deactivate ONE user account. Runs immediately and can be undone. Use when the admin clearly asks to suspend/activate/deactivate a specific user.',
  S({ ...USER_REF, status: T('New status', { enum: ['active', 'suspended', 'deactivated'] }), reason: T('Reason (min 5 chars). If the admin gave none, leave empty.') }, ['status']),
  async (a, ctx) => {
    if (!C.STATUS_VALUES.includes(a.status)) fail('status must be active, suspended or deactivated.');
    const u = await findUser(ctx, a);
    if (u.status === a.status) fail(`@${u.username} is already ${a.status}.`);
    const reason = reasonOf(ctx, a.reason);
    const prev = await applyStatus(ctx, u, a.status, reason);
    return {
      result: { ok: true, user: `@${u.username}`, from: prev, to: a.status, reason },
      card: { type: 'user_profile', data: await userCardData(ctx, u) },
      action: { id: newId(), kind: 'user_status', label: `${C.VERB[a.status]} @${u.username}`, refs: [String(u._id)], prev: { status: prev, after: a.status } },
    };
  });

tool('bulk_set_status', 'accountStatus', 'edit',
  'Change status for SEVERAL users at once (max 25), e.g. "suspend all users inactive for 90 days". Always shows a confirmation card first. Find users with find_users first and pass their ids.',
  S({ userIds: { type: 'array', items: { type: 'string' }, description: 'User ids' }, status: T('New status', { enum: ['active', 'suspended', 'deactivated'] }), reason: T('Reason') }, ['userIds', 'status']),
  async (a, ctx) => {
    if (!C.STATUS_VALUES.includes(a.status)) fail('Invalid status.');
    const ids = [...new Set((a.userIds || []).filter(oid))].slice(0, 25);
    if (!ids.length) fail('No valid user ids.');
    const users = await User.find({ _id: { $in: ids }, role: 'user' });
    const todo = users.filter((u) => u.status !== a.status);
    if (!todo.length) fail(`All these users are already ${a.status}.`);
    const reason = reasonOf(ctx, a.reason);
    const lines = [`${C.VERB[a.status]} ${todo.length} account${todo.length === 1 ? '' : 's'}:`, ...todo.slice(0, 8).map((u) => `@${u.username} (${u.name})`), ...(todo.length > 8 ? [`...and ${todo.length - 8} more`] : []), `Reason: ${reason}`];
    return { result: awaiting('bulk status change'), card: confirm('bulk_status', `${C.VERB[a.status]} ${todo.length} users?`, lines, { ids: todo.map((u) => String(u._id)), status: a.status, reason }, a.status !== 'active') };
  });

tool('edit_user', 'users', 'edit',
  'Edit a user\'s name, username or email. Runs immediately and can be undone.',
  S({ ...USER_REF, newName: T('New full name'), newUsername: T('New username'), newEmail: T('New email'), reason: T('Reason') }),
  async (a, ctx) => {
    const u = await findUser(ctx, a);
    const prev = {};
    const name = str(a.newName); const username = str(a.newUsername).toLowerCase().replace(/^@/, ''); const mail = str(a.newEmail).toLowerCase();
    if (name) { if (name.length < 2 || name.length > 60) fail('Name must be 2 to 60 characters.'); if (name !== u.name) { prev.name = u.name; u.name = name; } }
    if (username && username !== u.username) {
      const issue = C.deps.usernameIssue(username);
      if (issue) fail(issue);
      if (await User.exists({ username, _id: { $ne: u._id } })) fail('Username is already taken.');
      prev.username = u.username; u.username = username;
    }
    if (mail && mail !== u.email) {
      if (!C.deps.isEmail(mail)) fail('Enter a valid email address.');
      if (await User.exists({ email: mail, _id: { $ne: u._id } })) fail('Email is already in use.');
      prev.email = u.email; u.email = mail;
    }
    if (!Object.keys(prev).length) fail('Nothing was changed.');
    u.lastEditedBy = { id: ctx.admin._id, name: ctx.admin.name, at: new Date() };
    await u.save();
    const reason = reasonOf(ctx, a.reason);
    await log(ctx, { action: 'user_edited', targetType: 'user', targetId: u._id, targetLabel: `@${u.username}`, reason, meta: { fields: Object.keys(prev) } });
    return {
      result: { ok: true, user: `@${u.username}`, changed: Object.keys(prev) },
      card: { type: 'user_profile', data: await userCardData(ctx, u) },
      action: { id: newId(), kind: 'user_edit', label: `Edited @${u.username}`, refs: [String(u._id)], prev },
    };
  });

tool('remove_user_photo', 'users', 'edit',
  'Remove a user\'s profile photo (for inappropriate photos). Cannot be undone, so it shows a confirmation card first.',
  S({ ...USER_REF, reason: T('Reason') }),
  async (a, ctx) => {
    const u = await findUser(ctx, a);
    if (!u.avatarUrl) fail('This user has no profile photo.');
    return { result: awaiting('remove photo'), card: confirm('remove_photo', 'Remove profile photo?', [`@${u.username} (${u.name})`, 'The photo file is deleted and cannot be restored.'], { userId: String(u._id), reason: reasonOf(ctx, a.reason) }, true) };
  });

/* =====================================================================
   DASHBOARD / ANALYTICS / PROGRESS / AI / LOGS
   ===================================================================== */
tool('dashboard_summary', 'dashboard', 'view',
  'Platform overview: total users by status, new registrations, admin actions today, open support tickets.',
  S(),
  async () => {
    const now = Date.now();
    const base = { role: 'user' };
    const [agg, new7, prev7, actions24, open, awaitingStaff] = await Promise.all([
      User.aggregate([{ $match: base }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      User.countDocuments({ ...base, createdAt: { $gte: new Date(now - 7 * DAY) } }),
      User.countDocuments({ ...base, createdAt: { $gte: new Date(now - 14 * DAY), $lt: new Date(now - 7 * DAY) } }),
      AuditLog.countDocuments({ createdAt: { $gte: new Date(now - DAY) } }),
      SupportTicket.countDocuments({ status: { $in: [...ACTIVE] } }),
      SupportTicket.countDocuments({ status: { $in: [...ACTIVE] }, lastReplyBy: 'user' }),
    ]);
    const by = { active: 0, pending: 0, suspended: 0, deactivated: 0 };
    agg.forEach((x) => { by[x._id] = x.n; });
    const total = Object.values(by).reduce((x, y) => x + y, 0);
    const ch = pct(new7, prev7);
    return {
      result: { totalUsers: total, ...by, newLast7Days: new7, newPrevious7Days: prev7, adminActionsLast24h: actions24, openTickets: open, ticketsAwaitingStaff: awaitingStaff },
      card: metrics('Platform overview', [
        { label: 'Total users', value: total }, { label: 'Active', value: by.active, tone: 'good' }, { label: 'Suspended', value: by.suspended, tone: 'bad' }, { label: 'Pending', value: by.pending },
        { label: 'New (7d)', value: new7, delta: ch }, { label: 'Open tickets', value: open }, { label: 'Need reply', value: awaitingStaff, tone: awaitingStaff ? 'bad' : undefined }, { label: 'Admin actions (24h)', value: actions24 },
      ]),
    };
  });

tool('analytics_report', 'dashboard', 'view',
  'Analytics for the last N days (7-90): new registrations, average daily active users, workout sessions, support requests, each vs the previous equal period, plus a daily series.',
  S({ days: N('7 to 90, default 30') }),
  async (a, ctx) => {
    const tz = safeTz(ctx.tz);
    const n = clamp(a.days, 7, 90, 30);
    const keys = dayKeys(n, tz);
    const start = dayRange(keys[0], tz)[0];
    const end = dayRange(keys[n - 1], tz)[1];
    const prevStart = new Date(start.getTime() - n * DAY);
    const rng = (f, from, to) => ({ [f]: { $gte: from, $lt: to } });
    const day = (f) => ({ $dateToString: { format: '%Y-%m-%d', date: f, timezone: tz } });
    const uniq = async (from, to) => {
      const [w, m, p] = await Promise.all([WorkoutSession.distinct('userId', rng('date', from, to)), NutritionEntry.distinct('userId', rng('eatenAt', from, to)), ProgressRecord.distinct('userId', rng('date', from, to))]);
      return new Set([...w, ...m, ...p].map(String)).size;
    };
    const [reg, regP, wk, wkP, sup, supP, tix, tixP, act, actP, regD, wkD] = await Promise.all([
      User.countDocuments({ role: 'user', ...rng('createdAt', start, end) }), User.countDocuments({ role: 'user', ...rng('createdAt', prevStart, start) }),
      WorkoutSession.countDocuments({ status: 'completed', ...rng('date', start, end) }), WorkoutSession.countDocuments({ status: 'completed', ...rng('date', prevStart, start) }),
      SupportRequest.countDocuments(rng('createdAt', start, end)), SupportRequest.countDocuments(rng('createdAt', prevStart, start)),
      SupportTicket.countDocuments(rng('createdAt', start, end)), SupportTicket.countDocuments(rng('createdAt', prevStart, start)),
      uniq(start, end), uniq(prevStart, start),
      User.aggregate([{ $match: { role: 'user', ...rng('createdAt', start, end) } }, { $group: { _id: day('$createdAt'), n: { $sum: 1 } } }]),
      WorkoutSession.aggregate([{ $match: { status: 'completed', ...rng('date', start, end) } }, { $group: { _id: day('$date'), n: { $sum: 1 } } }]),
    ]);
    const rm = Object.fromEntries(regD.map((x) => [x._id, x.n])); const wm = Object.fromEntries(wkD.map((x) => [x._id, x.n]));
    const support = sup + tix; const supportP = supP + tixP;
    return {
      result: { days: n, from: keys[0], to: keys[n - 1], registrations: { value: reg, previous: regP }, workoutSessions: { value: wk, previous: wkP }, support: { value: support, previous: supportP }, usersActiveInPeriod: { value: act, previous: actP } },
      card: metrics(`Analytics · last ${n} days`, [
        { label: 'New registrations', value: reg, delta: pct(reg, regP) }, { label: 'Users active', value: act, delta: pct(act, actP) },
        { label: 'Workout sessions', value: wk, delta: pct(wk, wkP) }, { label: 'Support requests', value: support, delta: pct(support, supportP) },
      ], { series: [{ label: 'Registrations', points: keys.map((k) => rm[k] || 0) }, { label: 'Workouts', points: keys.map((k) => wm[k] || 0) }], seriesLabels: [keys[0], keys[n - 1]] }),
    };
  });

tool('progress_summary', 'dashboard', 'view',
  'Aggregate progress stats: goals achieved %, personal records, users logging weight in the last 30 days. Aggregates only, never individual records.',
  S(),
  async () => {
    const d30 = new Date(Date.now() - 30 * DAY);
    const [goals, prs, wUsers] = await Promise.all([
      Goal.aggregate([{ $group: { _id: null, total: { $sum: 1 }, achieved: { $sum: { $cond: [{ $eq: ['$status', 'achieved'] }, 1, 0] } } } }]),
      PersonalRecord.countDocuments(), ProgressRecord.distinct('userId', { metric: 'weight', date: { $gte: d30 } }),
    ]);
    const g = goals[0] || { total: 0, achieved: 0 };
    const p = g.total ? Math.round((g.achieved / g.total) * 100) : 0;
    return { result: { totalGoals: g.total, achievedGoals: g.achieved, achievedPercent: p, personalRecords: prs, usersLoggingWeight30d: wUsers.length }, card: metrics('Progress (aggregate)', [{ label: 'Goals', value: g.total }, { label: 'Achieved', value: `${p}%`, tone: 'good' }, { label: 'Personal records', value: prs }, { label: 'Users logging weight (30d)', value: wUsers.length }]) };
  });

tool('ai_activity_summary', 'dashboard', 'view',
  'AI Scan activity: workouts and meals logged via AI scan (total and last 7 days).',
  S(),
  async () => {
    const d7 = new Date(Date.now() - 7 * DAY);
    const W = { notes: /^AI Scan · /, status: 'completed' }; const M = { servingLabel: 'AI Scan' };
    const [w, w7, m, m7] = await Promise.all([WorkoutSession.countDocuments(W), WorkoutSession.countDocuments({ ...W, date: { $gte: d7 } }), NutritionEntry.countDocuments(M), NutritionEntry.countDocuments({ ...M, eatenAt: { $gte: d7 } })]);
    return { result: { aiWorkouts: w, aiWorkouts7d: w7, aiMeals: m, aiMeals7d: m7 }, card: metrics('AI Scan activity', [{ label: 'AI workouts', value: w }, { label: 'AI workouts (7d)', value: w7 }, { label: 'AI meals', value: m }, { label: 'AI meals (7d)', value: m7 }]) };
  });

tool('activity_logs', 'activityLogs', 'view',
  'Read the admin Activity Log (audit trail): who did what and when. Filter by text, action key or date (YYYY-MM-DD).',
  S({ search: T('Admin name, action or target text'), action: T('Action key e.g. account_suspended', { enum: Object.keys(AUDIT_ACTIONS) }), date: T('YYYY-MM-DD'), limit: N('Max 20, default 10') }),
  async (a, ctx) => {
    const f = {};
    if (AUDIT_ACTIONS[a.action]) f.action = a.action;
    if (/^\d{4}-\d{2}-\d{2}$/.test(a.date || '')) { const [s, e] = dayRange(a.date, safeTz(ctx.tz)); f.createdAt = { $gte: s, $lt: e }; }
    const s = str(a.search);
    if (s) { const rx = new RegExp(escapeRegex(s), 'i'); f.$or = [{ adminName: rx }, { actionLabel: rx }, { targetLabel: rx }]; }
    const rows = await AuditLog.find(f).sort({ createdAt: -1 }).limit(clamp(a.limit, 1, 20, 10));
    const out = rows.map((r) => ({ when: r.createdAt, admin: r.adminName, action: r.actionLabel, target: r.targetLabel || '', result: r.result, via: r.meta?.via === 'admin_helper' ? 'helper' : '' }));
    return { result: { count: out.length, entries: out }, card: table('Activity log', [{ key: 'when', label: 'When', type: 'date' }, { key: 'admin', label: 'Admin' }, { key: 'action', label: 'Action' }, { key: 'target', label: 'Target' }, { key: 'result', label: 'Result', type: 'status' }], out) };
  });

/* =====================================================================
   SUPPORT
   ===================================================================== */
tool('support_summary', 'support', 'view', 'Support queue counts: open, in progress, waiting, resolved last 7 days, awaiting staff reply, new website messages.', S(),
  async () => {
    const since7 = new Date(Date.now() - 7 * DAY);
    const [open, prog, wait, res7, aw, fresh] = await Promise.all([
      SupportTicket.countDocuments({ status: 'open' }), SupportTicket.countDocuments({ status: 'in_progress' }), SupportTicket.countDocuments({ status: 'waiting' }),
      SupportTicket.countDocuments({ resolvedAt: { $gte: since7 } }), SupportTicket.countDocuments({ status: { $in: [...ACTIVE] }, lastReplyBy: 'user' }), SupportRequest.countDocuments({ status: 'new' }),
    ]);
    return { result: { open, inProgress: prog, waiting: wait, resolved7d: res7, awaitingStaff: aw, newWebsiteMessages: fresh }, card: metrics('Support queue', [{ label: 'Open', value: open }, { label: 'In progress', value: prog }, { label: 'Waiting', value: wait }, { label: 'Need reply', value: aw, tone: aw ? 'bad' : undefined }, { label: 'Resolved (7d)', value: res7, tone: 'good' }, { label: 'New web messages', value: fresh }]) };
  });

tool('list_tickets', 'support', 'view', 'List support tickets. Default = active ones. needsStaff=true shows tickets waiting for our reply.',
  S({ status: T('active (default), all, or a status', { enum: ['active', 'all', ...STATUS_KEYS] }), priority: T('Priority', { enum: PRIORITIES }), needsStaff: B('Only tickets where the user replied last'), search: T('Ticket code, subject or user'), limit: N('Max 15') }),
  async (a) => {
    const f = {};
    if (STATUS_KEYS.includes(a.status)) f.status = a.status; else if (a.status !== 'all') f.status = { $in: [...ACTIVE] };
    if (PRIORITIES.includes(a.priority)) f.priority = a.priority;
    if (a.needsStaff) { f.status = { $in: [...ACTIVE] }; f.lastReplyBy = 'user'; }
    const s = str(a.search);
    if (s) { const rx = new RegExp(escapeRegex(s), 'i'); const ids = await User.find({ $or: [{ name: rx }, { username: rx }, { email: rx }] }).limit(50).distinct('_id'); f.$or = [{ code: rx }, { subject: rx }, { userId: { $in: ids } }]; }
    const items = await SupportTicket.find(f).sort({ lastMessageAt: -1 }).limit(clamp(a.limit, 1, 15, 10));
    const us = await User.find({ _id: { $in: items.map((t) => t.userId) } }).select('name username');
    const um = Object.fromEntries(us.map((u) => [String(u._id), u]));
    const rows = items.map((t) => ({ code: t.code, subject: snip(t.subject, 60), user: um[String(t.userId)] ? `@${um[String(t.userId)].username}` : 'Deleted user', status: t.status, priority: t.priority, assignedTo: t.assignedTo?.name || '', last: t.lastMessageAt, needsReply: ACTIVE.includes(t.status) && t.lastReplyBy === 'user' ? 'yes' : '' }));
    return { result: { count: rows.length, tickets: rows }, card: table('Support tickets', [{ key: 'code', label: 'Code' }, { key: 'subject', label: 'Subject' }, { key: 'user', label: 'User' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'priority', label: 'Priority', type: 'status' }, { key: 'last', label: 'Last', type: 'date' }], rows) };
  });

tool('get_ticket', 'support', 'view', 'Open one support ticket (conversation + internal notes) as a card. Identify by code like SUP-0004.',
  S({ code: T('Ticket code, e.g. SUP-0004'), ticketId: T('Ticket id') }),
  async (a) => {
    const t = await findTicket(a);
    const d = await ticketCard(t);
    return { result: { code: d.code, subject: d.subject, status: d.status, priority: d.priority, user: d.user?.username, needsStaff: d.needsStaff, lastMessages: d.messages.slice(-4).map((m) => ({ from: m.from, internal: m.internal, body: snip(m.body, 300) })) }, card: { type: 'ticket', data: d } };
  });

tool('reply_ticket', 'support', 'edit',
  'Reply to a support ticket. A PUBLIC reply (sent to the user by notification + email) always shows a confirmation card with the drafted text first. An internal note (internal=true) is saved immediately.',
  S({ code: T('Ticket code'), ticketId: T('Ticket id'), body: T('Reply text (max 2000)'), internal: B('true = private staff note'), setStatus: T('Optional new status after replying', { enum: ['waiting', 'resolved', 'in_progress'] }) }, ['body']),
  async (a, ctx) => {
    const t = await findTicket(a);
    const body = str(a.body);
    if (body.length < 2 || body.length > 2000) fail('Reply must be 2 to 2000 characters.');
    if (a.internal) {
      t.messages.push({ from: 'staff', authorId: ctx.admin._id, authorName: ctx.admin.name, body, internal: true });
      await t.save();
      await log(ctx, { action: 'ticket_note', targetType: 'ticket', targetId: t._id, targetLabel: `${t.code} ${t.subject}` });
      return { result: { ok: true, note: 'Internal note added.' }, card: { type: 'ticket', data: await ticketCard(t) } };
    }
    if (t.status === 'closed') fail('This ticket is closed. Reopen it first.');
    const who = await User.findById(t.userId).select('username');
    return { result: awaiting('ticket reply'), card: confirm('ticket_reply', `Send reply on ${t.code}?`, [`To: ${who ? '@' + who.username : 'user'}`, body, ...(a.setStatus ? [`Then set status: ${a.setStatus}`] : [])], { ticketId: String(t._id), body, status: a.setStatus }) };
  });

tool('update_ticket', 'support', 'edit',
  'Change a ticket\'s status, priority or assignment (assign to me / unassign). Runs immediately and can be undone.',
  S({ code: T('Ticket code'), ticketId: T('Ticket id'), status: T('New status', { enum: STATUS_KEYS }), priority: T('New priority', { enum: PRIORITIES }), assign: T('Assignment', { enum: ['me', 'none'] }) }),
  async (a, ctx) => {
    const t = await findTicket(a);
    const prev = { status: t.status, priority: t.priority, assignedTo: t.assignedTo?.id ? { id: String(t.assignedTo.id), name: t.assignedTo.name } : null, resolvedAt: t.resolvedAt || null, closedAt: t.closedAt || null };
    const changes = [];
    if (a.status && a.status !== t.status) {
      if (!STATUS_KEYS.includes(a.status)) fail('Invalid status.');
      t.status = a.status; t.resolvedAt = a.status === 'resolved' ? new Date() : undefined; t.closedAt = a.status === 'closed' ? new Date() : undefined; changes.push(`status: ${a.status}`);
      if (['resolved', 'closed'].includes(a.status)) notifications.create(t.userId, { category: 'support', type: 'support_status', title: `Ticket ${t.code} ${a.status}`, body: a.status === 'resolved' ? 'We marked this as resolved. If it is not fixed, reply to reopen it.' : 'This ticket has been closed.', link: `/support?ticket=${t._id}`, meta: { ticketId: String(t._id) } }).catch(() => {});
    }
    if (a.priority && a.priority !== t.priority) { if (!PRIORITIES.includes(a.priority)) fail('Invalid priority.'); t.priority = a.priority; changes.push(`priority: ${a.priority}`); }
    if (a.assign === 'me') { t.assignedTo = { id: ctx.admin._id, name: ctx.admin.name }; changes.push('assigned to self'); }
    if (a.assign === 'none') { t.assignedTo = undefined; changes.push('unassigned'); }
    if (!changes.length) fail('Nothing was changed.');
    await t.save();
    await log(ctx, { action: 'ticket_updated', targetType: 'ticket', targetId: t._id, targetLabel: t.code, meta: { changes } });
    return { result: { ok: true, ticket: t.code, changes }, card: { type: 'ticket', data: await ticketCard(t) }, action: { id: newId(), kind: 'ticket', label: `${t.code}: ${changes.join(', ')}`, refs: [String(t._id)], prev } };
  });

tool('list_website_messages', 'support', 'view', 'Contact-form messages from the public website (not tickets).',
  S({ status: T('Filter', { enum: ['new', 'in_progress', 'resolved'] }), limit: N('Max 15') }),
  async (a) => {
    const f = ['new', 'in_progress', 'resolved'].includes(a.status) ? { status: a.status } : {};
    const items = await SupportRequest.find(f).sort({ createdAt: -1 }).limit(clamp(a.limit, 1, 15, 8));
    const rows = items.map((m) => ({ from: m.name || m.email, topic: m.topic || '', message: snip(m.message, 90), status: m.status, at: m.createdAt }));
    return { result: { count: rows.length, messages: rows }, card: table('Website messages', [{ key: 'from', label: 'From' }, { key: 'topic', label: 'Topic' }, { key: 'message', label: 'Message' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'at', label: 'Date', type: 'date' }], rows) };
  });

/* =====================================================================
   WORKOUTS (system catalogue)
   ===================================================================== */
const toggleAction = (model, doc, prevActive, label) => ({ id: newId(), kind: 'toggle', label, refs: [String(doc._id)], prev: { model, active: prevActive } });
const active3 = ['enabled', 'disabled'];

tool('workout_overview', 'workouts', 'view', 'Counts of system workout plans, exercises and categories (enabled / disabled).', S(),
  async () => {
    const sys = { ownerType: 'system' };
    const [p, pOff, e, eOff, c, cOff] = await Promise.all([WorkoutPlan.countDocuments(sys), WorkoutPlan.countDocuments({ ...sys, active: false }), Exercise.countDocuments(), Exercise.countDocuments({ active: false }), WorkoutCategory.countDocuments(), WorkoutCategory.countDocuments({ active: false })]);
    return { result: { plans: p, plansDisabled: pOff, exercises: e, exercisesDisabled: eOff, categories: c, categoriesDisabled: cOff }, card: metrics('Workout catalogue', [{ label: 'Plans', value: p }, { label: 'Plans disabled', value: pOff }, { label: 'Exercises', value: e }, { label: 'Exercises disabled', value: eOff }, { label: 'Categories', value: c }, { label: 'Categories disabled', value: cOff }]) };
  });

tool('list_exercises', 'workouts', 'view', 'Search the exercise catalogue.',
  S({ search: T('Name, equipment or muscle'), status: T('Filter', { enum: active3 }), limit: N('Max 20') }),
  async (a) => {
    const f = {};
    if (a.status === 'enabled') f.active = true; if (a.status === 'disabled') f.active = false;
    const s = str(a.search);
    if (s) { const rx = new RegExp(escapeRegex(s), 'i'); f.$or = [{ name: rx }, { equipment: rx }, { muscleGroup: rx }]; }
    const items = await Exercise.find(f).sort({ createdAt: -1 }).limit(clamp(a.limit, 1, 20, 10)).populate('category', 'name');
    const rows = items.map((e) => ({ code: e.code, name: e.name, category: e.category?.name || '', muscle: e.muscleGroup, level: e.difficulty, status: e.active ? 'enabled' : 'disabled' }));
    return { result: { count: rows.length, exercises: rows }, card: table('Exercises', [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }, { key: 'category', label: 'Category' }, { key: 'muscle', label: 'Muscle' }, { key: 'status', label: 'Status', type: 'status' }], rows) };
  });

tool('list_plans', 'workouts', 'view', 'List system workout plans (admin templates).',
  S({ search: T('Plan name'), status: T('Filter', { enum: active3 }), limit: N('Max 20') }),
  async (a) => {
    const f = { ownerType: 'system' };
    if (a.status === 'enabled') f.active = true; if (a.status === 'disabled') f.active = false;
    if (str(a.search)) f.name = new RegExp(escapeRegex(str(a.search)), 'i');
    const items = await WorkoutPlan.find(f).sort({ usersCount: -1, createdAt: -1 }).limit(clamp(a.limit, 1, 20, 10)).populate('category', 'name');
    const rows = items.map((p) => ({ name: p.name, category: p.category?.name || '', level: p.level, exercises: p.exercises.length, users: p.usersCount || 0, status: p.active ? 'enabled' : 'disabled' }));
    return { result: { count: rows.length, plans: rows }, card: table('Workout plans', [{ key: 'name', label: 'Plan' }, { key: 'category', label: 'Category' }, { key: 'level', label: 'Level' }, { key: 'exercises', label: 'Exercises' }, { key: 'users', label: 'Users' }, { key: 'status', label: 'Status', type: 'status' }], rows) };
  });

tool('list_workout_categories', 'workouts', 'view', 'List workout categories.', S(),
  async () => {
    const items = await WorkoutCategory.find().sort({ order: 1, createdAt: 1 });
    const rows = items.map((c) => ({ name: c.name, status: c.active ? 'enabled' : 'disabled' }));
    return { result: { categories: rows }, card: table('Workout categories', [{ key: 'name', label: 'Category' }, { key: 'status', label: 'Status', type: 'status' }], rows) };
  });

tool('set_exercise_status', 'workouts', 'edit', 'Enable or disable an exercise (by name or id). Reversible, with undo.',
  S({ exercise: T('Exercise name or id'), active: B('true = enable, false = disable') }, ['exercise', 'active']),
  async (a, ctx) => {
    const e = await findNamed(Exercise, a.exercise, 'exercise');
    if (e.active === !!a.active) fail(`${e.name} is already ${a.active ? 'enabled' : 'disabled'}.`);
    const prev = await setActive(ctx, 'Exercise', e, !!a.active);
    return { result: { ok: true, exercise: e.name, active: !!a.active }, action: toggleAction('Exercise', e, prev, `${a.active ? 'Enabled' : 'Disabled'} ${e.name}`) };
  });

tool('set_plan_status', 'workouts', 'edit', 'Enable or disable a system workout plan. Reversible, with undo.',
  S({ plan: T('Plan name or id'), active: B('true = enable, false = disable') }, ['plan', 'active']),
  async (a, ctx) => {
    const p = await findNamed(WorkoutPlan, a.plan, 'plan', { ownerType: 'system' });
    if (p.active === !!a.active) fail(`${p.name} is already ${a.active ? 'enabled' : 'disabled'}.`);
    const prev = await setActive(ctx, 'WorkoutPlan', p, !!a.active);
    return { result: { ok: true, plan: p.name, active: !!a.active }, action: toggleAction('WorkoutPlan', p, prev, `${a.active ? 'Enabled' : 'Disabled'} plan ${p.name}`) };
  });

tool('set_workout_category_status', 'workouts', 'edit', 'Enable or disable a workout category.',
  S({ category: T('Category name or id'), active: B('true = enable, false = disable') }, ['category', 'active']),
  async (a, ctx) => {
    const c = await findNamed(WorkoutCategory, a.category, 'category');
    if (c.active === !!a.active) fail(`${c.name} is already ${a.active ? 'enabled' : 'disabled'}.`);
    const prev = await setActive(ctx, 'WorkoutCategory', c, !!a.active);
    return { result: { ok: true, category: c.name, active: !!a.active }, action: toggleAction('WorkoutCategory', c, prev, `${a.active ? 'Enabled' : 'Disabled'} category ${c.name}`) };
  });

tool('create_exercise', 'workouts', 'edit',
  `Add a new exercise to the catalogue. muscleGroup must be one of: ${MUSCLE_GROUPS.join(', ')}. Undo disables it.`,
  S({ name: T('Exercise name'), category: T('Existing workout category name'), muscleGroup: T('Muscle group', { enum: MUSCLE_GROUPS }), equipment: T('Equipment, default Bodyweight'), difficulty: T('Level', { enum: LEVELS }), instructions: T('Short instructions') }, ['name', 'category', 'muscleGroup']),
  async (a, ctx) => {
    const name = str(a.name);
    if (name.length < 2 || name.length > 80) fail('Exercise name must be 2 to 80 characters.');
    if (!MUSCLE_GROUPS.includes(a.muscleGroup)) fail(`muscleGroup must be one of: ${MUSCLE_GROUPS.join(', ')}.`);
    const cat = await findNamed(WorkoutCategory, a.category, 'category');
    if (await Exercise.exists({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') })) fail('An exercise with this name already exists.');
    const difficulty = LEVELS.includes(a.difficulty) ? a.difficulty : 'Beginner';
    const code = `EX-${String(await Counter.next('exercise')).padStart(4, '0')}`;
    const e = await Exercise.create({ name, category: cat._id, muscleGroup: a.muscleGroup, equipment: str(a.equipment).slice(0, 40) || 'Bodyweight', difficulty, instructions: str(a.instructions).slice(0, 1000), code, lastEditedBy: edited(ctx) });
    await log(ctx, { action: 'exercise_created', targetType: 'exercise', targetId: e._id, targetLabel: e.name });
    return { result: { ok: true, exercise: e.name, code }, action: { ...toggleAction('Exercise', e, false, `Added exercise ${e.name}`), prev: { model: 'Exercise', active: false } } };
  });

tool('create_workout_plan', 'workouts', 'edit',
  'Create a system workout plan from existing exercises (by name). Undo disables it.',
  S({ name: T('Plan name'), category: T('Workout category name'), level: T('Level', { enum: LEVELS }), description: T('Short description'), exercises: { type: 'array', description: 'Exercises (max 30)', items: S({ name: T('Existing exercise name'), sets: N('1-20'), reps: N('1-100') }, ['name', 'sets', 'reps']) } }, ['name', 'category', 'level', 'exercises']),
  async (a, ctx) => {
    const name = str(a.name);
    if (name.length < 2 || name.length > 80) fail('Plan name must be 2 to 80 characters.');
    if (!LEVELS.includes(a.level)) fail(`level must be one of: ${LEVELS.join(', ')}.`);
    const list = Array.isArray(a.exercises) ? a.exercises.slice(0, 30) : [];
    if (!list.length) fail('Add at least one exercise.');
    const cat = await findNamed(WorkoutCategory, a.category, 'category');
    if (await WorkoutPlan.exists({ ownerType: 'system', name: new RegExp(`^${escapeRegex(name)}$`, 'i') })) fail('A plan with this name already exists.');
    const exercises = [];
    for (const x of list) { const e = await findNamed(Exercise, x.name, 'exercise'); exercises.push({ exercise: e._id, sets: numIn(x.sets, 1, 20, 'sets'), reps: numIn(x.reps, 1, 100, 'reps') }); }
    const p = await WorkoutPlan.create({ name, category: cat._id, level: a.level, description: str(a.description).slice(0, 500), exercises, ownerType: 'system', lastEditedBy: edited(ctx) });
    await log(ctx, { action: 'plan_created', targetType: 'plan', targetId: p._id, targetLabel: p.name });
    return { result: { ok: true, plan: p.name, exercises: exercises.length }, action: toggleAction('WorkoutPlan', p, false, `Created plan ${p.name}`) };
  });

/* =====================================================================
   NUTRITION (food catalogue)
   ===================================================================== */
tool('nutrition_overview', 'nutrition', 'view', 'Food catalogue counts: foods, disabled, categories, items missing fibre, items needing review.', S(),
  async () => {
    const [foods, off, cats, catsOff, fibre] = await Promise.all([FoodItem.countDocuments(), FoodItem.countDocuments({ active: false }), FoodCategory.countDocuments(), FoodCategory.countDocuments({ active: false }), FoodItem.countDocuments({ fibre: null })]);
    return { result: { foods, disabled: off, categories: cats, categoriesDisabled: catsOff, missingFibre: fibre }, card: metrics('Food catalogue', [{ label: 'Foods', value: foods }, { label: 'Disabled', value: off }, { label: 'Categories', value: cats }, { label: 'Missing fibre', value: fibre }]) };
  });

tool('list_foods', 'nutrition', 'view', 'Search the food catalogue.',
  S({ search: T('Food name or code'), status: T('Filter', { enum: active3 }), limit: N('Max 20') }),
  async (a) => {
    const f = {};
    if (a.status === 'enabled') f.active = true; if (a.status === 'disabled') f.active = false;
    const s = str(a.search);
    if (s) { const rx = new RegExp(escapeRegex(s), 'i'); f.$or = [{ name: rx }, { code: rx }]; }
    const items = await FoodItem.find(f).sort({ createdAt: -1, name: 1 }).limit(clamp(a.limit, 1, 20, 10)).populate('category', 'name');
    const rows = items.map((x) => ({ code: x.code, name: x.name, category: x.category?.name || '', serving: `${x.servingAmount} ${x.servingUnit}`, kcal: x.kcal, protein: x.protein, carbs: x.carbs, fat: x.fat, status: x.active ? 'enabled' : 'disabled' }));
    return { result: { count: rows.length, foods: rows }, card: table('Foods', [{ key: 'name', label: 'Food' }, { key: 'serving', label: 'Serving' }, { key: 'kcal', label: 'kcal' }, { key: 'protein', label: 'P' }, { key: 'carbs', label: 'C' }, { key: 'fat', label: 'F' }, { key: 'status', label: 'Status', type: 'status' }], rows) };
  });

tool('list_food_categories', 'nutrition', 'view', 'List food categories.', S(),
  async () => {
    const items = await FoodCategory.find().sort({ order: 1, createdAt: 1 });
    const rows = items.map((c) => ({ name: c.name, status: c.active ? 'enabled' : 'disabled' }));
    return { result: { categories: rows }, card: table('Food categories', [{ key: 'name', label: 'Category' }, { key: 'status', label: 'Status', type: 'status' }], rows) };
  });

tool('set_food_status', 'nutrition', 'edit', 'Enable or disable a food item. Reversible, with undo.',
  S({ food: T('Food name or id'), active: B('true = enable, false = disable') }, ['food', 'active']),
  async (a, ctx) => {
    const f = await findNamed(FoodItem, a.food, 'food item');
    if (f.active === !!a.active) fail(`${f.name} is already ${a.active ? 'enabled' : 'disabled'}.`);
    const prev = await setActive(ctx, 'FoodItem', f, !!a.active);
    return { result: { ok: true, food: f.name, active: !!a.active }, action: toggleAction('FoodItem', f, prev, `${a.active ? 'Enabled' : 'Disabled'} ${f.name}`) };
  });

tool('set_food_category_status', 'nutrition', 'edit', 'Enable or disable a food category.',
  S({ category: T('Category name or id'), active: B('true = enable, false = disable') }, ['category', 'active']),
  async (a, ctx) => {
    const c = await findNamed(FoodCategory, a.category, 'food category');
    if (c.active === !!a.active) fail(`${c.name} is already ${a.active ? 'enabled' : 'disabled'}.`);
    const prev = await setActive(ctx, 'FoodCategory', c, !!a.active);
    return { result: { ok: true, category: c.name, active: !!a.active }, action: toggleAction('FoodCategory', c, prev, `${a.active ? 'Enabled' : 'Disabled'} category ${c.name}`) };
  });

tool('create_food', 'nutrition', 'edit',
  `Add a food item to the catalogue (values per serving). servingUnit one of: ${FOOD_UNITS.join(', ')}. Undo disables it.`,
  S({ name: T('Food name'), category: T('Existing food category name'), servingAmount: N('e.g. 100'), servingUnit: T('Unit', { enum: FOOD_UNITS }), kcal: N('0-3000'), protein: N('grams'), carbs: N('grams'), fat: N('grams'), fibre: N('grams, optional'), notes: T('Optional notes') }, ['name', 'category', 'servingAmount', 'servingUnit', 'kcal', 'protein', 'carbs', 'fat']),
  async (a, ctx) => {
    const name = str(a.name);
    if (name.length < 2 || name.length > 80) fail('Food name must be 2 to 80 characters.');
    if (!FOOD_UNITS.includes(a.servingUnit)) fail(`servingUnit must be one of: ${FOOD_UNITS.join(', ')}.`);
    const cat = await findNamed(FoodCategory, a.category, 'food category');
    const v = { servingAmount: numIn(a.servingAmount, 0.1, 5000, 'servingAmount'), kcal: numIn(a.kcal, 0, 3000, 'kcal'), protein: numIn(a.protein, 0, 1000, 'protein'), carbs: numIn(a.carbs, 0, 1000, 'carbs'), fat: numIn(a.fat, 0, 1000, 'fat'), fibre: a.fibre === undefined || a.fibre === null || a.fibre === '' ? null : numIn(a.fibre, 0, 500, 'fibre') };
    if (await FoodItem.exists({ name: new RegExp(`^${escapeRegex(name)}$`, 'i'), servingAmount: v.servingAmount, servingUnit: a.servingUnit })) fail('This food with the same serving already exists.');
    const code = `FD-${String(await Counter.next('food')).padStart(4, '0')}`;
    const f = await FoodItem.create({ name, category: cat._id, servingUnit: a.servingUnit, ...v, notes: str(a.notes).slice(0, 200), code, lastEditedBy: edited(ctx) });
    await log(ctx, { action: 'food_created', targetType: 'food', targetId: f._id, targetLabel: f.name });
    return { result: { ok: true, food: f.name, code }, action: toggleAction('FoodItem', f, false, `Added food ${f.name}`) };
  });

tool('update_food', 'nutrition', 'edit', 'Change nutrition values / serving of an existing food item. Only pass fields that change. Undo restores the old values.',
  S({ food: T('Food name or id'), servingAmount: N('number'), servingUnit: T('Unit', { enum: FOOD_UNITS }), kcal: N('0-3000'), protein: N('g'), carbs: N('g'), fat: N('g'), fibre: N('g'), notes: T('Notes') }, ['food']),
  async (a, ctx) => {
    const f = await findNamed(FoodItem, a.food, 'food item');
    const ranges = { servingAmount: [0.1, 5000], kcal: [0, 3000], protein: [0, 1000], carbs: [0, 1000], fat: [0, 1000], fibre: [0, 500] };
    const prev = {}; const next = {};
    for (const [k, [lo, hi]] of Object.entries(ranges)) if (a[k] !== undefined && a[k] !== null && a[k] !== '') { next[k] = numIn(a[k], lo, hi, k); }
    if (a.servingUnit) { if (!FOOD_UNITS.includes(a.servingUnit)) fail('Invalid servingUnit.'); next.servingUnit = a.servingUnit; }
    if (typeof a.notes === 'string') next.notes = str(a.notes).slice(0, 200);
    for (const k of Object.keys(next)) { if (next[k] !== f[k]) prev[k] = f[k] === undefined ? null : f[k]; else delete next[k]; }
    if (!Object.keys(next).length) fail('Nothing was changed.');
    Object.assign(f, next, { lastEditedBy: edited(ctx) });
    await f.save();
    await log(ctx, { action: 'food_updated', targetType: 'food', targetId: f._id, targetLabel: f.name, meta: { changes: Object.keys(next) } });
    return { result: { ok: true, food: f.name, changed: Object.keys(next) }, action: { id: newId(), kind: 'food_edit', label: `Updated ${f.name}`, refs: [String(f._id)], prev: { fields: prev } } };
  });

/* =====================================================================
   NOTIFICATIONS + REMINDERS
   ===================================================================== */
tool('preview_audience', 'notifications', 'view', 'How many users an announcement audience would reach.',
  S({ audience: T('Audience', { enum: AUDIENCES }) }, ['audience']),
  async (a) => {
    if (!AUDIENCES.includes(a.audience)) fail('Choose a valid audience.');
    const n = (await audienceIds(a.audience)).length;
    return { result: { audience: a.audience, label: C.AUD_LABELS[a.audience], users: n } };
  });

tool('list_announcements', 'notifications', 'view', 'Recently sent announcements.', S({ limit: N('Max 10') }),
  async (a) => {
    const items = await C.deps.Announcement.find().sort({ createdAt: -1 }).limit(clamp(a.limit, 1, 10, 5));
    const rows = items.map((x) => ({ title: x.title, audience: C.AUD_LABELS[x.audience] || x.audience, recipients: x.recipients, by: x.sentBy?.name || '', at: x.createdAt }));
    return { result: { announcements: rows }, card: table('Announcements', [{ key: 'title', label: 'Title' }, { key: 'audience', label: 'Audience' }, { key: 'recipients', label: 'Reached' }, { key: 'at', label: 'Sent', type: 'date' }], rows) };
  });

tool('send_announcement', 'notifications', 'edit',
  'Send an in-app announcement to an audience (all active users, inactive 7+ days, new last 7 days, no workout yet). ALWAYS shows a confirmation card first because it cannot be undone.',
  S({ title: T('Title, 2-80 chars'), body: T('Message, 2-300 chars'), audience: T('Audience', { enum: AUDIENCES }), priority: T('normal (default) or high', { enum: ['normal', 'high'] }) }, ['title', 'body', 'audience']),
  async (a) => {
    const title = str(a.title); const body = str(a.body);
    if (title.length < 2 || title.length > 80) fail('Title must be 2 to 80 characters.');
    if (body.length < 2 || body.length > 300) fail('Message must be 2 to 300 characters.');
    if (!AUDIENCES.includes(a.audience)) fail('Choose a valid audience.');
    const n = (await audienceIds(a.audience)).length;
    if (!n) fail('No users match this audience right now.');
    const priority = a.priority === 'high' ? 'high' : 'normal';
    return { result: awaiting('announcement'), card: confirm('announcement', `Send to ${n} user${n === 1 ? '' : 's'}?`, [`Audience: ${C.AUD_LABELS[a.audience]}`, `Title: ${title}`, body, `Priority: ${priority}`], { title, body, audience: a.audience, priority }, n > 50) };
  });

tool('list_reminder_rules', 'notifications', 'view', 'Automated reminder rules with on/off state and last run.', S(),
  async () => {
    await C.ensureRules();
    const rules = await ReminderRule.find();
    const rows = Object.keys(defs).map((k) => { const r = rules.find((x) => x.key === k); return { key: k, rule: defs[k].label, status: r?.enabled ? 'on' : 'off', time: r?.time, threshold: r?.threshold ?? '', lastRun: r?.lastRunAt || '', lastCount: r?.lastRunCount || 0 }; });
    return { result: { rules: rows }, card: table('Reminder rules', [{ key: 'rule', label: 'Rule' }, { key: 'status', label: 'State', type: 'status' }, { key: 'time', label: 'Time' }, { key: 'lastRun', label: 'Last run', type: 'date' }, { key: 'lastCount', label: 'Sent' }], rows) };
  });

tool('set_reminder_rule', 'notifications', 'edit', 'Turn a reminder rule on/off or change its time (HH:MM) / threshold. Undo restores it. Rule keys: ' + Object.keys(defs).join(', '),
  S({ key: T('Rule key', { enum: Object.keys(defs) }), enabled: B('on/off'), time: T('HH:MM'), threshold: N('1-60 (days)') }, ['key']),
  async (a, ctx) => {
    const r = await findRule(a.key);
    const prev = { key: r.key, enabled: r.enabled, time: r.time, threshold: r.threshold };
    if (typeof a.enabled === 'boolean') r.enabled = a.enabled;
    if (a.time !== undefined) { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time)) fail('time must be HH:MM (24 hour).'); r.time = a.time; }
    if (a.threshold !== undefined) { if (defs[r.key].threshold === undefined) fail('This rule has no threshold.'); r.threshold = numIn(a.threshold, 1, 60, 'threshold'); }
    if (r.enabled === prev.enabled && r.time === prev.time && r.threshold === prev.threshold) fail('Nothing was changed.');
    r.updatedBy = { id: ctx.admin._id, name: ctx.admin.name };
    r.lastRunDay = undefined;
    await r.save();
    await log(ctx, { action: 'rule_updated', targetType: 'reminder-rule', targetId: r._id, targetLabel: defs[r.key].label, meta: { enabled: r.enabled } });
    return { result: { ok: true, rule: defs[r.key].label, enabled: r.enabled, time: r.time }, action: { id: newId(), kind: 'rule', label: `${defs[r.key].label}: ${r.enabled ? 'ON' : 'OFF'}`, refs: [String(r._id)], prev } };
  });

tool('run_reminder_rule', 'notifications', 'edit', 'Run a reminder rule right now (each user gets it at most once per dedupe). Shows a confirmation card first.',
  S({ key: T('Rule key', { enum: Object.keys(defs) }) }, ['key']),
  async (a) => {
    const r = await findRule(a.key);
    const n = (await runner.audience(r)).length;
    return { result: awaiting('run reminder rule'), card: confirm('rule_run', `Run "${defs[r.key].label}" now?`, [`About ${n} user${n === 1 ? '' : 's'} are eligible.`, `Message: ${r.title}`], { key: r.key }) };
  });

/* =====================================================================
   NAVIGATION
   ===================================================================== */
tool('open_page', 'dashboard', 'view', 'Show a button that opens an admin page. pages: ' + Object.keys(PAGES).join(', ') + '. For a user pass userId to open the user edit page.',
  S({ page: T('Page', { enum: Object.keys(PAGES) }), userId: T('User id for the edit page') }),
  async (a) => {
    if (a.userId) { if (!oid(a.userId)) fail('Invalid user id.'); return { result: { ok: true }, card: { type: 'link', data: { label: 'Open user edit page', to: `/admin/users/${a.userId}/edit` } } }; }
    if (!PAGES[a.page]) fail('Unknown page.');
    return { result: { ok: true }, card: { type: 'link', data: { label: `Open ${a.page}`, to: PAGES[a.page] } } };
  });

/* =====================================================================
   exports
   ===================================================================== */
// AI ko sirf wahi tools dikhte hain jin ki permission is admin ke paas hai
const toolDefs = (admin) => TOOLS.filter((t) => hasPermission(admin, t.mod, t.lvl)).map((t) => ({ name: t.name, description: t.description, input_schema: t.input_schema }));

async function runTool(name, args, ctx) {
  const t = TOOLS.find((x) => x.name === name);
  if (!t) fail(`Unknown tool ${name}.`);
  await need(ctx, t.mod, t.lvl, `Attempted ${name} via Admin Helper`);
  return t.run(args || {}, ctx);
}

module.exports = { toolDefs, runTool, TOOLS };