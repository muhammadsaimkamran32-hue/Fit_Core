// Workout timer: asli timestamps se. Pause ka waqt "active duration" mein nahi ginta.
import { useCallback, useEffect, useRef, useState } from 'react';

export default function useWorkoutSession() {
  const [status, setStatus] = useState('idle'); // idle | running | paused | finished
  const [tick, setTick] = useState(0);
  const r = useRef({ startedAt: null, endedAt: null, activeMs: 0, segStart: null });

  const activeMsNow = () => r.current.activeMs + (r.current.segStart ? Date.now() - r.current.segStart : 0);

  useEffect(() => {
    if (status !== 'running') return undefined;
    const id = setInterval(() => setTick((t) => t + 1), 500);
    return () => clearInterval(id);
  }, [status]);

  const start = useCallback(() => { const n = Date.now(); r.current = { startedAt: n, endedAt: null, activeMs: 0, segStart: n }; setStatus('running'); }, []);
  const pause = useCallback(() => { const c = r.current; if (!c.segStart) return; c.activeMs += Date.now() - c.segStart; c.segStart = null; setStatus('paused'); }, []);
  const resume = useCallback(() => { r.current.segStart = Date.now(); setStatus('running'); }, []);
  const finish = useCallback(() => {
    const c = r.current;
    const n = Date.now();
    if (c.segStart) { c.activeMs += n - c.segStart; c.segStart = null; }
    c.endedAt = n;
    setStatus('finished');
    return { startedAt: c.startedAt, endedAt: c.endedAt, activeMs: c.activeMs, totalMs: c.endedAt - c.startedAt };
  }, []);
  const reset = useCallback(() => { r.current = { startedAt: null, endedAt: null, activeMs: 0, segStart: null }; setStatus('idle'); }, []);
  const isRunning = useCallback(() => r.current.segStart != null, []);

  return { status, start, pause, resume, finish, reset, isRunning, activeMs: activeMsNow(), tick };
}