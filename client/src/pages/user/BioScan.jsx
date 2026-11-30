// client/src/pages/user/BioScan.jsx
// BioScan landing -> full-screen FaceScan -> verify hone par hi personal fitness data fetch hota hai.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Camera, Lock, ShieldCheck } from 'lucide-react';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import FaceScanner from '../../components/face/FaceScanner';
import BioScanDashboard from '../../components/face/BioScanDashboard';
import { Brackets, WireHead } from '../../components/face/FaceArt';
import { usePageMeta } from '../../context/LayoutContext';
import { endBioSession, getBioSession, getBioToday, getFaceStatus, verifyFace } from '../../services/faceService';

const SESSION_MS = 10 * 60 * 1000;
const fade = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };

export default function BioScan() {
  usePageMeta('BioScan', 'Verify your identity to view your personal fitness dashboard.');
  const [stage, setStage] = useState('loading'); // loading | notEnrolled | locked | idle | scan | dashboard | error
  const [lockedUntil, setLockedUntil] = useState(null);
  const [data, setData] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [error, setError] = useState('');
  const [scanKey, setScanKey] = useState(0);

  const loadDashboard = async () => {
    setStage('loading');
    try {
      setData(await getBioToday());
      setStage('dashboard');
    } catch (e) {
      if (e.code === 'BIO_REQUIRED') { setStage('idle'); return; } // verification expire ho gayi
      setError(e.message);
      setStage('error');
    }
  };

  // Pehle sirf status dekhte hain (koi fitness data nahi)
  const init = useCallback(async () => {
    setStage('loading');
    setData(null);
    try {
      const st = await getFaceStatus();
      if (!st.enrolled) { setStage('notEnrolled'); return; }
      if (st.lockedUntil) { setLockedUntil(st.lockedUntil); setStage('locked'); return; }
      const s = await getBioSession();
      if (s.verified) { setExpiresAt(s.expiresAt); await loadDashboard(); return; } // 10 min ke andar dobara scan ki zaroorat nahi
      setStage('idle');
    } catch (e) {
      setError(e.message);
      setStage('error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { init(); }, [init]);

  const startScan = () => { setScanKey((k) => k + 1); setStage('scan'); };

  const onScannerClose = (result) => {
    if (result && result.result === 'VERIFIED') { setExpiresAt(new Date(Date.now() + SESSION_MS - 5000).toISOString()); loadDashboard(); }
    else if (result && result.lockedUntil) { setLockedUntil(result.lockedUntil); setStage('locked'); }
    else init();
  };

  const lock = async () => {
    try { await endBioSession(); } catch { /* cookie waise bhi 10 min mein expire */ }
    init();
  };

  if (stage === 'loading') {
    return (
      <div className="stack" style={{ gap: 16 }} aria-busy="true">
        <div className="skeleton" style={{ height: 84, borderRadius: 16 }} />
        <div className="grid grid-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 112, borderRadius: 16 }} />)}</div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 220, borderRadius: 16 }} />)}</div>
      </div>
    );
  }
  if (stage === 'error') return <Card><ErrorState message={error} onRetry={init} /></Card>;

  if (stage === 'notEnrolled') {
    return (
      <motion.div {...fade}>
        <Card>
          <EmptyState
            icon={Camera}
            title="Register your face first"
            text="BioScan verifies your identity with your face before showing your personal fitness dashboard. Register your face once in your profile."
            action={<Link to="/profile"><Button>Go to Profile</Button></Link>}
          />
        </Card>
      </motion.div>
    );
  }

  if (stage === 'locked') {
    return (
      <motion.div {...fade}>
        <Card>
          <EmptyState
            icon={Lock}
            title="FaceScan is temporarily locked"
            text={`Too many failed attempts. Please try again${lockedUntil ? ` after ${new Date(lockedUntil).toLocaleTimeString()}` : ' later'}.`}
            action={<Button variant="secondary" onClick={init}>Check again</Button>}
          />
        </Card>
      </motion.div>
    );
  }

  if (stage === 'dashboard' && data) return <BioScanDashboard data={data} expiresAt={expiresAt} onLock={lock} />;

  // stage === 'idle' | 'scan': landing; scan par full-screen FaceScanner uske upar khulta hai
  return (
    <>
      <motion.div {...fade}>
        <Card>
          <div className="bs-landing">
            <div className="bs-lcopy">
              <div className="bs-leyebrow">BIOMETRIC SECURITY</div>
              <h2 className="bs-lh">Verify your identity</h2>
              <p className="muted" style={{ lineHeight: 1.7, maxWidth: 460 }}>A quick live face scan confirms it is really you before your personal fitness dashboard opens. Your data stays hidden until you pass.</p>
              <ul className="bs-lpoints">
                <li><ShieldCheck size={16} /> Matched on the server against your own account only</li>
                <li><ShieldCheck size={16} /> Random liveness steps help block photos and videos</li>
                <li><ShieldCheck size={16} /> No face photos are stored, only an encrypted template</li>
              </ul>
              <div style={{ marginTop: 22 }}><Button icon={Camera} onClick={startScan}>Start FaceScan</Button></div>
            </div>
            <div className="bs-lart"><Brackets size={30} /><WireHead /></div>
          </div>
        </Card>
      </motion.div>
      {stage === 'scan' && <FaceScanner key={scanKey} purpose="verify" onSubmit={verifyFace} onClose={onScannerClose} />}
    </>
  );
}