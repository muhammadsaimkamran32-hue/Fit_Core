// Har exercise ka rule: signal (ek number jo rep ke saath upar neeche hota hai) + gate (kya jism sahi posture mein hai).
// restAt = shuruaati/aakhri position, activeAt = rep ki doosri extreme position.
// Misaal: curl mein signal = elbow angle, rest = 150 (haath seedha), active = 65 (haath mura hua).
import { LM, angle, body, clamp01, dist, elbowAngle, hipAngle, kneeAngle, posture, seen } from './angles';

const avg = (a, b) => (a + b) / 2;
const wristsMidY = (p) => (seen(p[LM.lWr]) && seen(p[LM.rWr]) ? avg(p[LM.lWr].y, p[LM.rWr].y) : seen(p[LM.lWr]) ? p[LM.lWr].y : seen(p[LM.rWr]) ? p[LM.rWr].y : null);
const torsoLen = (p) => { const { sh, hip } = body(p); return sh && hip ? dist(sh, hip) : null; };
// Dono ankle ka faasla, taangon ki lambai ke muqable
const stanceRatio = (p) => {
  const { hip, ank } = body(p);
  if (!hip || !ank) return null;
  const leg = Math.abs(ank.y - hip.y);
  return leg ? Math.abs(p[LM.lAn].x - p[LM.rAn].x) / leg : null;
};
const upperArmVertical = (p) => {
  // kandhe se kohni tak ka hissa seedha neeche hona chahiye (curl ke liye)
  const res = [[LM.lSh, LM.lEl], [LM.rSh, LM.rEl]].filter(([s, e]) => seen(p[s]) && seen(p[e])).map(([s, e]) => {
    const dx = Math.abs(p[e].x - p[s].x), dy = p[e].y - p[s].y;
    return dy > 0 && dx < 0.84 * dy; // ~40 degree se kam jhuka
  });
  return res.length > 0 && res.every(Boolean);
};

export const EXERCISES = {
  pushup: {
    id: 'pushup', label: 'Push-ups', kind: 'strength', restAt: 155, activeAt: 100, minRepMs: 600,
    signal: (p) => elbowAngle(p)?.value ?? null,
    gate: (p) => {
      const po = posture(p), k = kneeAngle(p), w = wristsMidY(p), { sh } = body(p);
      return !!po?.horizontal && (k == null || k.value > 140) && w != null && sh && w >= sh.y - 0.03; // haath kandhon ke neeche / barabar
    },
  },
  squat: {
    id: 'squat', label: 'Squats', kind: 'strength', restAt: 160, activeAt: 120, minRepMs: 800,
    signal: (p) => kneeAngle(p)?.value ?? null,
    gate: (p) => { const po = posture(p), s = stanceRatio(p); return !!po?.vertical && s != null && s < 0.42; },
  },
  lunge: {
    id: 'lunge', label: 'Lunges', kind: 'strength', restAt: 155, activeAt: 115, minRepMs: 900,
    signal: (p) => { const k = kneeAngle(p); return k ? Math.min(k.left ?? 999, k.right ?? 999) : null; },
    gate: (p) => { const po = posture(p), s = stanceRatio(p); return !!po?.vertical && s != null && s > 0.45; }, // paon aage peechhe
  },
  jumping_jack: {
    id: 'jumping_jack', label: 'Jumping Jacks', kind: 'cardio', restAt: 0.2, activeAt: 0.6, minRepMs: 450,
    signal: (p) => {
      const { sh, hip, ank } = body(p), w = wristsMidY(p), t = torsoLen(p);
      if (!sh || !hip || !ank || w == null || !t) return null;
      const shoulderW = Math.abs(p[LM.lSh].x - p[LM.rSh].x) || 1e-6;
      const arms = clamp01((sh.y - w) / t / 1.2); //                            haath kandhon se upar
      const legs = clamp01((Math.abs(p[LM.lAn].x - p[LM.rAn].x) / shoulderW - 1) / 0.8); // paon khule
      return Math.min(arms, legs);
    },
    gate: (p) => !!posture(p)?.vertical,
  },
  situp: {
    id: 'situp', label: 'Sit-ups', kind: 'strength', restAt: 115, activeAt: 80, minRepMs: 900,
    signal: (p) => hipAngle(p)?.value ?? null,
    gate: (p) => {
      const { hip, ank } = body(p), k = kneeAngle(p), t = torsoLen(p);
      return !!hip && !!ank && !!t && Math.abs(ank.y - hip.y) < 0.9 * t && (k == null || k.value < 145); // lete hue, ghutne mudhe
    },
  },
  bicep_curl: {
    id: 'bicep_curl', label: 'Bicep Curls (dumbbell / barbell)', kind: 'strength', restAt: 150, activeAt: 65, minRepMs: 700,
    signal: (p) => elbowAngle(p)?.value ?? null,
    gate: (p) => { const po = posture(p); return !!po?.vertical && upperArmVertical(p); },
  },
  shoulder_press: {
    id: 'shoulder_press', label: 'Shoulder / Overhead Press', kind: 'strength', restAt: 105, activeAt: 155, minRepMs: 800,
    signal: (p) => elbowAngle(p)?.value ?? null,
    gate: (p) => {
      const po = posture(p);
      const ok = [[LM.lEl, LM.lWr], [LM.rEl, LM.rWr]].filter(([e, w]) => seen(p[e]) && seen(p[w])).map(([e, w]) => p[w].y < p[e].y);
      return !!po?.vertical && ok.length > 0 && ok.every(Boolean); // kalai kohni se upar
    },
    activeOk: (p) => { const w = wristsMidY(p); return w != null && seen(p[LM.nose]) && w < p[LM.nose].y; }, // top par haath sir se upar
  },
  bench_press: {
    id: 'bench_press', label: 'Bench Press', kind: 'strength', restAt: 100, activeAt: 155, minRepMs: 900,
    signal: (p) => elbowAngle(p)?.value ?? null,
    gate: (p) => { const po = posture(p), w = wristsMidY(p), { sh } = body(p); return !!po?.horizontal && w != null && !!sh && w < sh.y - 0.02; }, // lete, haath upar dhakel rahe
  },
};

export const EXERCISE_LIST = Object.values(EXERCISES);
export const SUPPORTED_TEXT = EXERCISE_LIST.map((e) => e.label).join(', ');