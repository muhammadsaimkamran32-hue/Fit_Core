import Checkbox from '../ui/Checkbox';

// Har module ke liye View / Edit. Edit on karne par View khud on; View off karne par Edit khud off.
export default function PermissionMatrix({ modules, value, onChange, disabled }) {
  const set = (key, patch) => {
    const cur = value[key] || { view: false, edit: false };
    const next = { ...cur, ...patch };
    if (patch.edit) next.view = true;
    if (patch.view === false) next.edit = false;
    onChange({ ...value, [key]: next });
  };
  const center = { textAlign: 'center', width: 80 };

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="table">
        <thead>
          <tr><th>MODULE</th><th style={center}>VIEW</th><th style={center}>EDIT</th></tr>
        </thead>
        <tbody>
          {modules.map((m) => {
            const p = value[m.key] || { view: false, edit: false };
            return (
              <tr key={m.key}>
                <td>
                  <b className="strong">{m.label}</b>
                  {m.hint && <small className="dim" style={{ display: 'block' }}>{m.hint}</small>}
                </td>
                <td style={center}><Checkbox aria-label={`${m.label} view`} checked={!!p.view} disabled={disabled} onChange={(e) => set(m.key, { view: e.target.checked })} /></td>
                <td style={center}><Checkbox aria-label={`${m.label} edit`} checked={!!p.edit} disabled={disabled} onChange={(e) => set(m.key, { edit: e.target.checked })} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}