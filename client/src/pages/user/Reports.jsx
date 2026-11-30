import { useState } from 'react';
import { Dumbbell, FileBarChart, Lock, Salad, TrendingUp } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { getReportSummary, reportUrl } from '../../services/reportService';
import ReportCard from '../../components/reports/ReportCard';
import Input from '../../components/ui/Input';
import { todayKey, shiftDay } from '../../utils/dates';
import { number } from '../../utils/format';

const MAX_DAYS = 366;
const diffDays = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 86400000) + 1;
const PRESETS = [[7, '7 Days'], [30, '30 Days'], [90, '90 Days'], [365, 'Last year']];

export default function Reports() {
  usePageMeta('Reports', 'Download your workout, nutrition and progress data.');
  const today = todayKey();
  const [preset, setPreset] = useState(30);
  const [from, setFrom] = useState(shiftDay(today, -29));
  const [to, setTo] = useState(today);
  const days = from && to ? diffDays(from, to) : 0;
  const invalid = !from || !to || from > to ? 'Choose a valid date range.' : days > MAX_DAYS ? `Date range can be at most ${MAX_DAYS} days.` : '';
  const { data, loading } = useFetch(() => (invalid ? Promise.resolve(null) : getReportSummary({ from, to })), [from, to, invalid]);
  const ph = loading && !data;
  const r = { from, to };

  const pick = (n) => { setPreset(n); setFrom(shiftDay(today, -(n - 1))); setTo(today); };
  const custom = (setter) => (e) => { setPreset(0); setter(e.target.value); };

  return (
    <>
      <div className="row between wrap" style={{ gap: 12 }}>
        <div className="filters-bar">
          {PRESETS.map(([n, l]) => <button key={n} className={`btn btn-sm ${preset === n ? 'btn-primary' : 'btn-secondary'}`} onClick={() => pick(n)}>{l}</button>)}
          <Input type="date" value={from} max={to || today} onChange={custom(setFrom)} aria-label="From date" />
          <Input type="date" value={to} min={from} max={today} onChange={custom(setTo)} aria-label="To date" />
        </div>
        <span className="muted">{days > 0 && !invalid ? `${days} day${days === 1 ? '' : 's'} selected` : ''}</span>
      </div>
      {invalid && <div className="alert-error" role="alert">{invalid}</div>}

      <div className="grid grid-2">
        <ReportCard icon={Dumbbell} title="Workout report" text="Every session with type, duration, calories and status, plus workouts per week." disabled={!!invalid} loading={ph}
          preview={data ? `${number(data.workouts.sessions)} sessions · ${number(data.workouts.minutes)} min` : ''} pdfUrl={reportUrl('workouts', 'pdf', r)} csvUrl={reportUrl('workouts', 'csv', r)} />
        <ReportCard icon={Salad} title="Nutrition report" text="Daily calories, macros and water, with a CSV of every food you logged." disabled={!!invalid} loading={ph}
          preview={data ? `${number(data.nutrition.loggedDays)} days logged · avg ${number(data.nutrition.kcal)} kcal` : ''} pdfUrl={reportUrl('nutrition', 'pdf', r)} csvUrl={reportUrl('nutrition', 'csv', r)} />
        <ReportCard icon={TrendingUp} title="Progress & goals report" text="Body measurements, personal records and the status of all your goals." disabled={!!invalid} loading={ph}
          preview={data ? `${number(data.progress.entries)} entries · ${number(data.progress.prs)} records · ${number(data.progress.achieved)} goals achieved` : ''} pdfUrl={reportUrl('progress', 'pdf', r)} csvUrl={reportUrl('progress', 'csv', r)} />
        <ReportCard icon={FileBarChart} title="Full summary" text="One PDF with the highlights of everything above. Great to share with a coach or doctor." disabled={!!invalid} loading={false}
          preview="Workouts, nutrition, goals and records together" pdfUrl={reportUrl('full', 'pdf', r)} />
      </div>
      <p className="dim row" style={{ fontSize: 12, gap: 8 }}><Lock size={13} />Reports contain only your own data. Nothing is stored on our side, files are generated when you click download.</p>
    </>
  );
}