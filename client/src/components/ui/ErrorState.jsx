import { TriangleAlert } from 'lucide-react';
import Button from './Button';

export default function ErrorState({ message, onRetry }) {
  return (
    <div className="empty">
      <div className="e-icon" style={{ color: 'var(--danger)' }}><TriangleAlert size={24} /></div>
      <h3>Something went wrong</h3>
      <p>{message || 'Could not load this data.'}</p>
      {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  );
}