import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Mail, RefreshCw, Wrench } from 'lucide-react';
import Button from '../ui/Button';
import { usePublicSettings } from '../../context/PublicSettingsContext';
import { pad } from '../../utils/settingsUi';

const parts = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 }; };

// Live: users ko dikhta hai. preview + data: Owner ke settings page mein live preview.
export default function MaintenanceScreen({ preview = false, data }) {
  const { settings, refresh, now } = usePublicSettings();
  const d = data || { ...settings.maintenance, appName: settings.general.appName, supportEmail: settings.general.supportEmail };
  const [tick, setTick] = useState(() => now());
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!d.endsAt) return undefined;
    const t = setInterval(() => setTick(now()), 1000);
    return () => clearInterval(t);
  }, [d.endsAt, now]);

  useEffect(() => {
    if (preview) return undefined;
    const prev = document.title;
    document.title = `${d.title} | ${d.appName}`;
    return () => { document.title = prev; };
  }, [preview, d.title, d.appName]);

  const left = d.endsAt ? new Date(d.endsAt).getTime() - tick : null;
  const p = left !== null && left > 0 ? parts(left) : null;
  const check = async () => { setChecking(true); await refresh(); setTimeout(() => setChecking(false), 700); };

  return (
    <div className={`mt-screen ${preview ? 'is-preview' : ''}`} role="status" aria-live="polite">
      <span className="mt-orb a" aria-hidden />
      <span className="mt-orb b" aria-hidden />
      <motion.div className="mt-card" initial={{ opacity: 0, y: 26, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
        <div className="mt-icon">
          <i aria-hidden />
          <motion.span animate={{ rotate: [0, -16, 16, -8, 0] }} transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }} style={{ display: 'grid' }}><Wrench size={34} /></motion.span>
        </div>
        <span className="eyebrow">{d.appName} · Maintenance</span>
        <h1>{d.title}</h1>
        <p>{d.message}</p>

        {left !== null && (p ? (
          <div className="mt-count" aria-label="Time remaining">
            {[[p.h, 'hours'], [p.m, 'min'], [p.s, 'sec']].map(([v, label]) => (
              <div key={label}>
                <b>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span key={v} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} transition={{ duration: 0.22 }} style={{ display: 'block' }}>{pad(v)}</motion.span>
                  </AnimatePresence>
                </b>
                <small>{label}</small>
              </div>
            ))}
          </div>
        ) : <p className="mt-foot" style={{ marginTop: 18 }}>Wrapping up. We will be back any moment...</p>)}

        <div className="mt-actions">
          <Button icon={RefreshCw} loading={checking} disabled={preview} onClick={check}>Check again</Button>
          {d.supportEmail && <a className="btn btn-secondary" href={`mailto:${d.supportEmail}`}><Mail size={17} />Contact support</a>}
        </div>
        <p className="mt-foot">Your data is safe. This page opens the app automatically when we are done.</p>
      </motion.div>
    </div>
  );
}