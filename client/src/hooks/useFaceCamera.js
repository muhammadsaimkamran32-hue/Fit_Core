// client/src/hooks/useFaceCamera.js
// Camera on/off aur frame capture. Frames sirf memory mein rehte hain, kahin save nahi hote.
import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_SIDE = 480; // frame ki lambi side (server ko chhote frames chahiye)
const JPEG_QUALITY = 0.72;

const explain = (e) => {
  if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) return 'Camera permission was denied. Allow camera access in your browser settings and try again.';
  if (e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError')) return 'No camera was found on this device.';
  if (e && e.name === 'NotReadableError') return 'The camera is being used by another app. Close it and try again.';
  return 'Could not start the camera. Please try again.';
};

export default function useFaceCamera() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  const [state, setState] = useState({ status: 'idle', error: '' }); // idle | starting | ready | error

  const stop = useCallback(() => {
    if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setState((s) => (s.status === 'error' ? s : { status: 'idle', error: '' }));
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setState({ status: 'error', error: 'Camera is not available here. Use a modern browser on HTTPS (or localhost).' });
      return false;
    }
    setState({ status: 'starting', error: '' });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        await v.play();
      }
      setState({ status: 'ready', error: '' });
      return true;
    } catch (e) {
      setState({ status: 'error', error: explain(e) });
      return false;
    }
  }, []);

  // Page chhodne par camera band
  useEffect(() => () => {
    if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
  }, []);

  // Ek frame JPEG data-URL ke taur par (seedha, mirror nahi: server asli camera view dekhta hai)
  const captureFrame = useCallback(() => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return null;
    const scale = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
    const w = Math.round(v.videoWidth * scale);
    const h = Math.round(v.videoHeight * scale);
    const c = canvasRef.current || (canvasRef.current = document.createElement('canvas'));
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(v, 0, 0, w, h);
    return c.toDataURL('image/jpeg', JPEG_QUALITY);
  }, []);

  return { videoRef, state, start, stop, captureFrame };
}