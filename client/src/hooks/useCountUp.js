import { useEffect, useRef, useState } from 'react';

// Number ko pichhli value se nayi value tak smoothly ginta hai (portion badalne par bhi chalta hai)
export default function useCountUp(target, { ms = 900, decimals = 0, delay = 0 } = {}) {
  const [v, setV] = useState(0);
  const cur = useRef(0);
  useEffect(() => {
    const to = Number(target) || 0;
    const from = cur.current;
    const f = 10 ** decimals;
    let raf;
    let t0;
    const tick = (t) => {
      t0 ??= t;
      const p = Math.min((t - t0) / ms, 1);
      const val = Math.round((from + (to - from) * (1 - (1 - p) ** 3)) * f) / f;
      cur.current = val;
      setV(val);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    const id = setTimeout(() => { raf = requestAnimationFrame(tick); }, delay);
    return () => { clearTimeout(id); cancelAnimationFrame(raf); };
  }, [target, ms, decimals, delay]);
  return v;
}

// <Num value={620} /> => 620 tak ginti
export function Num({ value, decimals = 0, ms = 900, delay = 0 }) {
  const v = useCountUp(value, { ms, decimals, delay });
  return decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString('en-US');
}