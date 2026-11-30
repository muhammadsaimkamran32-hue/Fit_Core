const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';

export default function Avatar({ name, src, size = 38, className = '' }) {
  return (
    <span className={`avatar ${className}`} style={{ '--s': `${size}px` }} aria-hidden>
      {src ? <img src={src} alt="" /> : initials(name)}
    </span>
  );
}