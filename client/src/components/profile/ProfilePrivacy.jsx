import { useEffect, useState } from 'react';
import Card from '../ui/Card';
import Toggle from '../ui/Toggle';
import { getPrivacy, setPrivacy } from '../../services/preferenceService';
import { useToast } from '../../context/ToastContext';

// Public profile: on ho to doosre users aapko search mein dhoondh sakte hain (sirf naam, username, photo)
export default function ProfilePrivacy() {
  const toast = useToast();
  const [on, setOn] = useState(null);
  useEffect(() => { getPrivacy().then((d) => setOn(d.publicProfile)).catch(() => setOn(false)); }, []);
  const change = async () => {
    const next = !on;
    setOn(next);
    try { const d = await setPrivacy(next); toast.success(d.publicProfile ? 'Your profile is now searchable' : 'Your profile is now hidden'); }
    catch (e) { setOn(!next); toast.error(e.message); }
  };
  return (
    <Card title="Privacy">
      <div className="row between">
        <div><b>Public profile</b><div className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>Let other users find you in search. Only your name, username and photo are shown, never your records.</div></div>
        {on !== null && <Toggle checked={on} onChange={change} label="Public profile" />}
      </div>
    </Card>
  );
}   