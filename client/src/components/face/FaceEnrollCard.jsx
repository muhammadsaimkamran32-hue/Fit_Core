// client/src/components/face/FaceEnrollCard.jsx
// Profile page ka "Face Recognition" card: consent, enroll / re-enroll, remove.
import { useEffect, useState } from 'react';
import { Camera, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Checkbox from '../ui/Checkbox';
import FormField from '../ui/FormField';
import Modal from '../ui/Modal';
import PasswordInput from '../ui/PasswordInput';
import FaceScanner from './FaceScanner';
import { confirmFacePassword, enrollFace, getFaceStatus, removeFace } from '../../services/faceService';
import { useToast } from '../../context/ToastContext';

const fmt = (d) => new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export default function FaceEnrollCard() {
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [consent, setConsent] = useState(false);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [scanOpen, setScanOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removePw, setRemovePw] = useState('');
  const [removeErr, setRemoveErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => getFaceStatus().then((s) => { setStatus(s); setLoadError(''); }).catch((e) => setLoadError(e.message));
  useEffect(() => { load(); }, []);

  const begin = async () => {
    const er = {};
    if (!consent) er.consent = 'Please accept the consent to continue.';
    if (!password) er.password = 'Enter your password to continue.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await confirmFacePassword(password); // galat password ho to camera khulne se pehle hi pata chal jaye
      setScanOpen(true);
    } catch (e) {
      setErrors({ password: e.message });
    } finally {
      setBusy(false);
    }
  };

  // Scanner ke frames server ko (consent + password ke saath)
  const submitEnroll = (payload) => enrollFace({ ...payload, consent: true, consentVersion: status.consentVersion, password });

  const closeScan = (data) => {
    setScanOpen(false);
    if (data && data.result === 'ENROLLED') {
      toast.success('Face registered');
      setPassword('');
      setConsent(false);
    }
    load();
  };

  const doRemove = async () => {
    if (!removePw) { setRemoveErr('Enter your password.'); return; }
    setBusy(true);
    try {
      await removeFace(removePw);
      toast.success('Your face data has been deleted');
      setRemoveOpen(false);
      setRemovePw('');
      setRemoveErr('');
      load();
    } catch (e) {
      setRemoveErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const enrolled = !!(status && status.enrolled);
  const badge = !status ? null : enrolled ? <Badge variant="success">Registered</Badge> : <Badge variant="neutral">Not registered</Badge>;

  return (
    <Card title="Face Recognition" action={badge}>
      {loadError && <p className="field-error" role="alert">{loadError}</p>}
      {!status && !loadError && <p className="muted">Loading...</p>}
      {status && (
        <div className="stack" style={{ gap: 14 }}>
          <p className="muted" style={{ lineHeight: 1.6 }}>
            {enrolled
              ? `Your face was registered on ${fmt(status.enrolledAt)}. It is used to verify your identity before showing your BioScan dashboard.`
              : 'Register your face to verify your identity before your personal BioScan dashboard is shown.'}
          </p>
          {status.lockedUntil && <Badge variant="warning">Locked until {new Date(status.lockedUntil).toLocaleTimeString()}</Badge>}

          <FormField error={errors.consent}>
            <Checkbox
              checked={consent}
              onChange={(e) => { setConsent(e.target.checked); setErrors({ ...errors, consent: '' }); }}
              label="I consent to FitTrack creating an encrypted facial template from my camera to verify my identity. No photos are stored, and I can delete my face data at any time."
            />
          </FormField>

          <FormField label="Confirm your password" htmlFor="face-pw" error={errors.password}>
            <PasswordInput id="face-pw" autoComplete="current-password" placeholder="Your account password" value={password} invalid={errors.password} onChange={(e) => { setPassword(e.target.value); setErrors({ ...errors, password: '' }); }} />
          </FormField>

          <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            {enrolled && <Button variant="danger" icon={Trash2} onClick={() => { setRemoveOpen(true); setRemoveErr(''); }}>Remove face data</Button>}
            <Button icon={enrolled ? RefreshCw : Camera} loading={busy} onClick={begin}>{enrolled ? 'Re-enroll face' : 'Register my face'}</Button>
          </div>
          <div className="field-hint" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><ShieldCheck size={14} /> Face matching happens on the server. Liveness checks reduce, but cannot fully remove, spoofing risk.</div>
        </div>
      )}

      {scanOpen && <FaceScanner purpose="enroll" onSubmit={submitEnroll} onClose={closeScan} />}

      <Modal open={removeOpen} onClose={() => setRemoveOpen(false)} title="Remove face data">
        <p className="muted" style={{ lineHeight: 1.6, marginBottom: 14 }}>This permanently deletes your face template. You will need to register again to use FaceScan.</p>
        <FormField label="Confirm your password" htmlFor="face-rm-pw" error={removeErr}>
          <PasswordInput id="face-rm-pw" autoComplete="current-password" value={removePw} invalid={removeErr} onChange={(e) => { setRemovePw(e.target.value); setRemoveErr(''); }} />
        </FormField>
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
          <Button variant="ghost" onClick={() => setRemoveOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={doRemove}>Delete</Button>
        </div>
      </Modal>
    </Card>
  );
}