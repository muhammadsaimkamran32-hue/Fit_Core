export default function ChartTooltip({ active, payload, label, unit = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '8px 12px', fontSize: 12 }}>
      <div className="muted">{payload[0].payload.full || label}</div>
      <b>{payload[0].value}{unit}</b>
    </div>
  );
}