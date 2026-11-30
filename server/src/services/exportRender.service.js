// server/src/services/exportRender.service.js
// "Pack" (exportData.service ka output) ko file mein badalta hai: PDF, Word, Excel, CSV (ZIP), JSON.
// Packages: pdf-lib, docx, exceljs  ->  npm install pdf-lib docx exceljs
const zlib = require('zlib');

const FORMATS = {
  pdf: { ext: 'pdf', mime: 'application/pdf' },
  docx: { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  xlsx: { ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  csv: { ext: 'csv', mime: 'text/csv; charset=utf-8' },
  json: { ext: 'json', mime: 'application/json; charset=utf-8' },
};
exports.FORMATS = FORMATS;

// ---------------------------------------------------------------- helpers
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g; // XML/CSV mein ghalat control characters
const clean = (v) => String(v ?? '').replace(CONTROL, '').replace(/\r\n|\r|\n|\t/g, ' ');
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// Dikhane ke liye text (PDF / Word)
const display = (v, c) => {
  if (v === null || v === undefined || v === '') return '-';
  if (isNum(v)) return c && c.type === 'dec' ? String(Math.round(v * 10) / 10) : String(v);
  return clean(v);
};

const rangeLabel = (meta) => {
  if (!meta.range) return 'All time';
  const { from, to } = meta.range;
  return from && to ? `${from} to ${to}` : from ? `From ${from}` : `Up to ${to}`;
};
const stamp = (iso, tz) => {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: tz, dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23' }).format(new Date(iso));
  } catch {
    return iso;
  }
};

// Overview mein dikhne wali (label, value) list
const overview = (pack) => [
  { label: 'Exported for', value: pack.meta.user.name || pack.meta.user.username },
  { label: 'Email', value: pack.meta.user.email },
  { label: 'Date range', value: rangeLabel(pack.meta) },
  { label: 'Generated', value: stamp(pack.meta.generatedAt, pack.meta.tz) },
  { label: 'Sections', value: pack.sections.map((s) => s.title).join(', ') },
  { label: 'Total rows', value: pack.totalRows },
  ...pack.summary,
];

// ---------------------------------------------------------------- ZIP (bina kisi package ke)
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
const crc32 = (buf) => {
  if (typeof zlib.crc32 === 'function') return zlib.crc32(buf) >>> 0;
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const dosDateTime = (d = new Date()) => ({
  time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
  date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
});
const zip = (files) => {
  const { time, date } = dosDateTime();
  const parts = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8');
    const data = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data);
    const comp = zlib.deflateRawSync(data);
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt16LE(time, 10); lh.writeUInt16LE(date, 12); lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    parts.push(lh, name, comp);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt16LE(time, 12); ch.writeUInt16LE(date, 14); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE(offset, 42);
    central.push(ch, name);
    offset += lh.length + name.length + comp.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, centralBuf, end]);
};
exports._zip = zip;

// ---------------------------------------------------------------- CSV
// CSV injection se bachav: =,+,-,@ se shuru hone wale TEXT ke aage ' (numbers jaise hain)
const csvCell = (v) => {
  if (v === null || v === undefined) return '';
  if (isNum(v)) return String(v);
  let s = clean(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (columns, rows) =>
  [columns.map((c) => csvCell(c.label)).join(','), ...rows.map((r) => columns.map((c) => csvCell(r[c.key])).join(','))].join('\r\n') + '\r\n';
const BOM = Buffer.from([0xef, 0xbb, 0xbf]); // Excel mein Urdu/Unicode sahi khulta hai
const csvFile = (text) => Buffer.concat([BOM, Buffer.from(text, 'utf8')]);

exports.renderCsv = (pack) => {
  if (pack.sections.length === 1) {
    const s = pack.sections[0];
    return csvFile(toCsv(s.columns, s.rows));
  }
  const files = pack.sections.map((s, i) => ({ name: `${String(i + 1).padStart(2, '0')}-${s.key}.csv`, data: csvFile(toCsv(s.columns, s.rows)) }));
  const sumCols = [{ key: 'label', label: 'Metric' }, { key: 'value', label: 'Value' }];
  files.unshift({ name: '00-summary.csv', data: csvFile(toCsv(sumCols, overview(pack))) });
  return zip(files);
};
// CSV: ek section = .csv file, kai sections = .zip
exports.csvIsZip = (pack) => pack.sections.length > 1;

// ---------------------------------------------------------------- JSON
exports.renderJson = (pack) => {
  const out = { exportedAt: pack.meta.generatedAt, app: 'FitTrack', timezone: pack.meta.tz, range: pack.meta.range, user: pack.meta.user, summary: pack.summary, truncated: pack.meta.truncated };
  for (const s of pack.sections) out[s.key] = s.key === 'profile' || s.key === 'targets' ? Object.fromEntries(s.rows.map((r) => [r.field, r.value])) : s.rows;
  return Buffer.from(JSON.stringify(out, null, 2), 'utf8');
};

// ---------------------------------------------------------------- XLSX (exceljs)
exports.renderXlsx = async (pack) => {
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'FitTrack';
  wb.created = new Date();
  const HEAD_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B3C49' } };
  const used = new Set();
  const sheetName = (t) => {
    let n = t.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28); let k = 1;
    while (used.has(n.toLowerCase())) n = `${t.slice(0, 25)} ${++k}`;
    used.add(n.toLowerCase());
    return n;
  };

  const ov = wb.addWorksheet(sheetName('Overview'));
  ov.columns = [{ width: 34 }, { width: 60 }];
  ov.mergeCells('A1:B1');
  ov.getCell('A1').value = 'FitTrack Data Export';
  ov.getCell('A1').font = { bold: true, size: 18, color: { argb: 'FF0B3C49' } };
  ov.getRow(1).height = 30;
  overview(pack).forEach((o, i) => {
    const row = ov.getRow(3 + i);
    row.getCell(1).value = clean(o.label);
    row.getCell(1).font = { bold: true, color: { argb: 'FF4B6368' } };
    row.getCell(2).value = isNum(o.value) ? o.value : clean(o.value);
    row.getCell(2).alignment = { horizontal: 'left', wrapText: true, vertical: 'top' };
  });

  for (const s of pack.sections) {
    const ws = wb.addWorksheet(sheetName(s.title), { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = s.columns.map((c) => ({ header: c.label, key: c.key, width: Math.max(8, Math.round(c.weight * 5.5)) }));
    s.rows.forEach((r) => ws.addRow(s.columns.map((c) => (isNum(r[c.key]) ? r[c.key] : clean(r[c.key])))));
    const head = ws.getRow(1);
    head.height = 22;
    head.eachCell((cell) => {
      cell.fill = HEAD_FILL;
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
    });
    s.columns.forEach((c, i) => {
      const column = ws.getColumn(i + 1);
      if (c.type === 'dec') column.numFmt = '0.0';
      if (c.type === 'int' || c.type === 'dec') column.alignment = { horizontal: 'right' };
    });
    if (s.rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: s.columns.length } };
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
};

// ---------------------------------------------------------------- DOCX (docx)
exports.renderDocx = async (pack) => {
  const D = require('docx');
  const FONT = 'Arial';
  const TOTAL = 9906; // A4, 1000 DXA margins
  const border = { style: D.BorderStyle.SINGLE, size: 4, color: 'D5E2E4' };
  const borders = { top: border, bottom: border, left: border, right: border };
  const run = (text, o = {}) => new D.TextRun({ text: clean(text), font: FONT, size: o.size || 18, bold: o.bold, color: o.color });

  const cell = (text, w, o = {}) =>
    new D.TableCell({
      width: { size: w, type: D.WidthType.DXA },
      borders,
      margins: { top: 55, bottom: 55, left: 90, right: 90 },
      verticalAlign: D.VerticalAlign.CENTER,
      shading: o.fill ? { type: D.ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined,
      children: [new D.Paragraph({ alignment: o.align, children: [run(text, { size: o.size || 16, bold: o.bold, color: o.color })] })],
    });

  const widthsFor = (columns) => {
    const sum = columns.reduce((a, c) => a + c.weight, 0);
    const w = columns.map((c) => Math.floor((TOTAL * c.weight) / sum));
    w[w.length - 1] += TOTAL - w.reduce((a, b) => a + b, 0); // sum bilkul TOTAL ho
    return w;
  };

  const children = [];
  children.push(new D.Paragraph({ style: 'Title', children: [run('FitTrack Data Export', { size: 44, bold: true, color: '0B3C49' })] }));
  children.push(new D.Paragraph({ spacing: { after: 200 }, border: { bottom: { style: D.BorderStyle.SINGLE, size: 12, color: '14B8A6', space: 4 } }, children: [run(`${pack.meta.user.name || ''}  |  ${rangeLabel(pack.meta)}`, { size: 20, color: '4B6368' })] }));

  // Overview table
  children.push(new D.Paragraph({ heading: D.HeadingLevel.HEADING_1, children: [run('Overview', { size: 30, bold: true, color: '0B3C49' })] }));
  const ow = [3000, TOTAL - 3000];
  children.push(new D.Table({
    width: { size: TOTAL, type: D.WidthType.DXA }, columnWidths: ow,
    rows: overview(pack).map((o, i) => new D.TableRow({ children: [cell(o.label, ow[0], { bold: true, fill: 'EEF5F6', color: '33484D', size: 17 }), cell(display(o.value), ow[1], { size: 17, fill: i % 2 ? 'FFFFFF' : 'FFFFFF' })] })),
  }));

  for (const s of pack.sections) {
    children.push(new D.Paragraph({ heading: D.HeadingLevel.HEADING_1, children: [run(s.title, { size: 30, bold: true, color: '0B3C49' })] }));
    children.push(new D.Paragraph({ spacing: { after: 100 }, children: [run(`${s.description}  (${s.rows.length} rows)`, { size: 16, color: '6B7F83' })] }));
    if (!s.rows.length) { children.push(new D.Paragraph({ children: [run('No data for this period.', { size: 18, color: '6B7F83' })] })); continue; }
    const w = widthsFor(s.columns);
    const head = new D.TableRow({ tableHeader: true, cantSplit: true, children: s.columns.map((c, i) => cell(c.label, w[i], { bold: true, fill: '0B3C49', color: 'FFFFFF', size: 16, align: c.type === 'text' ? undefined : D.AlignmentType.RIGHT })) });
    const body = s.rows.map((r, ri) => new D.TableRow({ cantSplit: true, children: s.columns.map((c, i) => cell(display(r[c.key], c), w[i], { size: 15, fill: ri % 2 ? 'F4F9FA' : 'FFFFFF', align: c.type === 'text' ? undefined : D.AlignmentType.RIGHT })) }));
    children.push(new D.Table({ width: { size: TOTAL, type: D.WidthType.DXA }, columnWidths: w, rows: [head, ...body] }));
    if (s.truncated) children.push(new D.Paragraph({ children: [run(`Only the latest ${pack.meta.maxRows} rows are shown. Use a smaller date range for the rest.`, { size: 15, color: 'B45309' })] }));
  }

  const doc = new D.Document({
    creator: 'FitTrack', title: 'FitTrack Data Export',
    styles: {
      default: { document: { run: { font: FONT, size: 18 } } },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font: FONT, size: 44, bold: true }, paragraph: { spacing: { before: 0, after: 80 }, keepNext: true } },
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 30, bold: true }, paragraph: { spacing: { before: 360, after: 120 }, keepNext: true, outlineLevel: 0 } },
      ],
    },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1000, right: 1000, bottom: 1000, left: 1000 } } },
      footers: { default: new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ children: ['FitTrack personal data export  |  Page ', D.PageNumber.CURRENT, ' of ', D.PageNumber.TOTAL_PAGES], font: FONT, size: 15, color: '7A8C90' })] })] }) },
      children,
    }],
  });
  return Buffer.from(await D.Packer.toBuffer(doc));
};

// ---------------------------------------------------------------- PDF (pdf-lib)
// Standard fonts sirf Latin text dikha sakte hain; baqi characters '?' ban jate hain (CSV/Excel/Word/JSON mein Unicode theek rehta hai).
const pdfSafe = (v) =>
  clean(v)
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');

exports.renderPdf = async (pack) => {
  const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle('FitTrack Data Export'); doc.setAuthor('FitTrack'); doc.setCreator('FitTrack');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const PW = 595.28; const PH = 841.89; const M = 40; const W = PW - 2 * M; const FOOT = 34;
  const INK = rgb(0.043, 0.235, 0.286); const TEAL = rgb(0.078, 0.722, 0.651); const MUTED = rgb(0.42, 0.5, 0.52); const TEXT = rgb(0.13, 0.18, 0.2);
  let page; let y;
  const newPage = () => { page = doc.addPage([PW, PH]); y = PH - M; };
  const need = (h) => { if (y - h < M + FOOT) newPage(); };

  const wrap = (text, f, size, width, maxLines = 3) => {
    const words = pdfSafe(text).split(' ').filter(Boolean);
    const lines = []; let cur = '';
    const push = (l) => lines.push(l);
    for (let w of words) {
      while (f.widthOfTextAtSize(w, size) > width) { // lamba lafz chhote tukdon mein
        let n = w.length; while (n > 1 && f.widthOfTextAtSize(w.slice(0, n), size) > width) n--;
        if (cur) { push(cur); cur = ''; }
        push(w.slice(0, n)); w = w.slice(n);
      }
      const t = cur ? `${cur} ${w}` : w;
      if (f.widthOfTextAtSize(t, size) <= width) cur = t; else { push(cur); cur = w; }
    }
    if (cur) push(cur);
    if (lines.length > maxLines) { lines.length = maxLines; let l = lines[maxLines - 1]; while (l.length > 1 && f.widthOfTextAtSize(`${l}...`, size) > width) l = l.slice(0, -1); lines[maxLines - 1] = `${l}...`; }
    return lines.length ? lines : [''];
  };

  // ---- cover ----
  newPage();
  page.drawRectangle({ x: 0, y: PH - 118, width: PW, height: 118, color: INK });
  page.drawRectangle({ x: 0, y: PH - 122, width: PW, height: 4, color: TEAL });
  page.drawText('FitTrack', { x: M, y: PH - 52, size: 12, font: bold, color: TEAL });
  page.drawText('Personal Data Export', { x: M, y: PH - 82, size: 26, font: bold, color: rgb(1, 1, 1) });
  page.drawText(pdfSafe(`${pack.meta.user.name || ''}  |  ${rangeLabel(pack.meta)}`), { x: M, y: PH - 104, size: 10.5, font, color: rgb(0.72, 0.85, 0.87) });
  y = PH - 118 - 34;

  // ---- overview ----
  page.drawText('Overview', { x: M, y, size: 15, font: bold, color: INK });
  y -= 22;
  const stats = overview(pack);
  const colW = W / 2 - 6;
  for (let i = 0; i < stats.length; i += 2) {
    const pair = stats.slice(i, i + 2);
    const lines = pair.map((o) => wrap(display(o.value), bold, 10.5, colW - 20, 2));
    const h = 30 + Math.max(...lines.map((l) => l.length - 1)) * 12;
    need(h + 8);
    pair.forEach((o, k) => {
      const x = M + k * (colW + 12);
      page.drawRectangle({ x, y: y - h, width: colW, height: h, color: rgb(0.945, 0.969, 0.973), borderColor: rgb(0.84, 0.89, 0.9), borderWidth: 0.6 });
      page.drawRectangle({ x, y: y - h, width: 3, height: h, color: TEAL });
      page.drawText(pdfSafe(o.label), { x: x + 12, y: y - 13, size: 8, font, color: MUTED });
      lines[k].forEach((ln, li) => page.drawText(ln, { x: x + 12, y: y - 26 - li * 12, size: 10.5, font: bold, color: TEXT }));
    });
    y -= h + 8;
  }
  y -= 24;

  // ---- sections / tables ----
  for (const s of pack.sections) {
    need(70);
    page.drawText(pdfSafe(s.title), { x: M, y, size: 15, font: bold, color: INK });
    page.drawRectangle({ x: M, y: y - 6, width: 36, height: 2.5, color: TEAL });
    y -= 22;
    page.drawText(pdfSafe(`${s.description}  (${s.rows.length} rows)`), { x: M, y, size: 8.5, font, color: MUTED });
    y -= 16;
    if (!s.rows.length) { page.drawText('No data for this period.', { x: M, y, size: 9.5, font, color: MUTED }); y -= 26; continue; }

    const sum = s.columns.reduce((a, c) => a + c.weight, 0);
    const widths = s.columns.map((c) => (W * c.weight) / sum);
    const PAD = 4; const SZ = 8; const LH = 10;
    const drawHead = () => {
      need(22 + 24);
      page.drawRectangle({ x: M, y: y - 18, width: W, height: 18, color: INK });
      let x = M;
      s.columns.forEach((c, i) => {
        const t = wrap(c.label, bold, SZ, widths[i] - 2 * PAD, 1)[0];
        const tx = c.type === 'text' ? x + PAD : x + widths[i] - PAD - bold.widthOfTextAtSize(t, SZ);
        page.drawText(t, { x: tx, y: y - 12, size: SZ, font: bold, color: rgb(1, 1, 1) });
        x += widths[i];
      });
      y -= 18;
    };
    drawHead();
    s.rows.forEach((r, ri) => {
      const cells = s.columns.map((c, i) => wrap(display(r[c.key], c), font, SZ, widths[i] - 2 * PAD, 3));
      const h = Math.max(...cells.map((l) => l.length)) * LH + 7;
      if (y - h < M + FOOT) { newPage(); drawHead(); }
      if (ri % 2) page.drawRectangle({ x: M, y: y - h, width: W, height: h, color: rgb(0.957, 0.976, 0.98) });
      let x = M;
      cells.forEach((lines, i) => {
        const c = s.columns[i];
        lines.forEach((ln, li) => {
          const tx = c.type === 'text' ? x + PAD : x + widths[i] - PAD - font.widthOfTextAtSize(ln, SZ);
          page.drawText(ln, { x: tx, y: y - 10 - li * LH, size: SZ, font, color: TEXT });
        });
        x += widths[i];
      });
      page.drawLine({ start: { x: M, y: y - h }, end: { x: M + W, y: y - h }, thickness: 0.3, color: rgb(0.86, 0.9, 0.91) });
      y -= h;
    });
    if (s.truncated) { need(20); y -= 6; page.drawText(pdfSafe(`Only the latest ${pack.meta.maxRows} rows are shown. Use a smaller date range for the rest.`), { x: M, y, size: 8, font, color: rgb(0.7, 0.33, 0.04) }); y -= 12; }
    y -= 22;
  }

  // ---- footer (har page par) ----
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: M + 14 }, end: { x: PW - M, y: M + 14 }, thickness: 0.4, color: rgb(0.82, 0.88, 0.89) });
    p.drawText('FitTrack personal data export', { x: M, y: M, size: 8, font, color: MUTED });
    const label = `Page ${i + 1} of ${pages.length}`;
    p.drawText(label, { x: PW - M - font.widthOfTextAtSize(label, 8), y: M, size: 8, font, color: MUTED });
  });
  return Buffer.from(await doc.save());
};

// ---------------------------------------------------------------- entry
exports.render = async (format, pack) => {
  switch (format) {
    case 'pdf': return { buffer: await exports.renderPdf(pack), ...FORMATS.pdf };
    case 'docx': return { buffer: await exports.renderDocx(pack), ...FORMATS.docx };
    case 'xlsx': return { buffer: await exports.renderXlsx(pack), ...FORMATS.xlsx };
    case 'json': return { buffer: exports.renderJson(pack), ...FORMATS.json };
    case 'csv': {
      const asZip = exports.csvIsZip(pack);
      return { buffer: exports.renderCsv(pack), ext: asZip ? 'zip' : 'csv', mime: asZip ? 'application/zip' : FORMATS.csv.mime };
    }
    default: throw new Error('Unsupported format');
  }
};