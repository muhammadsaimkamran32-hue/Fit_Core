// Coach ka "living orb": chat ki halat (idle / thinking / listening / happy) isi ke zariye nazar aati hai.
// state: idle | thinking | listening | happy | still (purane messages ke avatar: bina animation)
export default function CoachOrb({ size = 40, state = 'idle', className = '' }) {
  return (
    <span className={`orb ${className}`} data-state={state} style={{ '--s': `${size}px` }} aria-hidden="true">
      <i className="orb-ring" />
      <i className="orb-core" />
      <svg className="orb-ecg" viewBox="0 0 48 24" fill="none">
        <path d="M2 13H12L16 5L21 20L26 9L29 13H46" pathLength="1" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}