import { useCallback, useEffect, useRef, useState } from 'react';

// fn() promise return kare; deps badlein to dobara fetch. Purana (stale) response ignore hota hai.
// 'coach:changed' event (chatbot ne kuch add/undo kiya) aane par data chupke se dobara aata hai (spinner nahi).
export default function useFetch(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const seq = useRef(0);

  const run = useCallback((silent = false) => {
    const id = ++seq.current;
    if (!silent) setState((s) => ({ ...s, loading: true, error: '' }));
    fn()
      .then((data) => id === seq.current && setState({ data, loading: false, error: '' }))
      .catch((e) => id === seq.current && setState((s) => ({ ...s, loading: false, error: silent ? s.error : e.message })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => { run(); }, [run]);

  useEffect(() => {
    const onChanged = () => run(true);
    window.addEventListener('coach:changed', onChanged);
    return () => window.removeEventListener('coach:changed', onChanged);
  }, [run]);

  // reload() pehle ki tarah spinner ke saath chalta hai (onClick se pass hone par event argument ko ignore karta hai)
  return { ...state, reload: () => run(false), setData: (data) => setState((s) => ({ ...s, data })) };
}