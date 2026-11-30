// server/src/controllers/user/export.controller.js
// User ka apna data export (PDF / Word / Excel / CSV / JSON). Sirf req.user._id ka data, koi aur nahi.
const ExportHistory = require('../../models/ExportHistory');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { safeTz } = require('../../utils/dates');
const data = require('../../services/exportData.service');
const render = require('../../services/exportRender.service');

const MAX_BYTES = 40 * 1024 * 1024;
const KEEP_HISTORY = 50;

const validDay = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s; // 2026-02-31 jaisi tareekhein reject
};
const parseRange = (src) => {
  const from = src.from ? String(src.from) : '';
  const to = src.to ? String(src.to) : '';
  if ((from && !validDay(from)) || (to && !validDay(to))) throw new ApiError(400, 'Invalid date range.', { code: 'BAD_RANGE' });
  if (from && to && from > to) throw new ApiError(400, 'The start date must be before the end date.', { code: 'BAD_RANGE' });
  return { from, to };
};
const todayIn = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

// GET /api/export/preview?from=&to=&tz=   -> har section mein kitni rows
exports.preview = asyncHandler(async (req, res) => {
  const tz = safeTz(req.query.tz || 'UTC');
  const { from, to } = parseRange(req.query);
  ok(res, await data.counts(req.user._id, { from, to, tz }));
});

// GET /api/export/history
exports.history = asyncHandler(async (req, res) => {
  const list = await ExportHistory.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(10);
  ok(res, { items: list.map((h) => ({ id: String(h._id), format: h.format, sections: h.sections, rows: h.rows, bytes: h.bytes, rangeFrom: h.rangeFrom, rangeTo: h.rangeTo, createdAt: h.createdAt })) });
});

// POST /api/export   { format, sections[], from?, to?, tz }   -> file download
exports.create = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const format = String(b.format || '');
  if (!Object.keys(render.FORMATS).includes(format)) throw new ApiError(400, 'Choose a valid file format.', { code: 'BAD_FORMAT' });
  const sections = Array.isArray(b.sections) ? [...new Set(b.sections.map(String))] : [];
  if (!sections.length) throw new ApiError(400, 'Select at least one section to export.', { code: 'NO_SECTIONS' });
  if (sections.some((s) => !data.SECTION_KEYS.includes(s))) throw new ApiError(400, 'Unknown section selected.', { code: 'BAD_SECTION' });
  const tz = safeTz(b.tz || 'UTC');
  const { from, to } = parseRange(b);

  const pack = await data.collect(req.user._id, { sections, from, to, tz });
  const file = await render.render(format, pack);
  if (file.buffer.length > MAX_BYTES) throw new ApiError(413, 'This export is too large. Choose a shorter date range or fewer sections.', { code: 'TOO_LARGE' });

  // History likhna kaamyab na ho to bhi file de do
  try {
    await ExportHistory.create({ userId: req.user._id, format, sections, rangeFrom: from, rangeTo: to, rows: pack.totalRows, bytes: file.buffer.length });
    const old = await ExportHistory.find({ userId: req.user._id }).sort({ createdAt: -1 }).skip(KEEP_HISTORY).select('_id');
    if (old.length) await ExportHistory.deleteMany({ _id: { $in: old.map((o) => o._id) } });
  } catch (err) {
    console.error('Export history not saved:', err.message);
  }

  res.set({
    'Content-Type': file.mime,
    'Content-Disposition': `attachment; filename="fittrack-export-${todayIn(tz)}.${file.ext}"`,
    'Content-Length': String(file.buffer.length),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.status(200).send(file.buffer);
});