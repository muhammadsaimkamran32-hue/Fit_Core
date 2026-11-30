const PDFDocument = require('pdfkit');

const GREY = '#6B7280';
const DARK = '#111827';

// Reusable PDF builder (admin analytics aur user reports dono). options.accent = brand ka rang
// build(doc, h) ke andar h.header / h.stats / h.bars / h.table / h.footer call karo
exports.stream = (res, filename, build, { accent = '#E11D48' } = {}) => {
  const doc = new PDFDocument({ size: 'A4', margin: 40, info: { Title: filename } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);
  const pageBottom = () => doc.page.height - doc.page.margins.bottom;
  const ensure = (h) => { if (doc.y + h > pageBottom()) doc.addPage(); };

  const h = {
    header(brand, title, subtitle) {
      doc.fillColor(accent).font('Helvetica-Bold').fontSize(11).text(brand, { characterSpacing: 2 });
      doc.moveDown(0.3).fillColor(DARK).fontSize(22).text(title);
      doc.fillColor(GREY).font('Helvetica').fontSize(10).text(subtitle);
      doc.moveDown(0.8);
      doc.moveTo(40, doc.y).lineTo(doc.page.width - 40, doc.y).strokeColor('#E5E7EB').lineWidth(1).stroke();
      doc.moveDown(0.8);
    },
    // [[label, value]] ko ek row mein boxes ki tarah
    stats(items) {
      ensure(60);
      const w = (doc.page.width - 80) / items.length;
      const y = doc.y;
      items.forEach(([label, value], i) => {
        const x = 40 + i * w;
        doc.roundedRect(x, y, w - 8, 48, 6).fillColor('#F9FAFB').fill();
        doc.fillColor(GREY).font('Helvetica').fontSize(8).text(label, x + 8, y + 8, { width: w - 24 });
        doc.fillColor(DARK).font('Helvetica-Bold').fontSize(14).text(String(value), x + 8, y + 22, { width: w - 24 });
      });
      doc.y = y + 62;
      doc.x = 40;
    },
    // items: [{ label, value }] => horizontal bars
    bars(title, items) {
      const max = Math.max(...items.map((i) => i.value), 1);
      ensure(30 + Math.min(items.length, 14) * 16);
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(11).text(title);
      doc.moveDown(0.4);
      items.forEach((it) => {
        ensure(16);
        const y = doc.y;
        doc.fillColor(GREY).font('Helvetica').fontSize(8).text(it.label, 40, y + 2, { width: 70, lineBreak: false });
        doc.roundedRect(115, y + 1, Math.max((it.value / max) * 340, it.value ? 2 : 0), 9, 2).fillColor(accent).fill();
        doc.fillColor(DARK).fontSize(8).text(String(it.value), 120 + (it.value / max) * 340, y + 2, { lineBreak: false });
        doc.y = y + 16;
      });
      doc.x = 40;
      doc.moveDown(0.6);
    },
    // columns: [{ label, key, width, align? }]
    table(title, columns, rows) {
      ensure(60);
      if (title) { doc.fillColor(DARK).font('Helvetica-Bold').fontSize(11).text(title); doc.moveDown(0.4); }
      const total = columns.reduce((a, c) => a + c.width, 0);
      const head = () => {
        const y = doc.y;
        doc.rect(40, y, total, 18).fillColor('#F3F4F6').fill();
        let x = 40;
        columns.forEach((c) => { doc.fillColor(GREY).font('Helvetica-Bold').fontSize(8).text(c.label, x + 5, y + 5, { width: c.width - 10, align: c.align || 'left', lineBreak: false }); x += c.width; });
        doc.y = y + 20;
      };
      head();
      if (!rows.length) { doc.fillColor(GREY).font('Helvetica').fontSize(9).text('No records in this period.', 45, doc.y + 4); doc.moveDown(1.2); }
      rows.forEach((r) => {
        if (doc.y + 16 > pageBottom()) { doc.addPage(); head(); }
        const y = doc.y;
        let x = 40;
        columns.forEach((c) => { doc.fillColor(DARK).font('Helvetica').fontSize(8).text(String(r[c.key] ?? '-'), x + 5, y + 3, { width: c.width - 10, align: c.align || 'left', lineBreak: false, ellipsis: true }); x += c.width; });
        doc.moveTo(40, y + 15).lineTo(40 + total, y + 15).strokeColor('#F3F4F6').lineWidth(0.5).stroke();
        doc.y = y + 16;
      });
      doc.x = 40;
      doc.moveDown(0.8);
    },
    footer(text) { ensure(40); doc.fillColor(GREY).font('Helvetica').fontSize(8).text(text, 40, doc.y, { width: doc.page.width - 80 }); },
  };
  build(doc, h);
  doc.end();
};