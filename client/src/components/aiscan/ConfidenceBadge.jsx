import Badge from '../ui/Badge';
import useCountUp from '../../hooks/useCountUp';

// confidence 0..100
export default function ConfidenceBadge({ value }) {
  const v = Math.round(value);
  const variant = v >= 75 ? 'success' : v >= 50 ? 'warning' : 'danger';
  return <Badge variant={variant}>{v}% confidence</Badge>;
}

// Gol ring: 0 se confidence tak bharta hai
export function ConfidenceRing({ value, size = 58 }) {
  const target = Math.max(0, Math.min(100, Math.round(value)));
  const v = useCountUp(target, { ms: 1100, delay: 450 });
  const tone = target >= 75 ? '#19e68c' : target >= 50 ? '#f59e0b' : '#f43f5e';
  return (
    <div className="ring" style={{ '--v': v, '--tone': tone, width: size, height: size }} title={`${target}% confidence`}>
      <span><b>{Math.round(v)}</b>%</span>
    </div>
  );
}