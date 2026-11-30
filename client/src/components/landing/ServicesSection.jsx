import { Link } from 'react-router-dom';
import { Search, FileText, Bell, SlidersHorizontal } from 'lucide-react';

const items = [
  [Search, 'Search & Filtering', 'Find workouts, nutrition entries and other users fast, then narrow results with filters.'],
  [FileText, 'Reports & Export', 'Generate fitness progress and nutrition reports and export them as PDF or CSV.'],
  [Bell, 'Activity Notifications', 'Get notified when you complete a workout or reach a goal.'],
  [SlidersHorizontal, 'Preferences & Support', 'Choose your units and theme, control notifications, and contact support any time.'],
];

export default function ServicesSection() {
  return (
    <section id="services" className="l-sec l-two">
      <div className="stack" style={{ gap: 16 }}>
        <span className="eyebrow">Services</span>
        <h2 className="l-big">More than a logbook</h2>
        <p className="muted" style={{ lineHeight: 1.7 }}>FitTrack looks after the details around your training, from finding past entries to sharing a report with your coach or doctor.</p>
        <Link className="btn btn-primary" to="/register" style={{ alignSelf: 'flex-start' }}>Create Your Account</Link>
      </div>
      <div className="stack">
        {items.map(([Icon, t, d]) => (
          <div className="card row" key={t} style={{ alignItems: 'flex-start', gap: 14 }}>
            <div className="f-ic"><Icon size={19} /></div>
            <div><h3 style={{ fontSize: 14 }}>{t}</h3><p className="muted" style={{ fontSize: 12.5, marginTop: 4, lineHeight: 1.55 }}>{d}</p></div>
          </div>
        ))}
      </div>
    </section>
  );
}