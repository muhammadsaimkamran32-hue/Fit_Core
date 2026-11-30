import { Camera } from 'lucide-react';
import Button from '../ui/Button';

// Live camera box. children = overlay (chips, canvas). Camera band ho to "Turn on camera" dikhta hai.
export default function ScanCameraView({ videoRef, status, error, mirror, onStart, startLabel = 'Turn on camera', hidden, frame, scanning, label, children }) {
  return (
    <div className="scan-view" style={hidden ? { display: 'none' } : undefined}>
      <video ref={videoRef} className={mirror ? 'mirror' : ''} playsInline muted autoPlay style={{ visibility: status === 'ready' ? 'visible' : 'hidden' }} />
      {status === 'ready' && <div className="scan-grid" />}
      {status === 'ready' && frame && <div className="scan-frame" />}
      {status === 'ready' && <><i className="corner tl" /><i className="corner tr" /><i className="corner bl" /><i className="corner br" /></>}
      {status === 'ready' && scanning && <div className="scan-line" />}
      {status === 'ready' && label && <span className="scan-label">{label}</span>}
      {status !== 'ready' && (
        <div className="scan-idle">
          <Camera size={34} />
          {status === 'error' ? <span style={{ color: 'var(--danger)' }}>{error}</span> : <span>{status === 'starting' ? 'Starting camera…' : 'The camera is off'}</span>}
          <Button icon={Camera} onClick={onStart} loading={status === 'starting'}>{status === 'error' ? 'Try again' : startLabel}</Button>
        </div>
      )}
      {status === 'ready' && children}
    </div>
  );
}
