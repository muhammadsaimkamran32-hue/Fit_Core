// client/src/components/export/ExportPanel.jsx
// Export Data: format + data sections + date range chuno, phir download. ExportDrawer = dashboard ke liye side panel.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Apple, Braces, Calendar, ChartColumn, Check, Download, Droplet, Dumbbell, FileSpreadsheet, FileText, FileType, History, ListChecks, ShieldCheck, Table, Target, Users, X } from 'lucide-react';
import Button from '../ui/Button';
import { useToast } from '../../context/ToastContext';
import { shiftDay, todayKey } from '../../utils/dates';
import { downloadExport, getExportCounts, getExportHistory } from '../../services/exportService';

const FORMATS = [
  { key: 'pdf', label: 'PDF', ext: '.pdf', Icon: FileText, desc: 'A polished report to read, print or share.' },
  { key: 'docx', label: 'Word', ext: '.docx', Icon: FileType, desc: 'An editable document with tables.' },
  { key: 'xlsx', label: 'Excel', ext: '.xlsx', Icon: FileSpreadsheet, desc: 'One sheet per section, with filters.' },
  { key: 'csv', label: 'CSV', ext: '.csv', Icon: Table, desc: 'Raw rows. Several sections come as a .zip.' },
  { key: 'json', label: 'JSON', ext: '.json', Icon: Braces, desc: 'Complete structured data for developers.' },
];

const SECTIONS = [
  { key: 'profile', label: 'Profile', Icon: Users, desc: 'Name, age, height, weight and account details' },
  { key: 'workouts', label: 'Workouts', Icon: Dumbbell, desc: 'Every logged and planned workout' },
  { key: 'routines', label: 'My Routines', Icon: ListChecks, desc: 'Workout routines you created' },
  { key: 'nutrition', label: 'Nutrition Log', Icon: Apple, desc: 'Foods with calories and macros' },
  { key: 'nutritionDaily', label: 'Daily Nutrition', Icon: ChartColumn, desc: 'Calories and macros per day' },
  { key: 'water', label: 'Water Intake', Icon: Droplet, desc: 'Glasses of water per day' },
  { key: 'targets', label: 'Daily Targets', Icon: Target, desc: 'Your calorie, macro and water goals' },
];

const PRESETS = [
  { key: '7d', label: 'Last 7 days', days: 7 },
  { key: '30d', label: 'Last 30 days', days: 30 },
  { key: '90d', label: 'Last 90 days', days: 90 },
  { key: '1y', label: 'Last year', days: 365 },
  { key: 'all', label: 'All time' },
  { key: 'custom', label: 'Custom' },
];

const bytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const when = (iso) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function ExportPanel({ initialFormat = 'pdf', compact = false }) {
  const toast = useToast();
  const [format, setFormat] = useState(initialFormat);
  const [picked, setPicked] = useState(() => new Set(SECTIONS.map((s) => s.key)));
  const [preset, setPreset] = useState('30d');
  const today = todayKey();
  const [customFrom, setCustomFrom] = useState(shiftDay(today, -29));
  const [customTo, setCustomTo] = useState(today);
  const [counts, setCounts] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [history, setHistory] = useState([]);

  const range = useMemo(() => {
    if (preset === 'all') return { from: '', to: '' };
    if (preset === 'custom') return { from: customFrom, to: customTo };
    const p = PRESETS.find((x) => x.key === preset);
    return { from: shiftDay(today, -(p.days - 1)), to: today };
  }, [preset, customFrom, customTo, today]);
  const rangeError = preset === 'custom' && (!customFrom || !customTo || customFrom > customTo) ? 'Choose a valid start and end date.' : '';

  // Har section mein kitni rows aayengi (sirf ginti)
  useEffect(() => {
    if (rangeError) return undefined;
    let live = true;
    setCounts(null);
    const id = setTimeout(() => { getExportCounts(range).then((c) => live && setCounts(c)).catch(() => live && setCounts({})); }, 250);
    return () => { live = false; clearTimeout(id); };
  }, [range, rangeError]);

  const loadHistory = () => getExportHistory().then((r) => setHistory(r.items || [])).catch(() => {});
  useEffect(() => { loadHistory(); }, []);

  const toggle = (k) => setPicked((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const allOn = picked.size === SECTIONS.length;
  const selected = SECTIONS.filter((s) => picked.has(s.key)).map((s) => s.key);
  const rows = counts ? selected.reduce((a, k) => a + (counts[k] || 0), 0) : null;
  const fmt = FORMATS.find((f) => f.key === format);
  const asZip = format === 'csv' && selected.length > 1;
  const canDownload = selected.length > 0 && !rangeError && !busy;

  const download = async () => {
    setBusy(true);
    setDone('');
    try {
      const r = await downloadExport({ format, sections: selected, from: range.from, to: range.to });
      setDone(r.name);
      toast.success(`${r.name} downloaded`);
      loadHistory();
      setTimeout(() => setDone(''), 4000);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`ex-layout ${compact ? 'compact' : ''}`}>
      <div className="ex-main">
        <section className="ex-step">
          <div className="ex-steph"><i>1</i> Choose a format</div>
          <div className="ex-formats" role="radiogroup" aria-label="Export format">
            {FORMATS.map((f) => (
              <motion.button key={f.key} type="button" role="radio" aria-checked={format === f.key} className={`ex-format ${format === f.key ? 'on' : ''}`} onClick={() => setFormat(f.key)} whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}>
                <span className="ex-ficon"><f.Icon size={22} /></span>
                <span className="ex-fname">{f.label}<em>{f.ext}</em></span>
                <span className="ex-fdesc">{f.desc}</span>
                {format === f.key && <span className="ex-ftick"><Check size={13} strokeWidth={3} /></span>}
              </motion.button>
            ))}
          </div>
        </section>

        <section className="ex-step">
          <div className="ex-steph"><i>2</i> What to include
            <button type="button" className="ex-link" onClick={() => setPicked(allOn ? new Set() : new Set(SECTIONS.map((s) => s.key)))}>{allOn ? 'Clear all' : 'Select all'}</button>
          </div>
          <div className="ex-sections">
            {SECTIONS.map((s, i) => (
              <motion.button key={s.key} type="button" role="checkbox" aria-checked={picked.has(s.key)} className={`ex-section ${picked.has(s.key) ? 'on' : ''}`} onClick={() => toggle(s.key)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <span className="ex-check">{picked.has(s.key) && <Check size={14} strokeWidth={3} />}</span>
                <span className="ex-sicon"><s.Icon size={18} /></span>
                <span className="ex-stext"><b>{s.label}</b><small>{s.desc}</small></span>
                <span className="ex-count">{counts ? (counts[s.key] ?? 0) : '...'}</span>
              </motion.button>
            ))}
          </div>
        </section>

        <section className="ex-step">
          <div className="ex-steph"><i>3</i> Date range <small>(workouts, nutrition and water)</small></div>
          <div className="ex-presets">
            {PRESETS.map((p) => <button key={p.key} type="button" className={`ex-chip ${preset === p.key ? 'on' : ''}`} onClick={() => setPreset(p.key)}>{p.label}</button>)}
          </div>
          {preset === 'custom' && (
            <div className="ex-dates">
              <label>From<input type="date" className="input" value={customFrom} max={customTo || today} onChange={(e) => setCustomFrom(e.target.value)} /></label>
              <label>To<input type="date" className="input" value={customTo} min={customFrom} max={today} onChange={(e) => setCustomTo(e.target.value)} /></label>
            </div>
          )}
          {rangeError && <p className="field-error" role="alert">{rangeError}</p>}
        </section>
      </div>

      <aside className="ex-side">
        <div className="ex-card ex-summary">
          <div className="ex-card-t">Your export</div>
          <div className="ex-srow"><span>Format</span><b>{fmt.label}{asZip ? ' (.zip)' : fmt.ext}</b></div>
          <div className="ex-srow"><span>Sections</span><b>{selected.length} of {SECTIONS.length}</b></div>
          <div className="ex-srow"><span>Date range</span><b>{preset === 'all' ? 'All time' : `${range.from} to ${range.to}`}</b></div>
          <div className="ex-srow"><span>Rows</span><b>{rows === null ? '...' : rows.toLocaleString()}</b></div>
          <Button block loading={busy} disabled={!canDownload} icon={done ? Check : Download} onClick={download} className="ex-dl">
            {busy ? 'Preparing your file...' : done ? 'Downloaded' : `Download ${fmt.label}`}
          </Button>
          {selected.length === 0 && <p className="field-hint">Select at least one section.</p>}
          <div className="ex-note"><ShieldCheck size={14} /> Only your own data is exported. Passwords and face data are never included.</div>
        </div>

        {history.length > 0 && (
          <div className="ex-card">
            <div className="ex-card-t"><History size={14} /> Recent exports</div>
            <ul className="ex-history">
              {history.slice(0, 5).map((h) => (
                <li key={h.id}><span className="ex-hfmt">{h.format.toUpperCase()}</span><span>{when(h.createdAt)}</span><small>{h.rows.toLocaleString()} rows · {bytes(h.bytes)}</small></li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}

// Dashboard ke liye right-side drawer
export function ExportDrawer({ open, onClose, initialFormat = 'pdf' }) {
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="ov" className="ex-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside key="panel" className="ex-drawer" role="dialog" aria-modal="true" aria-label="Export data" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.28 }}>
            <div className="ex-drawer-h">
              <div><div className="ex-drawer-t"><Download size={18} /> Export Data</div><div className="muted" style={{ fontSize: 12.5 }}>Download your data as PDF, Word, Excel, CSV or JSON.</div></div>
              <button type="button" className="ex-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
            </div>
            <div className="ex-drawer-b"><ExportPanel initialFormat={initialFormat} compact /></div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}