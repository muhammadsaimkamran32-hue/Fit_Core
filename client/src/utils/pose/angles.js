// Pose math. Points = [{ x, y, v }] (x ko aspect ratio se scale kiya hua, v = visibility 0..1)
export const LM = { nose: 0, lSh: 11, rSh: 12, lEl: 13, rEl: 14, lWr: 15, rWr: 16, lHip: 23, rHip: 24, lKn: 25, rKn: 26, lAn: 27, rAn: 28 };
export const MIN_VIS = 0.5;

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp01 = (n) => Math.min(1, Math.max(0, n));
export const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) });
export const seen = (p) => !!p && p.v >= MIN_VIS;

// a-b-c ka angle b par (degrees, 0..180)
export function angle(a, b, c) {
  const abx = a.x - b.x, aby = a.y - b.y, cbx = c.x - b.x, cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const m = Math.hypot(abx, aby) * Math.hypot(cbx, cby);
  if (!m) return null;
  return (Math.acos(Math.min(1, Math.max(-1, dot / m))) * 180) / Math.PI;
}

// Dono side (left/right) ka angle; dono dikhein to average, ek dikhe to wahi, koi nahi to null
export function sideAngle(pts, l, r) {
  const one = (t) => (t.every((i) => seen(pts[i])) ? angle(pts[t[0]], pts[t[1]], pts[t[2]]) : null);
  const a = one(l), b = one(r);
  if (a != null && b != null) return { value: (a + b) / 2, left: a, right: b };
  const v = a ?? b;
  return v == null ? null : { value: v, left: a, right: b };
}

export const elbowAngle = (pts) => sideAngle(pts, [LM.lSh, LM.lEl, LM.lWr], [LM.rSh, LM.rEl, LM.rWr]);
export const kneeAngle = (pts) => sideAngle(pts, [LM.lHip, LM.lKn, LM.lAn], [LM.rHip, LM.rKn, LM.rAn]);
export const hipAngle = (pts) => sideAngle(pts, [LM.lSh, LM.lHip, LM.lKn], [LM.rSh, LM.rHip, LM.rKn]);

// Body ke bade hisse (shoulder / hip / ankle ka midpoint). Na dikhein to null.
export function body(pts) {
  const sh = seen(pts[LM.lSh]) && seen(pts[LM.rSh]) ? mid(pts[LM.lSh], pts[LM.rSh]) : null;
  const hip = seen(pts[LM.lHip]) && seen(pts[LM.rHip]) ? mid(pts[LM.lHip], pts[LM.rHip]) : null;
  const ank = seen(pts[LM.lAn]) && seen(pts[LM.rAn]) ? mid(pts[LM.lAn], pts[LM.rAn]) : null;
  return { sh, hip, ank };
}

// Jism zameen ke barabar (push-up / sit-up / bench) ya seedha khada
export function posture(pts) {
  const { sh, hip, ank } = body(pts);
  const end = ank || hip;
  if (!sh || !end) return null;
  const dx = Math.abs(end.x - sh.x), dy = Math.abs(end.y - sh.y);
  return { horizontal: dy < 0.6 * dx, vertical: dx < 0.6 * dy };
}