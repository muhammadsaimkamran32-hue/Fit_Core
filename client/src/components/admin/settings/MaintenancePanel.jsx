import { AnimatePresence, motion } from 'framer-motion';
import { Eye, Power, Wrench } from 'lucide-react';
import SettingsSection, { ResetLink } from '../SettingsSection';
import SwitchRow from './SwitchRow';
import FormField from '../../ui/FormField';
import Input from '../../ui/Input';
import Textarea from '../../ui/Textarea';
import MaintenanceScreen from '../../system/MaintenanceScreen';
import { fmtDateTime, fromLocalInput, isMaintenanceLive, toLocalInput } from '../../../utils/settingsUi';

const PRESETS = [['15 min', 15], ['30 min', 30], ['1 hour', 60], ['2 hours', 120], ['No end time', 0]];

export default function MaintenancePanel({ draft, setSection, errors, onReset }) {
  const m = draft.maintenance;
  const g = draft.general;
  const set = (patch) => setSection('maintenance', patch);
  const live = isMaintenanceLive(m);
  const scheduled = m.enabled && m.startsAt && new Date(m.startsAt) > Date.now();
  const status = !m.enabled ? 'Off. Everyone can use the app.' : scheduled ? `Scheduled. Starts ${fmtDateTime(m.startsAt)}.` : live ? 'On. Users see the maintenance page.' : 'The end time has passed, so users can use the app again.';
  const preset = (minutes) => set({ startsAt: null, endsAt: minutes ? new Date(Date.now() + minutes * 60000).toISOString() : null });

  return (
    <>
      <SettingsSection icon={Wrench} title="Maintenance mode" description="Pause the app for users while you work. The Owner Console always stays available." action={<ResetLink onClick={() => onReset('maintenance')} />}>
        <SwitchRow danger icon={Power} title="Enable maintenance mode" description={status} checked={m.enabled} onChange={(v) => set({ enabled: v })} />
        <AnimatePresence initial={false}>
          {m.enabled && (
            <motion.div key="note" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
              <div className="notice" style={{ marginTop: 12 }}><Power size={16} /><span>Signed-in users are not logged out. Their next request shows the maintenance page, and the app reopens by itself when the end time passes or you switch this off.</span></div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="stack" style={{ gap: 14, marginTop: 16 }}>
          <FormField label="Title" htmlFor="m-title" error={errors['maintenance.title']}>
            <Input id="m-title" maxLength={80} value={m.title} onChange={(e) => set({ title: e.target.value })} invalid={errors['maintenance.title']} />
          </FormField>
          <FormField label="Message" htmlFor="m-msg" error={errors['maintenance.message']} hint={`${m.message.length}/400`}>
            <Textarea id="m-msg" rows={3} maxLength={400} value={m.message} onChange={(e) => set({ message: e.target.value })} invalid={errors['maintenance.message']} />
          </FormField>
          <div className="form-grid">
            <FormField label="Starts at" optional htmlFor="m-start" error={errors['maintenance.startsAt']} hint="Empty means as soon as you save">
              <Input id="m-start" type="datetime-local" value={toLocalInput(m.startsAt)} onChange={(e) => set({ startsAt: fromLocalInput(e.target.value) })} invalid={errors['maintenance.startsAt']} />
            </FormField>
            <FormField label="Ends at" optional htmlFor="m-end" error={errors['maintenance.endsAt']} hint="Shows a countdown to users and reopens the app automatically">
              <Input id="m-end" type="datetime-local" value={toLocalInput(m.endsAt)} onChange={(e) => set({ endsAt: fromLocalInput(e.target.value) })} invalid={errors['maintenance.endsAt']} />
            </FormField>
          </div>
          <div>
            <small className="dim" style={{ display: 'block', marginBottom: 8 }}>Quick duration (starts now)</small>
            <div className="ss-chip-row">
              {PRESETS.map(([label, min]) => <motion.button whileTap={{ scale: 0.95 }} key={label} type="button" className="ss-chip" onClick={() => preset(min)}>{label}</motion.button>)}
            </div>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection icon={Eye} title="Preview" description="Exactly what users see. Updates as you type." delay={0.08}>
        <div className="ss-preview" aria-label="Maintenance page preview">
          <div className="ss-preview-inner">
            <MaintenanceScreen preview data={{ title: m.title, message: m.message, endsAt: m.endsAt, appName: g.appName, supportEmail: g.supportEmail }} />
          </div>
        </div>
      </SettingsSection>
    </>
  );
}