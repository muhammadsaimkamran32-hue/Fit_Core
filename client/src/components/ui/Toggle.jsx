export default function Toggle({ checked, onChange, label, disabled }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} disabled={disabled} />
      <span />
    </label>
  );
}