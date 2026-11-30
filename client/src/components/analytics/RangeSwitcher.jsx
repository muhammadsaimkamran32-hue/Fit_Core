// 7 / 30 / 90 Days pills (PDF ki tarah)
export default function RangeSwitcher({ value, onChange }) {
  return (
    <div className="pills" role="tablist" aria-label="Date range">
      {[7, 30, 90].map((r) => <button key={r} className={value === r ? 'on' : ''} onClick={() => onChange(r)}>{r} Days</button>)}
    </div>
  );
}