import { Monitor, Moon, Sun } from 'lucide-react';
import Card from '../ui/Card';
import { useTheme } from '../../context/ThemeContext';

const OPTIONS = [
  ['dark', 'Dark', Moon],
  ['light', 'Light', Sun],
  ['system', 'System', Monitor],
];

export default function ThemePicker() {
  const { theme, resolved, setTheme } = useTheme();
  return (
    <Card title="Appearance">
      <div className="seg" role="radiogroup" aria-label="Theme">
        {OPTIONS.map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={theme === key}
            className={theme === key ? 'on' : ''}
            onClick={() => theme !== key && setTheme(key)}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
          >
            <Icon size={16} />{label}
          </button>
        ))}
      </div>
      <p className="dim" style={{ fontSize: 12.5, marginTop: 12 }}>
        {theme === 'system' ? `Follows your device setting. Right now: ${resolved}.` : 'Saved to your account and used on every device.'}
      </p>
    </Card>
  );
}