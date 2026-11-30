import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CircleCheck, Info, OctagonAlert, TriangleAlert, Wrench, X } from 'lucide-react';
import { usePublicSettings } from '../../context/PublicSettingsContext';
import { fmtDateTime } from '../../utils/settingsUi';

const ICONS = { info: Info, success: CircleCheck, warning: TriangleAlert, danger: OctagonAlert };
const KEY = 'ft-banner-dismissed';
const readDismissed = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || []; } catch { return []; } };

// Presentational: admin preview mein bhi yahi use hota hai
export function BannerBar({ item, onDismiss, preview }) {
  const Icon = item.icon || ICONS[item.level] || Info;
  const internal = item.link?.startsWith('/');
  return (
    <motion.div className={`sys-banner lvl-${item.level}`} initial={preview ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} role="status">
      <div className="sys-banner-in">
        <Icon size={17} className="lead" />
        <span>
          {item.text}
          {item.link && (internal
            ? <> <Link to={item.link}>{item.linkLabel || 'Learn more'}</Link></>
            : <> <a href={item.link} target="_blank" rel="noopener noreferrer">{item.linkLabel || 'Learn more'}</a></>)}
        </span>
        {item.dismissible && onDismiss && <button type="button" className="x" onClick={onDismiss} aria-label="Dismiss"><X size={15} /></button>}
      </div>
    </motion.div>
  );
}

// User app ke top par: Owner ka announcement + aane wali maintenance ka notice
export default function AnnouncementBanner() {
  const { settings } = usePublicSettings();
  const [dismissed, setDismissed] = useState(readDismissed);
  const items = [];
  const mt = settings.maintenance;
  if (mt.upcoming) items.push({ id: `mt:${mt.startsAt}`, level: 'warning', icon: Wrench, dismissible: true, text: `Scheduled maintenance starts ${fmtDateTime(mt.startsAt)}${mt.endsAt ? ` and should finish by ${fmtDateTime(mt.endsAt)}` : ''}. Save your work before then.` });
  if (settings.banner) items.push(settings.banner);
  const dismiss = (id) => { const next = [...dismissed, id]; setDismissed(next); try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ } };

  return (
    <AnimatePresence initial={false}>
      {items.filter((i) => !dismissed.includes(i.id)).map((i) => <BannerBar key={i.id} item={i} onDismiss={() => dismiss(i.id)} />)}
    </AnimatePresence>
  );
}