// Units (Module 12): database hamesha metric (kg, cm, km) mein rehta hai.
// Sirf display aur input convert hote hain, data kabhi nahi badalta.
export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;
export const KM_PER_MI = 1.609344;

const FACTOR = { weight: KG_PER_LB, length: CM_PER_IN, distance: KM_PER_MI };
const KIND_BY_UNIT = { kg: 'weight', cm: 'length', km: 'distance' };

export const SYSTEMS = {
  metric: { key: 'metric', label: 'Metric', hint: 'kg · cm · km', weight: 'kg', length: 'cm', distance: 'km' },
  imperial: { key: 'imperial', label: 'Imperial', hint: 'lb · in · mi', weight: 'lb', length: 'in', distance: 'mi' },
};
export const DEFAULT_SYSTEM = 'metric';

export const hasValue = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
export const round = (n, digits = 1) => { const f = 10 ** digits; return Math.round((n + Number.EPSILON) * f) / f; };

// metric (database) => display
export function fromMetric(kind, value, system = DEFAULT_SYSTEM, digits = 1) {
  if (!hasValue(value)) return null;
  const n = Number(value);
  return round(system === 'imperial' ? n / FACTOR[kind] : n, digits);
}

// display (user ka input) => metric (database ke liye)
export function toMetric(kind, value, system = DEFAULT_SYSTEM, digits = 2) {
  if (!hasValue(value)) return null;
  const n = Number(value);
  return round(system === 'imperial' ? n * FACTOR[kind] : n, digits);
}

export const unitLabel = (kind, system = DEFAULT_SYSTEM) => (SYSTEMS[system] || SYSTEMS.metric)[kind];

export function formatValue(kind, value, system, digits = 1) {
  const v = fromMetric(kind, value, system, digits);
  return v === null ? '-' : `${v} ${unitLabel(kind, system)}`;
}

// Jab sirf unit string pata ho ('kg', 'cm', 'km'); '%' wagera jaisi units ko haath nahi lagata
export function displayByUnit(value, unit, system = DEFAULT_SYSTEM, digits = 1) {
  const kind = KIND_BY_UNIT[unit];
  if (!kind) return { value, unit };
  return { value: fromMetric(kind, value, system, digits), unit: unitLabel(kind, system) };
}
export const labelByUnit = (unit, system = DEFAULT_SYSTEM) => (KIND_BY_UNIT[unit] ? unitLabel(KIND_BY_UNIT[unit], system) : unit);
export const toMetricByUnit = (value, unit, system = DEFAULT_SYSTEM) => (KIND_BY_UNIT[unit] ? toMetric(KIND_BY_UNIT[unit], value, system) : Number(value));

// 178 (cm) => 5'10"
export function ftIn(cm) {
  if (!hasValue(cm)) return '';
  const total = Math.round(Number(cm) / CM_PER_IN);
  return `${Math.floor(total / 12)}'${total % 12}"`;
}