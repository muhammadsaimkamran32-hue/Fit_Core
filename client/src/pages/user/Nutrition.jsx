import { useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, ScanLine } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { getDay, getTrend, getRecent, deleteEntry, setWater, copyDay } from '../../services/nutritionService';
import DailyCaloriesCard from '../../components/nutrition/DailyCaloriesCard';
import MacroTargets from '../../components/nutrition/MacroTargets';
import WaterIntake from '../../components/nutrition/WaterIntake';
import MealsTable from '../../components/nutrition/MealsTable';
import QuickAddFood from '../../components/nutrition/QuickAddFood';
import FoodSearchPicker from '../../components/nutrition/FoodSearchPicker';
import TargetsModal from '../../components/nutrition/TargetsModal';
import FoodScanner from './FoodScanner';
import CalorieTrend from '../../components/nutrition/CalorieTrend';
import RecentFoods from '../../components/nutrition/RecentFoods';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Skeleton from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { todayKey, shiftDay, dayLabel } from '../../utils/dates';

export default function Nutrition() {
  usePageMeta('Nutrition', 'Fuel your training with balanced meals.');
  const toast = useToast();
  const [day, setDay] = useState(todayKey());
  const [searchOpen, setSearchOpen] = useState(false);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [waterBusy, setWaterBusy] = useState(false);
  const { data, loading, error, reload, setData } = useFetch(() => getDay(day), [day]);
  const trend = useFetch(getTrend, []);
  const recent = useFetch(getRecent, []);
  const ph = loading && !data;
  const isToday = day === todayKey();
  const prev = shiftDay(day, -1);

  // Log badla => din + trend + recent foods teeno refresh
  const refresh = () => { reload(); trend.reload(); recent.reload(); };
  const remove = async () => { try { await deleteEntry(toDelete.id); toast.success('Entry removed'); setToDelete(null); refresh(); } catch (e) { toast.error(e.message); } };
  const water = async (glasses) => {
    setWaterBusy(true);
    try { const r = await setWater(day, glasses); setData({ ...data, water: r.water }); } catch (e) { toast.error(e.message); } finally { setWaterBusy(false); }
  };
  const copyPrev = async () => {
    setBusy(true);
    try { const r = await copyDay(prev, day); toast.success(`${r.copied} items copied from ${dayLabel(prev)}`); setCopyOpen(false); refresh(); } catch (e) { toast.error(e.message); setCopyOpen(false); } finally { setBusy(false); }
  };

  return (
    <>
      <div className="row between wrap">
        <div className="day-nav">
          <button className="btn-icon" onClick={() => setDay(shiftDay(day, -1))} aria-label="Previous day"><ChevronLeft size={17} /></button>
          <b style={{ minWidth: 130, textAlign: 'center' }}>{dayLabel(day)}</b>
          <button className="btn-icon" onClick={() => setDay(shiftDay(day, 1))} disabled={isToday} aria-label="Next day"><ChevronRight size={17} /></button>
        </div>
        <div className="row">
          <Button size="sm" icon={ScanLine} onClick={() => setScanOpen(true)}>Scan Food (AI)</Button>
          <Button variant="secondary" size="sm" icon={Copy} onClick={() => setCopyOpen(true)}>Copy {dayLabel(prev).toLowerCase()}'s meals</Button>
          {!isToday && <button className="btn btn-secondary btn-sm" onClick={() => setDay(todayKey())}>Back to today</button>}
        </div>
      </div>

      {error && !data ? <Card><ErrorState message={error} onRetry={reload} /></Card> : (
        <>
          <div className="grid grid-3">
            {ph ? [1, 2, 3].map((i) => <Card key={i}><Skeleton height={150} /></Card>) : (
              <>
                <DailyCaloriesCard totals={data.totals} targets={data.targets} />
                <MacroTargets totals={data.totals} targets={data.targets} onEdit={() => setTargetsOpen(true)} />
                <WaterIntake glasses={data.water.glasses} goal={data.targets.water} busy={waterBusy} onChange={water} />
              </>
            )}
          </div>
          <div className="split">
            <MealsTable entries={data?.entries || []} totals={data?.totals || {}} loading={ph} onDelete={setToDelete} />
            <QuickAddFood day={day} onAdded={refresh} onSearch={() => setSearchOpen(true)} />
          </div>
          <div className="grid grid-2">
            {trend.data ? <CalorieTrend trend={trend.data} /> : <Card><Skeleton height={230} /></Card>}
            <RecentFoods items={recent.data?.items || []} day={day} onAdded={refresh} />
          </div>
        </>
      )}
      <FoodScanner open={scanOpen} onClose={() => setScanOpen(false)} day={day} onSaved={refresh} onManual={() => setSearchOpen(true)} />
      <FoodSearchPicker open={searchOpen} onClose={() => setSearchOpen(false)} day={day} onAdded={refresh} />
      {data && <TargetsModal open={targetsOpen} onClose={() => setTargetsOpen(false)} targets={data.targets} onSaved={refresh} />}
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} danger title="Remove entry?" message={`"${toDelete?.name}" will be removed from your log.`} confirmLabel="Remove" />
      <ConfirmDialog open={copyOpen} onClose={() => setCopyOpen(false)} onConfirm={copyPrev} loading={busy} title="Copy meals?" message={`All meals logged on ${dayLabel(prev)} will be added to ${dayLabel(day)} at the same times. Existing entries stay.`} confirmLabel="Copy meals" />
    </>
  );
}