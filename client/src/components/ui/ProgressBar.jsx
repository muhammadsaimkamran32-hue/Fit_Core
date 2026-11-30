export default function ProgressBar({ value = 0 }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }} />
    </div>
  );
}