import { motion } from 'framer-motion';
import { Check, Flame, Dumbbell, ShieldCheck, TriangleAlert } from 'lucide-react';
import { ConfidenceRing } from './ConfidenceBadge';
import { group, item } from './ScanShell';
import { Num } from '../../hooks/useCountUp';

const SRC = { catalogue: 'Your catalogue', usda: 'USDA verified', ai_estimate: 'AI estimate' };
const SCALES = [0.5, 1, 1.5, 2];

// Pehchana hua khana: photo + naam + asli numbers (calories, protein), portion chips, aur tick karne wali items ki list
export default function FoodResultCard({ shot, result, selected, onToggle, scale, onScale, totals, lead }) {
  const uncertain = result.status === 'uncertain';
  const chosen = result.items.filter((_, i) => selected.has(i));
  const title = chosen.length > 1 ? chosen.map((c) => c.name).join(' + ') : (lead?.name || 'Food');
  const verified = chosen.length > 0 && chosen.every((c) => c.verified);
  const dec = totals.protein % 1 ? 1 : 0;
  return (
    <motion.div className="fx-left" variants={group}>
      <motion.div className="fx-hero" variants={item}>
        {shot && <motion.img src={shot} alt="Scanned food" initial={{ scale: 1.18 }} animate={{ scale: 1 }} transition={{ duration: 6, ease: 'easeOut' }} />}
        <div className="fx-shade" />
        <motion.span className={`fx-badge ${uncertain ? 'warn' : ''}`} initial={{ scale: 0, rotate: -14 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 17, delay: 0.45 }}>
          {uncertain ? <TriangleAlert size={14} /> : <Check size={14} strokeWidth={3} />}{uncertain ? 'Please verify' : 'Analysis Complete!'}
        </motion.span>
        <div className="fx-hero-info">
          <motion.h3 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.45 }}>{title}</motion.h3>
          <motion.span className="fx-sub" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>{verified ? <><ShieldCheck size={14} /> Matched with a nutrition database</> : 'Includes AI-estimated values'}</motion.span>
        </div>
      </motion.div>

      <motion.div className="fx-tiles" variants={group}>
        <motion.div variants={item} whileHover={{ y: -4 }}><Flame size={16} /><b><Num value={totals.kcal} delay={350} /></b><small>Calories</small></motion.div>
        <motion.div variants={item} whileHover={{ y: -4 }}><Dumbbell size={16} /><b><Num value={totals.protein} decimals={dec} delay={450} /><em>g</em></b><small>Protein</small></motion.div>
        <motion.div className="conf" variants={item} whileHover={{ y: -4 }}>{lead ? <ConfidenceRing value={lead.confidence} size={46} /> : null}<small>Confidence</small></motion.div>
      </motion.div>

      <motion.div className="fx-portion" variants={item}>
        <span>Portion size</span>
        <div className="an-chips" role="group" aria-label="Portion size">
          {SCALES.map((s) => (
            <button type="button" key={s} className={`an-chip ${scale === s ? 'on' : ''}`} onClick={() => onScale(s)}>
              {scale === s && <motion.span layoutId="portion-pill" className="an-pill" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
              <span>{s}×</span>
            </button>
          ))}
        </div>
      </motion.div>

      <motion.div className="fr-items" variants={group}>
        {result.items.map((it, i) => {
          const on = selected.has(i);
          return (
            <motion.label key={`${it.name}-${i}`} variants={item} whileHover={{ x: 4 }} whileTap={{ scale: 0.985 }} className={`fr-item ${on ? 'on' : ''}`} title={it.sourceLabel}>
              <input type="checkbox" checked={on} onChange={() => onToggle(i)} />
              <span className="fr-check"><Check size={14} strokeWidth={3} /></span>
              <span className="fr-body">
                <b>{it.name}</b>
                <span className="fr-bar"><motion.i initial={{ width: 0 }} animate={{ width: `${it.confidence}%` }} transition={{ duration: 0.9, delay: 0.5 + i * 0.08, ease: 'easeOut' }} /></span>
                <span className="fr-meta">
                  <em className={it.verified ? 'src ok' : 'src est'}>{SRC[it.source] || it.sourceLabel}</em>
                  <em>{it.portionLabel}</em>
                </span>
              </span>
              <span className="fr-nums"><b>{it.kcal}</b><small>kcal</small><b className="p">{it.protein}</b><small>g protein</small></span>
            </motion.label>
          );
        })}
      </motion.div>
    </motion.div>
  );
}