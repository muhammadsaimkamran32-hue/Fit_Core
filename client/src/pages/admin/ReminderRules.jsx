import { useEffect, useState } from 'react';
import { Eye, Play, Save } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { useAdminAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { listRules, saveRule, previewRule, runRule } from '../../services/adminReminderService';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import Textarea from '../../components/ui/Textarea';
import Select from '../../components/ui/Select';
import Toggle from '../../components/ui/Toggle';
import Badge from '../../components/ui/Badge';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { TIMEZONE } from '../../config/env';
import { DAY_NAMES } from '../../utils/reminders';
import { formatShort } from '../../utils/format';

const toDraft = (r) => ({ enabled: r.enabled, time: r.time, title: r.title, message: r.message, threshold: r.threshold, weekday: r.weekday });

function RuleCard({ rule, canEdit, onSaved }) {
  const toast = useToast();
  const [d, setD] = useState(toDraft(rule));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState('');
  const [preview, setPreview] = useState(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { setD(toDraft(rule)); }, [rule]);
  const dirty = JSON.stringify(d) !== JSON.stringify(toDraft(rule));
  const set = (k) => (e) => { setD({ ...d, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const save = async () => {
    setBusy('save');
    try { await saveRule(rule.key, { ...d, threshold: d.threshold === undefined ? undefined : Number(d.threshold), weekday: d.weekday === undefined ? undefined : Number(d.weekday) }); toast.success('Rule saved'); onSaved(); }
    catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(''); }
  };
  const check = async () => { setBusy('preview'); try { setPreview((await previewRule(rule.key)).eligible); } catch (err) { toast.error(err.message); } finally { setBusy(''); } };
  const run = async () => { setBusy('run'); try { const r = await runRule(rule.key); toast.success(r.sent ? `Sent to ${r.sent} user${r.sent === 1 ? '' : 's'}` : 'Nobody new to notify right now'); setConfirm(false); onSaved(); } catch (err) { toast.error(err.message); setConfirm(false); } finally { setBusy(''); } };

  return (
    <Card title={rule.label} action={<span className="row" style={{ gap: 10 }}>{dirty && <Badge variant="warning">Unsaved</Badge>}<Toggle checked={d.enabled} disabled={!canEdit} onChange={() => setD({ ...d, enabled: !d.enabled })} label={`${rule.label} on or off`} /></span>}>
      <p className="muted" style={{ marginBottom: 14, lineHeight: 1.6 }}>{rule.description}</p>
      <div className="stack" style={{ gap: 12 }}>
        <div className="form-grid">
          {rule.hasWeekday && <FormField label="Day" htmlFor={`${rule.key}-wd`}><Select id={`${rule.key}-wd`} value={d.weekday} onChange={set('weekday')} disabled={!canEdit}>{DAY_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}</Select></FormField>}
          <FormField label={`Send at (${TIMEZONE})`} htmlFor={`${rule.key}-t`} error={errors.time}><Input id={`${rule.key}-t`} type="time" value={d.time} onChange={set('time')} invalid={errors.time} disabled={!canEdit} /></FormField>
          {rule.hasThreshold && <FormField label={rule.unit[0].toUpperCase() + rule.unit.slice(1)} htmlFor={`${rule.key}-th`} error={errors.threshold}><Input id={`${rule.key}-th`} type="number" min="1" max="60" value={d.threshold} onChange={set('threshold')} invalid={errors.threshold} disabled={!canEdit} /></FormField>}
        </div>
        <FormField label="Title" htmlFor={`${rule.key}-ti`} error={errors.title}><Input id={`${rule.key}-ti`} maxLength={80} value={d.title} onChange={set('title')} invalid={errors.title} disabled={!canEdit} /></FormField>
        <FormField label="Message" htmlFor={`${rule.key}-m`} error={errors.message} hint="Placeholders: {name} {workouts} {minutes} {goal} {days}"><Textarea id={`${rule.key}-m`} rows={3} maxLength={300} value={d.message} onChange={set('message')} invalid={errors.message} disabled={!canEdit} /></FormField>
        <div className="row wrap" style={{ gap: 8 }}>
          <Button icon={Save} loading={busy === 'save'} disabled={!canEdit || !dirty} onClick={save}>Save</Button>
          <Button variant="secondary" icon={Eye} loading={busy === 'preview'} onClick={check}>{preview === null ? 'Preview audience' : `${preview} user${preview === 1 ? '' : 's'} eligible`}</Button>
          <Button variant="ghost" icon={Play} disabled={!canEdit || dirty} onClick={() => setConfirm(true)}>Run now</Button>
        </div>
        <small className="dim">{rule.lastRunAt ? `Last run ${formatShort(rule.lastRunAt)} · sent to ${rule.lastRunCount} user${rule.lastRunCount === 1 ? '' : 's'}` : 'Never run yet'}{rule.updatedBy ? ` · edited by ${rule.updatedBy}` : ''}</small>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={run} loading={busy === 'run'} title={`Run "${rule.label}" now?`} message="Eligible users get this notification immediately. Anyone who already received it for this period is skipped." confirmLabel="Run now" />
    </Card>
  );
}

export default function ReminderRules() {
  usePageMeta('Reminders', '', [{ label: 'Reminders' }]);
  const { can } = useAdminAuth();
  const { data, loading, error, reload } = useFetch(listRules, []);
  if (error && !data) return <Card><ErrorState message={error} onRetry={reload} /></Card>;
  return (
    <>
      <div className="notice"><span>Automated reminder rules run in the background and send helpful nudges to users, in the right notification group. Every rule starts OFF. Turn on only what you want, and use <b>Run now</b> to test.</span></div>
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        {loading && !data ? [1, 2, 3, 4].map((i) => <Card key={i}><Skeleton height={260} /></Card>) : data.items.map((r) => <RuleCard key={r.key} rule={r} canEdit={can('notifications', 'edit')} onSaved={reload} />)}
      </div>
    </>
  );
}