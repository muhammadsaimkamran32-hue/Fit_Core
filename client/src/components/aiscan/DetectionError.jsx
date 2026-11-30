import { CircleAlert } from 'lucide-react';
import Button from '../ui/Button';

// "Food Not Detected" / "Exercise Not Detected" screens. actions: [{ label, onClick, variant, icon }]
export default function DetectionError({ title, message, hint, actions = [] }) {
  return (
    <div className="scan-error" role="alert">
      <div className="e-icon"><CircleAlert size={26} /></div>
      <h3>{title}</h3>
      <p>{message}</p>
      {hint && <p style={{ fontSize: 12 }}>{hint}</p>}
      <div className="scan-actions" style={{ width: '100%', marginTop: 6 }}>
        {actions.map((a) => <Button key={a.label} variant={a.variant || 'secondary'} icon={a.icon} onClick={a.onClick} size="sm">{a.label}</Button>)}
      </div>
    </div>
  );
}