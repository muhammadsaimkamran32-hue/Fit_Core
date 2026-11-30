import { Link } from 'react-router-dom';
import { Activity } from 'lucide-react';

// variant user => FitTrack, admin => FITCORE Owner Console
export default function Brand({ variant = 'user', to = '/' }) {
  if (variant === 'admin') {
    return (
      <Link to={to} className="brand" aria-label="FITCORE Owner Console">
        <svg width="40" height="40" viewBox="0 0 48 48" aria-hidden>
          <path d="M24 44C10 33 5 26 5 18.5 5 12.7 9.4 8.5 15 8.5c3.8 0 7 2 9 5.2 2-3.2 5.2-5.2 9-5.2 5.6 0 10 4.2 10 10 0 7.5-5 14.5-19 25.5z" fill="#2ee59d" />
          <rect x="14" y="21" width="20" height="4" rx="2" fill="#0a1a12" />
          <rect x="12" y="17" width="4" height="12" rx="1.5" fill="#0a1a12" />
          <rect x="32" y="17" width="4" height="12" rx="1.5" fill="#0a1a12" />
        </svg>
        <span><span className="brand-name">FITCORE</span><br /><span className="brand-sub">OWNER CONSOLE</span></span>
      </Link>
    );
  }
  return (
    <Link to={to} className="brand" aria-label="FitTrack home">
      <span className="brand-mark"><Activity size={22} strokeWidth={2.6} /></span>
      <span className="brand-name">FitTrack</span>
    </Link>
  );
}