import { Hammer } from 'lucide-react';
import { Link } from 'react-router-dom';
import Card from './Card';
import { usePageMeta } from '../../context/LayoutContext';

// Jo modules abhi build nahi hue unka valid page (route toot-te nahi)
export default function ComingSoon({ title, subtitle, phase, backTo, backLabel }) {
  usePageMeta(title, subtitle);
  return (
    <Card>
      <div className="coming">
        <div className="e-icon" style={{ width: 64, height: 64, borderRadius: 18, display: 'grid', placeItems: 'center', background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--primary)' }}>
          <Hammer size={28} />
        </div>
        <h2>{title} is on the way</h2>
        <p className="muted" style={{ maxWidth: 420, lineHeight: 1.6 }}>
          This module is planned for <b style={{ color: 'var(--text)' }}>Phase {phase}</b> of the development plan. We are building it module by module so everything stays connected and tested.
        </p>
        {backTo && <Link className="btn btn-secondary" to={backTo}>{backLabel || 'Back to dashboard'}</Link>}
      </div>
    </Card>
  );
}