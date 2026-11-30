import { useEffect, useState } from 'react';
import { number } from '../../utils/format';

// Number ko 0 se target tak smoothly count karta hai
function useCount(target, enabled) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!enabled || typeof target !== 'number') return undefined;
    const start = performance.now();
    let raf;
    const tick = (t) => {
      const p = Math.min((t - start) / 700, 1);
      setV(Math.round(target * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, enabled]);
  return v;
}

export default function StatCard({ label, value, unit, sub, tone, icon: Icon, loading }) {
  const counted = useCount(value, !loading);
  return (
    <div className="card stat-card">
      <div className="stat-label">
        <span>{label}</span>
        {Icon && <Icon size={16} style={{ color: 'var(--primary)' }} />}
      </div>
      {loading ? (
        <div className="skeleton" style={{ height: 34, width: '60%' }} />
      ) : (
        <div className="stat-value">
          {typeof value === 'number' ? number(counted) : value}
          {unit && <span className="muted" style={{ fontSize: 13, fontWeight: 500, fontStyle: 'normal' }}> {unit}</span>}
        </div>
      )}
      {sub && <div className={`stat-sub ${tone || ''}`}>{sub}</div>}
    </div>
  );
}