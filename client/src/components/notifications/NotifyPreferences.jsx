import { BellOff, BellRing, Volume2 } from 'lucide-react';
import Card from '../ui/Card';
import Toggle from '../ui/Toggle';
import Button from '../ui/Button';
import Skeleton from '../ui/Skeleton';
import { useNotifications } from '../../context/NotificationContext';
import { useToast } from '../../context/ToastContext';
import { playSound } from '../../utils/sound';
import { GROUP_META, GROUP_ORDER } from '../../utils/notifyMeta';

// Alert settings: sound, volume, popup, desktop alerts, aur har group ke liye alerts on/off
export default function NotifyPreferences() {
  const { settings: s, updateSettings } = useNotifications();
  const toast = useToast();
  if (!s) return <Card title="Alert settings"><Skeleton height={180} /></Card>;

  const toggleGroup = (k) => updateSettings({ muted: s.muted.includes(k) ? s.muted.filter((x) => x !== k) : [...s.muted, k] });
  const desktop = async () => {
    if (s.browserPush) return updateSettings({ browserPush: false });
    if (!('Notification' in window)) return toast.error('This browser does not support desktop alerts.');
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm === 'granted') { updateSettings({ browserPush: true }); toast.success('Desktop alerts enabled'); } else toast.error('Permission was blocked. Allow notifications in your browser settings.');
  };
  const test = () => { if (!playSound('default', s.volume)) toast.info?.('Click anywhere on the page once to enable sound, then try again.'); };

  return (
    <Card title="Alert settings">
      <div className="stack" style={{ gap: 16 }}>
        <div className="row between"><span className="row" style={{ gap: 10 }}><Volume2 size={17} /><span><b>Sound</b><small className="dim" style={{ display: 'block' }}>Play a chime for new notifications</small></span></span><Toggle checked={s.sound} onChange={() => updateSettings({ sound: !s.sound })} label="Sound" /></div>
        {s.sound && (
          <div className="row" style={{ gap: 12 }}>
            <input type="range" min="0" max="1" step="0.05" value={s.volume} onChange={(e) => updateSettings({ volume: Number(e.target.value) })} className="range" aria-label="Volume" />
            <Button size="sm" variant="secondary" onClick={test}>Test sound</Button>
          </div>
        )}
        <div className="row between"><span className="row" style={{ gap: 10 }}><BellRing size={17} /><span><b>Popup</b><small className="dim" style={{ display: 'block' }}>Show a popup when a notification arrives</small></span></span><Toggle checked={s.popup} onChange={() => updateSettings({ popup: !s.popup })} label="Popup" /></div>
        <div className="row between"><span className="row" style={{ gap: 10 }}><BellOff size={17} /><span><b>Desktop alerts</b><small className="dim" style={{ display: 'block' }}>When this tab is in the background</small></span></span><Toggle checked={s.browserPush} onChange={desktop} label="Desktop alerts" /></div>
        <div>
          <div className="label" style={{ marginBottom: 8 }}>Alerts by group</div>
          {GROUP_ORDER.map((k) => (
            <div className="row between" key={k} style={{ padding: '6px 0' }}>
              <span className="row" style={{ gap: 10 }}><span className={`gicon sm tone-${GROUP_META[k].tone}`}>{(() => { const I = GROUP_META[k].icon; return <I size={13} />; })()}</span>{GROUP_META[k].label}</span>
              <Toggle checked={!s.muted.includes(k)} onChange={() => toggleGroup(k)} label={`${GROUP_META[k].label} alerts`} />
            </div>
          ))}
          <p className="dim" style={{ fontSize: 12, marginTop: 6 }}>Muted groups still collect notifications in the list, without sound or popup.</p>
        </div>
      </div>
    </Card>
  );
}