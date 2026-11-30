import { useEffect, useState } from 'react';

// Value ko delay ke baad update karta hai (typing rukne ka intezaar)
export default function useDebounce(value, delay = 400) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}