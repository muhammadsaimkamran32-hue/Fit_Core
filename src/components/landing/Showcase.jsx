import { SHOWCASE } from '../../config/landingImages';
import LandImg from './LandImg';

export default function Showcase() {
  return (
    <section id="showcase" className="l-sec" style={{ paddingTop: 20 }}>
      <div className="l-head">
        <span className="eyebrow">Train your way</span>
        <h2>One app for every kind of training</h2>
        <p className="muted">Whether you lift, run, eat clean or recover, FitTrack keeps all of it in a single log.</p>
      </div>
      <div className="sc-grid">
        {SHOWCASE.map((s) => (
          <article key={s.title} className="sc-card">
            <LandImg src={s.src} alt={s.title} />
            <div className="sc-body">
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}