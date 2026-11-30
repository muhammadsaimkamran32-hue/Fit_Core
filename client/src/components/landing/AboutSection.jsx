import { LandImg, ABOUT_IMG } from './Hero';
import { Check, ShieldCheck, Lock, Smartphone, Zap } from 'lucide-react';

const points = ['Record and monitor fitness activity in one platform', 'Create and manage your own workout routines', 'Log daily food intake, calories and macros', 'Track weight, measurements and performance over time'];
const cards = [
  [ShieldCheck, 'Secure by design', 'Passwords and personal data are protected in storage and in transit.'],
  [Lock, 'Private and in your control', 'You only see your own data, and you decide what you share.'],
  [Smartphone, 'Works on every screen', 'Responsive on phones, tablets and desktops, in Chrome, Firefox, Safari and Edge.'],
  [Zap, 'Fast and accessible', 'Designed to respond quickly and to follow accessibility standards such as WCAG.'],
];

export default function AboutSection() {
  return (
    <section id="about" className="l-sec l-two">
      <div className="stack" style={{ gap: 16 }}>
        <span className="eyebrow">About FitTrack</span>
        <h2 className="l-big">Built to make fitness simple to follow</h2>
        <p className="muted" style={{ lineHeight: 1.7 }}>
          As more people use smartphones and digital tools to manage their health, many still lack one convenient place to record training, food and progress. FitTrack was created to bring all three together.
        </p>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }} className="stack">
          {points.map((p) => (
            <li key={p} className="row" style={{ alignItems: 'flex-start' }}>
              <Check size={17} style={{ color: 'var(--primary)', marginTop: 3, flexShrink: 0 }} />
              <span className="muted">{p}</span>
            </li>
          ))}
        </ul>
        <div className="chips" style={{ justifyContent: 'flex-start' }}>{['MongoDB', 'Express.js', 'React.js', 'Node.js'].map((c) => <span className="chip" key={c}>{c}</span>)}</div>
      </div>
      <div className="stack">
        <figure className="about-photo">
          <LandImg src={ABOUT_IMG} alt="Training session" />
          <figcaption className="about-badge"><ShieldCheck size={16} /> Your data stays yours</figcaption>
        </figure>
        {cards.map(([Icon, t, d]) => (
          <div className="card row" key={t} style={{ alignItems: 'flex-start', gap: 14 }}>
            <div className="f-ic blue"><Icon size={19} /></div>
            <div><h3 style={{ fontSize: 14 }}>{t}</h3><p className="muted" style={{ fontSize: 12.5, marginTop: 4, lineHeight: 1.55 }}>{d}</p></div>
          </div>
        ))}
      </div>
    </section>
  );
}