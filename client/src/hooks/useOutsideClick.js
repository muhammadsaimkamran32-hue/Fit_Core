import { useEffect } from 'react';

// Dropdown ke bahar click ya Esc dabane par band karne ke liye
export default function useOutsideClick(ref, handler, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const on = (e) => { if (ref.current && !ref.current.contains(e.target)) handler(); };
    const esc = (e) => e.key === 'Escape' && handler();
    document.addEventListener('mousedown', on);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', on); document.removeEventListener('keydown', esc); };
  }, [ref, handler, active]);
}