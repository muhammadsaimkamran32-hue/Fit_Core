import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { LandImg, CTA_IMG } from './Hero';

export default function CtaBanner() {
  return (
    <section className="l-sec" style={{ paddingTop: 0 }}>
      <div className="card cta-band cta-img">
        <LandImg src={CTA_IMG} className="cta-bg" />
        <h2 style={{ fontSize: 'clamp(26px,4vw,42px)', fontWeight: 800 }}>Start your fitness journey today</h2>
        <p className="muted">Create your free account and put your workouts, meals and progress in one place.</p>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          <Link className="btn btn-primary" to="/register">Create Free Account</Link>
          <Link className="btn btn-secondary" to="/login">Log In</Link>
        </div>
        <div className="cta-pts">
          {['Free account', 'PDF & CSV export', 'Works on every device'].map((t) => <span key={t}><Check size={14} />{t}</span>)}
        </div>
      </div>
    </section>
  );
}