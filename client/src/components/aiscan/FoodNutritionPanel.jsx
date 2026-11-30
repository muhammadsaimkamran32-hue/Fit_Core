import { motion } from 'framer-motion';
import { Flame, Dumbbell, Info, Check, Database } from 'lucide-react';
import { group, item } from './ScanShell';
import { Num } from '../../hooks/useCountUp';

// Sirf asli data: calories, protein, aur protein ka calories mein hissa. Insights numbers se rule-based nikalti hain (koi banawati claim nahi).
export default function FoodNutritionPanel({ totals, items }) {
  const { kcal, protein } = totals;
  const pShare = kcal > 0 ? Math.min(100, Math.round(((protein * 4) / kcal) * 100)) : 0;
  const dayShare = Math.round((kcal / 2000) * 100);
  const estimated = items.some((i) => !i.verified);

  const tips = [];
  if (protein >= 25) tips.push(['ok', `Good protein source: ${protein} g in this portion.`]);
  else if (protein >= 10) tips.push(['ok', `Moderate protein: ${protein} g in this portion.`]);
  else tips.push(['info', `Low in protein: ${protein} g in this portion.`]);
  if (kcal > 0 && pShare >= 25) tips.push(['ok', `Protein gives about ${pShare}% of the calories, a protein-rich choice.`]);
  tips.push([kcal >= 800 ? 'info' : 'ok', `About ${dayShare}% of a typical 2,000 kcal day${kcal >= 800 ? ', a calorie-dense meal.' : '.'}`]);
  if (estimated) tips.push(['info', 'Some values are AI estimates. Check them before saving.']);
  else tips.push(['ok', 'All values matched from a nutrition database.']);

  return (
    <motion.div className="fx-panel" variants={item}>
      <div className="fx-panel-head"><h4>Nutrition summary</h4><span className="fx-src"><Database size={13} /> {estimated ? 'Partly estimated' : 'Database matched'}</span></div>
      <div className="fx-nutri">
        <motion.ul className="fx-rows" variants={group}>
          <motion.li variants={item}><span><i className="c1"><Flame size={15} /></i>Calories</span><b><Num value={kcal} delay={300} /> <small>kcal</small></b></motion.li>
          <motion.li variants={item}><span><i className="c2"><Dumbbell size={15} /></i>Protein</span><b><Num value={protein} decimals={protein % 1 ? 1 : 0} delay={380} /> <small>g</small></b></motion.li>
          <motion.li variants={item}><span><i className="c3"><Info size={15} /></i>Protein share</span><b><Num value={pShare} delay={460} /><small>% of kcal</small></b></motion.li>
        </motion.ul>
        <div className="an-donut" aria-label={`${pShare}% of calories from protein`}>
          <svg viewBox="0 0 132 132" aria-hidden="true">
            <circle className="bg" cx="66" cy="66" r="54" />
            <motion.circle className="o" cx="66" cy="66" r="54" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, delay: 0.3, ease: 'easeOut' }} />
            <motion.circle className="p" cx="66" cy="66" r="54" initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(0.001, pShare / 100) }} transition={{ duration: 1.2, delay: 0.5, ease: 'easeOut' }} />
          </svg>
          <div><b><Num value={kcal} delay={300} /></b><small>kcal</small></div>
        </div>
      </div>
      <div className="fx-legend"><span><i className="p" />Protein {pShare}%</span><span><i className="o" />Other (carbs, fat) {100 - pShare}%</span></div>
      <div className="an-day"><span>Daily calories</span><div className="an-daybar"><motion.i initial={{ width: 0 }} animate={{ width: `${Math.min(100, dayShare)}%` }} transition={{ duration: 1, delay: 0.5, ease: 'easeOut' }} /></div><b>{dayShare}%</b></div>
      <div className="fx-insights">
        <h4>Key insights</h4>
        <motion.ul variants={{ hidden: {}, show: { transition: { staggerChildren: 0.1, delayChildren: 0.5 } } }}>
          {tips.map(([k, t]) => (
            <motion.li key={t} className={k} variants={item}>
              {k === 'ok' ? <motion.span className="an-tick" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 16, delay: 0.7 }}><Check size={12} strokeWidth={3} /></motion.span> : <Info size={14} />}
              <span>{t}</span>
            </motion.li>
          ))}
        </motion.ul>
        <small className="fx-note">AI scans save calories and protein. Carbs and fat are not tracked here.</small>
      </div>
    </motion.div>
  );
}