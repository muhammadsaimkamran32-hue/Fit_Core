import { motion } from 'framer-motion';
import { BENTO, LandImg } from './Hero';
import { Dumbbell, Apple, TrendingUp, LayoutDashboard, ChartColumn, AlarmClock, ArrowUpRight } from 'lucide-react';

const items = [
  [Dumbbell, 'Workout Routines', 'Create, edit and delete routines with exercise names, sets, reps, weights and notes. Organise them with categories and tags.', ''],
  [Apple, 'Nutrition Logging', 'Log breakfast, lunch, dinner and snacks with food items, quantities, calories and macronutrients for every day.', 'blue'],
  [TrendingUp, 'Progress Tracking', 'Record weight, body measurements and performance metrics such as run times and lifting weights, then watch the trend over time.', ''],
  [LayoutDashboard, 'Personal Dashboard', 'See your recent workouts, nutrition logs and progress in one place the moment you sign in.', 'blue'],
  [ChartColumn, 'Charts & Analytics', 'Lifting-weight progress, workout frequency, calorie intake and macro distribution shown as clear, interactive charts.', ''],
  [AlarmClock, 'Reminders & Alerts', 'Set reminders for workouts, meal times and fitness goals so you never skip the habits that matter.', 'blue'],
];

const reveal = (d = 0) => ({ initial: { opacity: 0, y: 34 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.6, delay: d } });

export default function FeaturesGrid() {
  return (
    <>
      <section id="features" className="l-sec">
        <div className="l-head">
          <span className="eyebrow">Features</span>
          <h2>Everything you need to stay on track</h2>
          <p className="muted">Record what you do, see what it means, and stay consistent with tools made for your daily routine.</p>
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
          {items.map(([Icon, t, d, tone], k) => (
            <motion.article key={t} className="card card-hover f-card" {...reveal((k % 3) * 0.08)}>
              <div className={`f-ic ${tone}`}><Icon size={20} /></div>
              <h3>{t}</h3>
              <p>{d}</p>
            </motion.article>
          ))}
        </div>
      </section>

      <section id="showcase" className="l-sec" style={{ paddingTop: 20 }}>
        <div className="l-head">
          <span className="eyebrow">Train your way</span>
          <h2>One app for every kind of training</h2>
          <p className="muted">Whether you lift, run, eat clean or recover, FitTrack keeps all of it in a single log.</p>
        </div>
        <div className="bento">
          {BENTO.map((b, k) => (
            <motion.article key={b.title} className={`bt bt${k + 1}`} {...reveal((k % 3) * 0.08)}>
              <LandImg src={b.src} alt={b.title} />
              <span className="bt-tag">{b.tag}</span>
              <span className="bt-go"><ArrowUpRight size={18} /></span>
              <div className="bt-body"><h3>{b.title}</h3><p>{b.text}</p></div>
            </motion.article>
          ))}
        </div>
      </section>
    </>
  );
}