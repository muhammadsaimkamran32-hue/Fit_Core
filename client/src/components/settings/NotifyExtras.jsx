import { Mail, Moon } from 'lucide-react';
import Card from '../ui/Card';
import Toggle from '../ui/Toggle';
import Input from '../ui/Input';
import Skeleton from '../ui/Skeleton';
import { useNotifications } from '../../context/NotificationContext';
import { TIMEZONE } from '../../config/env';

// Quiet hours (raat ko sound/popup band) aur important alerts ka email
export default function NotifyExtras() {
  const { settings: s, updateSettings } = useNotifications();
  if (!s) return <Card title="Quiet hours & email"><Skeleton height={140} /></Card>;
  const q = s.quiet || { enabled: false, start: '22:00', end: '07:00' };
  const setQuiet = (patch) => updateSettings({ quiet: { ...q, ...patch, tz: TIMEZONE } });

  return (
    <Card title="Quiet hours & email">
      <div className="stack" style={{ gap: 16 }}>
        <div>
          <div className="row between">
            <span className="row" style={{ gap: 10 }}><Moon size={17} /><span><b>Quiet hours</b><small className="dim" style={{ display: 'block' }}>No sound or popup during this time</small></span></span>
            <Toggle checked={q.enabled} onChange={() => setQuiet({ enabled: !q.enabled })} label="Quiet hours" />
          </div>
          {q.enabled && (
            <div className="form-grid" style={{ marginTop: 12 }}>
              <div className="field"><label htmlFor="qh-start">From</label><Input id="qh-start" type="time" value={q.start} onChange={(e) => e.target.value && setQuiet({ start: e.target.value })} /></div>
              <div className="field"><label htmlFor="qh-end">Until</label><Input id="qh-end" type="time" value={q.end} onChange={(e) => e.target.value && setQuiet({ end: e.target.value })} /></div>
              <p className="dim" style={{ fontSize: 12, gridColumn: '1 / -1' }}>Notifications still arrive in your list, silently. Times use your timezone ({TIMEZONE}).</p>
            </div>
          )}
        </div>
        <div className="row between">
          <span className="row" style={{ gap: 10 }}><Mail size={17} /><span><b>Email important alerts</b><small className="dim" style={{ display: 'block' }}>Goal achieved, personal records and other important notifications</small></span></span>
          <Toggle checked={s.emailHigh} onChange={() => updateSettings({ emailHigh: !s.emailHigh })} label="Email important alerts" />
        </div>
      </div>
    </Card>
  );
}