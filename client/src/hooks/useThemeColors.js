import { useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';

// CSS variables ko JS me padhta hai (recharts SVG ko actual colors chahiye); theme badalne par dobara padhta hai
export default function useThemeColors() {
  const { resolved } = useTheme();
  return useMemo(() => {
    const s = getComputedStyle(document.documentElement);
    const g = (n) => s.getPropertyValue(n).trim();
    return { primary: g('--primary'), primary2: g('--primary-2'), accent: g('--accent'), amber: g('--amber'), muted: g('--muted'), dim: g('--dim'), border: g('--border-soft'), success: g('--success') };
  }, [resolved]);
}