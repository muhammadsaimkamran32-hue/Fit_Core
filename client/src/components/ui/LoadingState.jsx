import Spinner from './Spinner';

export default function LoadingState({ full }) {
  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: full ? '100vh' : 220, color: 'var(--primary)' }}>
      <Spinner size={30} />
    </div>
  );
}