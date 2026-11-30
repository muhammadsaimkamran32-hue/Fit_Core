import { useState } from 'react';

// Image load na ho to hide ho jati hai (gradient background dikhta rahta hai)
export default function LandImg({ src, alt = '', eager = false, className = '', style }) {
  const [bad, setBad] = useState(false);
  if (bad) return null;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setBad(true)}
    />
  );
}