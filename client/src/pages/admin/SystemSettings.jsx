import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, KeyRound, Megaphone, Save, Sparkles, SlidersHorizontal, Wrench, Settings as Cog } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { getSettings, saveSettings, resetSettings } from '../../services/adminSettingsService';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Skeleton from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import ReasonDialog from '../../components/admin/ReasonDialog';
import GeneralPanel from '../../components/admin/settings/GeneralPanel';
import MaintenancePanel from '../../components/admin/settings/MaintenancePanel';
import AccessPanel from '../../components/admin/settings/AccessPanel';
import AnnouncementPanel from '../../components/admin/settings/AnnouncementPanel';
import FeaturesPanel from '../../components/admin/settings/FeaturesPanel';
import StatusPanel from '../../components/admin/settings/StatusPanel';
import { SECTION_KEYS, SECTION_LABEL, TAB_OF_SECTION, clone, fmtDateTime, riskyList, sectionChanged } from '../../utils/settingsUi';

const TABS = [
  ['general', 'General', SlidersHorizontal],
  ['maintenance', 'Maintenance', Wrench],
  ['access', 'Access', KeyRound],
  ['announcement', 'Announcement', Megaphone],
  ['features', 'Features', Sparkles],
  ['status', 'Status & history', Activity],
];
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
const pop = { hidden: { opacity: 0, y: 8, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1 } };

export default function SystemSettings() {
  usePageMeta('System Settings', 'Maintenance mode, sign-ups, announcements and feature switches.', [{ label: 'System Settings' }]);
  const toast = useToast();
  const { data, error, reload, setData } = useFetch(getSettings, []);
  const [tab, setTab] = useState('general');
  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [ask, setAsk] = useState(null); // { items } risky save
  const [resetFor, setResetFor] = useState(null);

  // Naya version (save / reset ke baad) aane par draft saved settings se sync
  useEffect(() => { if (data) setDraft(clone(data.settings)); }, [data?.meta?.version]); // eslint-disable-line react-hooks/exhaustive-deps

  const saved = data?.settings;
  const changed = useMemo(() => (draft && saved ? SECTION_KEYS.filter((k) => sectionChanged(draft, saved, k)) : []), [draft, saved]);

  if (error && !data) return <Card><ErrorState message={error} onRetry={reload} /></Card>;
  if (!data || !draft) return <div className="stack"><Skeleton height={110} /><Skeleton height={56} /><Skeleton height={360} /></div>;

  const setSection = (section, patch) => {
    setDraft((d) => ({ ...d, [section]: { ...d[section], ...patch } }));
    setErrors((e) => { const n = { ...e }; Object.keys(patch).forEach((k) => delete n[`${section}.${k}`]); return n; });
  };
  const applyResult = (res) => { setData({ ...data, settings: res.settings, meta: res.meta, maintenanceActive: res.maintenanceActive }); setErrors({}); reload(); };

  const send = async (reason) => {
    const body = {};
    changed.forEach((k) => { body[k] = draft[k]; });
    if (reason) body.reason = reason;
    setSaving(true);
    try {
      applyResult(await saveSettings(body));
      toast.success('Settings saved');
    } catch (e) {
      if (e.errors && Object.keys(e.errors).length) {
        setErrors(e.errors);
        const sec = Object.keys(e.errors)[0].split('.')[0];
        if (TAB_OF_SECTION[sec]) setTab(TAB_OF_SECTION[sec]);
      }
      toast.error(e.message);
      throw e;
    } finally { setSaving(false); }
  };

  const onSave = () => {
    const risky = riskyList(saved, draft, data.featureLabels);
    if (risky.length) setAsk({ items: risky });
    else send().catch(() => {});
  };
  const discard = () => { setDraft(clone(saved)); setErrors({}); };

  const m = saved.maintenance;
  const mState = data.maintenanceActive ? ['live', 'Maintenance LIVE', true] : m.enabled && m.startsAt && new Date(m.startsAt) > Date.now() ? ['warn', 'Maintenance scheduled', false] : ['', 'Maintenance off', false];
  const featuresOn = Object.values(saved.features).filter(Boolean).length;
  const pills = [
    mState,
    [saved.registration.open ? 'ok' : 'warn', saved.registration.open ? 'Sign-ups open' : 'Sign-ups closed', false],
    [featuresOn === 3 ? 'ok' : 'warn', `${featuresOn}/3 features on`, false],
    [saved.banner.enabled ? 'ok' : '', saved.banner.enabled ? 'Banner on' : 'Banner off', false],
  ];

  const panelProps = { draft, setSection, errors, onReset: setResetFor, data };
  const panel = { general: <GeneralPanel {...panelProps} />, maintenance: <MaintenancePanel {...panelProps} />, access: <AccessPanel {...panelProps} />, announcement: <AnnouncementPanel {...panelProps} />, features: <FeaturesPanel {...panelProps} />, status: <StatusPanel history={data.history} /> }[tab];

  return (
    <div className="stack" style={{ gap: 16 }}>
      <motion.div className="ss-hero" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <span className="ss-hero-ico"><Cog size={24} /></span>
        <div style={{ position: 'relative' }}>
          <h2 style={{ fontSize: 20 }}>Platform controls</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>
            {data.meta.updatedBy ? `Last changed by ${data.meta.updatedBy.name} · ${fmtDateTime(data.meta.updatedBy.at)} · v${data.meta.version}` : 'Using default settings. Nothing has been changed yet.'}
          </p>
        </div>
        <motion.div className="ss-pills" variants={stagger} initial="hidden" animate="show">
          {pills.map(([tone, label, pulse]) => <motion.span key={label} variants={pop} className={`ss-pill ${tone}`}><i className={`ss-dot ${pulse ? 'pulse' : ''}`} />{label}</motion.span>)}
        </motion.div>
      </motion.div>

      <div className="ss-tabs" role="tablist" aria-label="Settings sections">
        {TABS.map(([key, label, Icon]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={`ss-tab ${tab === key ? 'on' : ''}`} onClick={() => setTab(key)}>
            {tab === key && <motion.span layoutId="ss-tab-bg" className="bg" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <Icon size={16} />{label}
            {changed.some((s) => TAB_OF_SECTION[s] === key) && <i className="changed" title="Unsaved changes" />}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} className="stack" style={{ gap: 16 }} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
          {panel}
        </motion.div>
      </AnimatePresence>

      <div style={{ height: changed.length ? 76 : 0, transition: 'height 0.3s' }} />
      <div className="ss-savebar-wrap">
        <AnimatePresence>
          {changed.length > 0 && (
            <motion.div className="ss-savebar" initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
              <div><b>{changed.length} section{changed.length > 1 ? 's' : ''} with unsaved changes</b><small>{changed.map((k) => SECTION_LABEL[k]).join(', ')}</small></div>
              <Button variant="ghost" onClick={discard} disabled={saving}>Discard</Button>
              <Button icon={Save} loading={saving} onClick={onSave}>Save changes</Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <ReasonDialog
        open={!!ask}
        title="Confirm important change"
        message="These changes affect every user as soon as you save:"
        items={ask?.items}
        label="Reason"
        placeholder="e.g. Database upgrade tonight"
        confirmLabel="Save changes"
        danger
        onClose={() => setAsk(null)}
        onConfirm={async (reason) => { await send(reason); setAsk(null); }}
      />
      <ReasonDialog
        open={!!resetFor}
        title={`Reset ${resetFor ? SECTION_LABEL[resetFor] : ''} to defaults`}
        message="This replaces the saved values of this section with the defaults."
        placeholder="Why are you resetting this section?"
        confirmLabel="Reset section"
        onClose={() => setResetFor(null)}
        onConfirm={async (reason) => { applyResult(await resetSettings({ section: resetFor, reason })); toast.success('Section reset to defaults'); setResetFor(null); }}
      />
    </div>
  );
}