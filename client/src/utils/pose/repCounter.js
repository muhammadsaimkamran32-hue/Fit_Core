// Rep counting: rest -> active -> rest ek mukammal rep hai. Aadhi rep ya jitter count nahi hoti.
import { EXERCISES } from './exercises';

const SMOOTH = 0.45; //      signal smoothing (EMA)
const GATE_WINDOW = 10; //   posture check pichhle 10 frames ka majority
const GATE_LOST_FRAMES = 25; // itne frames posture na mile to state reset

export function createCounter(def) {
  const dir = Math.sign(def.restAt - def.activeAt); // +1: rest wali position ka number bada hai
  const atRest = (s) => (dir > 0 ? s >= def.restAt : s <= def.restAt);
  const atActive = (s) => (dir > 0 ? s <= def.activeAt : s >= def.activeAt);
  let st = { phase: 'unknown', smooth: null, count: 0, activeSince: 0, lastRepAt: -1e9, gateHist: [], gateLost: 0, activeOkSeen: !def.activeOk };

  const gateOk = (pts) => {
    st.gateHist.push(!!def.gate(pts));
    if (st.gateHist.length > GATE_WINDOW) st.gateHist.shift();
    return st.gateHist.filter(Boolean).length >= Math.ceil(st.gateHist.length * 0.6);
  };

  return {
    def,
    get count() { return st.count; },
    get phase() { return st.phase; },
    reset() { st = { phase: 'unknown', smooth: null, count: 0, activeSince: 0, lastRepAt: -1e9, gateHist: [], gateLost: 0, activeOkSeen: !def.activeOk }; },
    // pts = landmarks, t = ms timestamp. Return: { rep, gate, value }
    feed(pts, t) {
      const gate = gateOk(pts);
      if (!gate) {
        if (++st.gateLost > GATE_LOST_FRAMES) { st.phase = 'unknown'; st.smooth = null; }
        return { rep: false, gate: false, value: st.smooth };
      }
      st.gateLost = 0;
      const raw = def.signal(pts);
      if (raw == null || Number.isNaN(raw)) return { rep: false, gate: true, value: st.smooth };
      st.smooth = st.smooth == null ? raw : st.smooth + SMOOTH * (raw - st.smooth);
      const s = st.smooth;
      let rep = false;

      if (st.phase === 'unknown') {
        if (atRest(s)) st.phase = 'rest'; // pehle shuruaati position dekhni zaroori hai
      } else if (st.phase === 'rest') {
        if (atActive(s)) { st.phase = 'active'; st.activeSince = t; st.activeOkSeen = !def.activeOk || def.activeOk(pts); }
      } else if (st.phase === 'active') {
        if (def.activeOk && !st.activeOkSeen && def.activeOk(pts)) st.activeOkSeen = true;
        if (atRest(s)) {
          const longEnough = t - st.activeSince >= def.minRepMs * 0.5 && t - st.lastRepAt >= def.minRepMs;
          if (longEnough && st.activeOkSeen) { st.count += 1; st.lastRepAt = t; rep = true; }
          st.phase = 'rest';
        }
      }
      return { rep, gate: true, value: s };
    },
  };
}

// Auto mode mein saari exercises ke counters saath chalte hain. Pehle 2 reps jis exercise ki
// poori hon (aur doosri exercises se aage hon) wahi "lock" hoti hai. Lock se pehle kuch claim nahi hota.
const LOCK_REPS = 2;

export function createDetector(mode = 'auto') {
  const ids = mode === 'auto' ? Object.keys(EXERCISES) : [mode];
  const counters = Object.fromEntries(ids.map((id) => [id, createCounter(EXERCISES[id])]));
  let locked = mode === 'auto' ? null : mode;

  const scores = () => Object.fromEntries(ids.map((id) => [id, counters[id].count]));
  return {
    mode,
    get locked() { return locked; },
    get count() { return locked ? counters[locked].count : 0; },
    scores,
    feed(pts, t) {
      let rep = false;
      for (const id of locked ? [locked] : ids) rep = counters[id].feed(pts, t).rep || rep;
      if (!locked && rep) {
        const sc = Object.entries(scores()).sort((a, b) => b[1] - a[1]);
        const [bestId, best] = sc[0];
        const second = sc[1]?.[1] ?? 0;
        if (best >= LOCK_REPS && best > second) {
          locked = bestId;
          for (const id of ids) if (id !== bestId) counters[id].reset(); // doosri exercises ke ghalat counts hata do
        }
      }
      return { rep, locked, count: this.count };
    },
  };
}