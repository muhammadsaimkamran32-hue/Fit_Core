import Card from '../ui/Card';

const Bar = ({ label, value, target, color }) => (
  <div>
    <div className="row between" style={{ marginBottom: 6 }}><span className="muted">{label}</span><b>{Math.round(value)} / {target} g</b></div>
    <div className="progress"><i style={{ width: `${Math.min((value / (target || 1)) * 100, 100)}%`, background: color }} /></div>
  </div>
);

export default function MacroTargets({ totals, targets, onEdit }) {
  return (
    <Card title="Macro Targets" action={<button className="link-btn" onClick={onEdit}>Edit targets</button>}>
      <div className="stack" style={{ gap: 14 }}>
        <Bar label="Protein" value={totals.protein} target={targets.protein} color="var(--primary)" />
        <Bar label="Carbs" value={totals.carbs} target={targets.carbs} color="var(--accent)" />
        <Bar label="Fat" value={totals.fat} target={targets.fat} color="var(--amber)" />
      </div>
    </Card>
  );
}