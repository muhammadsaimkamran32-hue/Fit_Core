import Card from '../ui/Card';
import useUnits from '../../hooks/useUnits';
import { usePreferences } from '../../context/PreferencesContext';
import { SYSTEMS } from '../../utils/units';

export default function UnitsPicker() {
  const { units, update } = usePreferences();
  const u = useUnits();
  return (
    <Card title="Units">
      <div className="seg" role="radiogroup" aria-label="Measurement units" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
        {Object.values(SYSTEMS).map((s) => (
          <button
            key={s.key}
            type="button"
            role="radio"
            aria-checked={units === s.key}
            className={units === s.key ? 'on' : ''}
            onClick={() => units !== s.key && update({ units: s.key })}
            style={{ padding: '8px 10px', lineHeight: 1.25 }}
          >
            <b style={{ display: 'block' }}>{s.label}</b>
            <small style={{ fontWeight: 500, opacity: 0.8 }}>{s.hint}</small>
          </button>
        ))}
      </div>
      <div className="kv" style={{ marginTop: 14 }}>
        <span>Preview</span>
        <span><b>{u.fmtW(72.4)}</b> · <b>{u.fmtLen(178)}</b> · <b>{u.fmtDist(5)}</b></span>
      </div>
      <p className="dim" style={{ fontSize: 12.5, marginTop: 8 }}>
        Your records are always stored in kg, cm and km. Only how they are shown and entered changes.
      </p>
    </Card>
  );
}