import { useMemo } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import {
  SYSTEMS, DEFAULT_SYSTEM, fromMetric, toMetric, formatValue, displayByUnit, labelByUnit, toMetricByUnit, ftIn,
} from '../utils/units';

// Use: const u = useUnits();  u.w(72.4) => 159.6 (imperial),  u.wUnit => 'lb',  u.toKg(160) => 72.57
export default function useUnits() {
  const { units } = usePreferences();
  return useMemo(() => {
    const s = SYSTEMS[units] || SYSTEMS[DEFAULT_SYSTEM];
    const k = s.key;
    return {
      system: k,
      isImperial: k === 'imperial',
      wUnit: s.weight,
      lenUnit: s.length,
      distUnit: s.distance,
      // metric => display
      w: (kg, digits) => fromMetric('weight', kg, k, digits),
      len: (cm, digits) => fromMetric('length', cm, k, digits),
      dist: (km, digits) => fromMetric('distance', km, k, digits),
      // display => metric
      toKg: (v) => toMetric('weight', v, k),
      toCm: (v) => toMetric('length', v, k),
      toKm: (v) => toMetric('distance', v, k),
      // text, e.g. "159.6 lb"
      fmtW: (kg, digits) => formatValue('weight', kg, k, digits),
      fmtLen: (cm, digits) => formatValue('length', cm, k, digits),
      fmtDist: (km, digits) => formatValue('distance', km, k, digits),
      // unit string se (records jinke paas sirf 'kg' / 'cm' / '%' hota hai)
      show: (value, unit) => displayByUnit(value, unit, k),
      label: (unit) => labelByUnit(unit, k),
      parse: (value, unit) => toMetricByUnit(value, unit, k),
      ftIn,
    };
  }, [units]);
}