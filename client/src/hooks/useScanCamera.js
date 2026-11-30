// Scanner camera: back/front camera, on/off. Frames sirf memory mein rehte hain.
import { useCallback, useEffect, useRef, useState } from 'react';

const explain = (e) => {
  if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) return 'Camera permission was denied. Allow camera access in your browser settings and try again.';
  if (e && e.name === 'NotFoundError') return 'No camera was found on this device.';
  if (e && e.name === 'NotReadableError') return 'The camera is being used by another app. Close it and try again.';
  return 'Could not start the camera. Please try again.';
};

export default function useScanCamera(defaultFacing = 'environment') {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [state, setState] = useState({ status: 'idle', error: '' }); // idle | starting | ready | error
  const [facing, setFacing] = useState(defaultFacing);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setState({ status: 'idle', error: '' });
  }, []);

  const start = useCallback(async (face) => {
    const want = face || facing;
    if (!navigator.mediaDevices?.getUserMedia) {
      setState({ status: 'error', error: 'Camera is not available here. Use a modern browser on HTTPS (or localhost).' });
      return false;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setState({ status: 'starting', error: '' });
    const open = (video) => navigator.mediaDevices.getUserMedia({ video, audio: false });
    try {
      let stream;
      try { stream = await open({ facingMode: { ideal: want }, width: { ideal: 1280 }, height: { ideal: 720 } }); }
      catch (e) { if (e.name === 'OverconstrainedError') stream = await open(true); else throw e; }
      streamRef.current = stream;
      const v = videoRef.current;
      if (v) { v.srcObject = stream; await v.play(); }
      setFacing(want);
      setState({ status: 'ready', error: '' });
      return true;
    } catch (e) {
      setState({ status: 'error', error: explain(e) });
      return false;
    }
  }, [facing]);

  const flip = useCallback(() => start(facing === 'user' ? 'environment' : 'user'), [facing, start]);

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  return { videoRef, state, facing, start, stop, flip };
}