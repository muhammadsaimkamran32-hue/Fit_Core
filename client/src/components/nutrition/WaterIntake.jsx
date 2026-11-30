import { Minus, Plus } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';

// ---------- Settings ----------
const GLASS_ML = 250; // 1 glass = 250 ml (chaho to badal do)

// ---------- Water drop ki awaz (Web Audio, koi audio file nahi chahiye) ----------
let audioCtx;
const playDrop = () => {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;
    [0, 0.16].forEach((delay, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const f0 = i === 0 ? 500 : 380;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, t + delay);
      osc.frequency.exponentialRampToValueAtTime(f0 * 2.6, t + delay + 0.09);
      gain.gain.setValueAtTime(0.0001, t + delay);
      gain.gain.exponentialRampToValueAtTime(i === 0 ? 0.35 : 0.2, t + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.18);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t + delay);
      osc.stop(t + delay + 0.2);
    });
  } catch {
    // sound fail ho to bhi app normal chalti rahe
  }
};

// ---------- Rang ----------
const OUTLINE_OFF = 'rgba(148,163,184,0.5)';
const OUTLINE_ON = '#7dd3fc';

// ---------- CSS (wave animation) ----------
const CSS = `
.wi-wave{animation:wi-slide 2.6s linear infinite}
.wi-wave.back{animation-duration:4.2s;animation-direction:reverse}
@keyframes wi-slide{to{transform:translateX(var(--p))}}
@media (prefers-reduced-motion:reduce){.wi-wave{animation:none}}
`;

// Shared gradients (ek baar define, sab use karein)
const Defs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <defs>
      <linearGradient id="wi-water" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#7dd3fc" />
        <stop offset="45%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#0369a1" />
      </linearGradient>
      <linearGradient id="wi-water-back" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#bae6fd" />
        <stop offset="100%" stopColor="#0ea5e9" />
      </linearGradient>
    </defs>
  </svg>
);

// Sine-jaisi wave ka path (period p, amplitude a), neeche tak bhara hua
const wavePath = (width, p, a) => {
  let d = `M0 ${a} Q${p / 4} 0 ${p / 2} ${a}`;
  for (let x = p; x <= width; x += p / 2) d += ` T${x} ${a}`;
  return `${d} V400 H0 Z`;
};

// Do wave layers (peechhe halki, aage gehri) jo level tak uthti hain
function WaterLayer({ offset, width, period, amp }) {
  const d = wavePath(width, period, amp);
  const vars = { '--p': `-${period}px` };
  return (
    <g style={{ transform: `translateY(${offset}px)`, transition: 'transform .7s cubic-bezier(.4,0,.2,1)' }}>
      <g className="wi-wave back" style={vars}><path d={d} fill="url(#wi-water-back)" opacity="0.55" /></g>
      <g className="wi-wave" style={vars}><path d={d} fill="url(#wi-water)" /></g>
    </g>
  );
}

// ---------- Glass: bhara hua ya khali ----------
const GLASS_PATH = 'M6 6 L30 6 L27 40 Q26.8 43 24 43 H12 Q9.2 43 9 40 Z';

function Glass({ index, on }) {
  const clipId = `wi-glass-clip-${index}`;
  const stroke = on ? OUTLINE_ON : OUTLINE_OFF;
  return (
    <svg width="20" height="26" viewBox="0 0 36 46" style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <clipPath id={clipId}><path d={GLASS_PATH} /></clipPath>
      </defs>
      <path d={GLASS_PATH} fill="rgba(255,255,255,0.05)" />
      <g clipPath={`url(#${clipId})`}>
        <WaterLayer offset={on ? 14 : 50} width={80} period={18} amp={1.3} />
      </g>
      <path d={GLASS_PATH} fill="none" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" style={{ transition: 'stroke .3s' }} />
      <ellipse cx="18" cy="6" rx="12" ry="2.2" fill="none" stroke={stroke} strokeWidth="1.2" style={{ transition: 'stroke .3s' }} />
      <path d="M10.5 12 L12 36" stroke="rgba(255,255,255,0.4)" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M26 13 L25.2 30" stroke="rgba(255,255,255,0.16)" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

// ---------- Insani jism (paani se bharta hai) ----------
// Aadha jism (left side); doosra aadha mirror hota hai
const HALF_OUTLINE =
  'M35.5 22 L35.5 29 C30 30 22 31 18 37 C15 42 14 52 12.5 64 L9 88 Q7.5 95 10.5 96.5 Q14 98 14.8 92 ' +
  'L19 68 C19.5 60 20 52 22 45 C23 56 25.5 66 26 78 C23.5 90 24.5 108 27 124 C27.5 134 27 146 28 160 ' +
  'L28.5 172 Q28 177 21 177.5 H36.5 Q38.5 177.5 38.5 173 C38.5 160 38 145 38.5 132 C39 120 39.5 110 40 100';
const HALF_FILL = `${HALF_OUTLINE} L40 22 Z`;
const MIRROR = 'translate(80 0) scale(-1 1)';

function Body({ pct }) {
  const H = 178;
  const offset = (H + 6) * (1 - pct) - 6; // 100% par poora upar tak
  const stroke = pct > 0 ? OUTLINE_ON : OUTLINE_OFF;
  return (
    <svg width="44" height="99" viewBox="0 0 80 180" style={{ flex: '0 0 auto', overflow: 'visible' }} aria-hidden="true">
      <defs>
        <clipPath id="wi-body-clip">
          <path d={HALF_FILL} />
          <path d={HALF_FILL} transform={MIRROR} />
          <ellipse cx="40" cy="13" rx="9" ry="10.5" />
        </clipPath>
      </defs>
      <g fill="rgba(148,163,184,0.10)">
        <path d={HALF_FILL} />
        <path d={HALF_FILL} transform={MIRROR} />
        <ellipse cx="40" cy="13" rx="9" ry="10.5" />
      </g>
      <g clipPath="url(#wi-body-clip)">
        <WaterLayer offset={offset} width={160} period={40} amp={2.5} />
      </g>
      <g fill="none" stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" style={{ transition: 'stroke .3s' }}>
        <path d={HALF_OUTLINE} />
        <path d={HALF_OUTLINE} transform={MIRROR} />
        <ellipse cx="40" cy="13" rx="9" ry="10.5" />
      </g>
    </svg>
  );
}

// ---------- Hydration status ----------
const status = (pct) => {
  if (pct >= 1) return { label: 'Well hydrated', color: '#34d399', tip: "You've reached today's hydration goal. Great job." };
  if (pct >= 0.5) return { label: 'Good', color: '#7dd3fc', tip: "You're past halfway. Keep sipping through the day." };
  if (pct > 0) return { label: 'Low', color: '#fbbf24', tip: 'Intake is low so far. Have a glass of water now.' };
  return { label: 'Not started', color: '#f87171', tip: 'Start your day with a glass of water.' };
};

const fmtMl = (ml) => {
  if (ml < 1000) return `${ml} ml`;
  const l = (ml / 1000).toFixed(2).replace(/\.?0+$/, '');
  return `${l} L`;
};

export default function WaterIntake({ glasses, goal, busy, onChange }) {
  const slots = Math.max(goal, glasses);
  const pct = goal > 0 ? Math.min(glasses / goal, 1) : 0;
  const st = status(pct);
  const left = Math.max(goal - glasses, 0);
  const atGoal = glasses >= goal;

  return (
    <Card title="Water Intake" action={<b style={{ color: 'var(--accent)', fontSize: 12.5 }}>{glasses} of {goal} glasses</b>}>
      <style>{CSS}</style>
      <Defs />

      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }} aria-label={`${glasses} of ${goal} glasses`}>
        <Body pct={pct} />

        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>
            {fmtMl(glasses * GLASS_ML)}
            <span style={{ fontSize: 12, fontWeight: 500, opacity: 0.65 }}> / {fmtMl(goal * GLASS_ML)}</span>
          </div>

          <div style={{ height: 5, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
            <div style={{ width: `${Math.round(pct * 100)}%`, height: '100%', borderRadius: 999, background: 'linear-gradient(90deg, #38bdf8, #0ea5e9)', transition: 'width .6s ease' }} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, color: st.color, border: `1px solid ${st.color}`, whiteSpace: 'nowrap' }}>
              {st.label} · {Math.round(pct * 100)}%
            </span>
            <span style={{ fontSize: 11.5, opacity: 0.65, whiteSpace: 'nowrap' }}>{atGoal ? 'Goal reached' : `${left * GLASS_ML} ml to go`}</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {Array.from({ length: slots }).map((_, i) => <Glass key={i} index={i} on={i < glasses} />)}
          </div>
        </div>
      </div>

      <div className="row" style={{ marginTop: 10 }}>
        <Button
          variant="secondary"
          icon={Plus}
          className="grow"
          disabled={busy || atGoal}
          onClick={() => { playDrop(); onChange(glasses + 1); }}
        >
          {atGoal ? 'Goal reached' : 'Add Glass'}
        </Button>
        <button className="btn-icon" style={{ width: 44, minHeight: 44 }} disabled={busy || glasses <= 0} onClick={() => onChange(glasses - 1)} aria-label="Remove a glass"><Minus size={16} /></button>
      </div>
    </Card>
  );
}