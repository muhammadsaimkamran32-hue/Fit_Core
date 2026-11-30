// Ek hi food-search logic: AI Coach, Add Meal, Nutrition page sab yahi use karte hain.
// 1) FitTrack database (apna FoodItem collection)   2) Online: USDA FoodData Central (key sirf server par)
const FoodItem = require('../models/FoodItem');
const { str, escapeRegex } = require('../utils/sanitize');

const USDA_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const TTL = 10 * 60 * 1000;
const cache = new Map();

const STOP = new Set(['add', 'meal', 'meals', 'my', 'to', 'the', 'a', 'an', 'of', 'please', 'in', 'mein', 'me', 'ko', 'ka', 'ki', 'ke', 'aur', 'and', 'with', 'log', 'food']);

// Regional naam / spelling variations (USDA English naam use karta hai)
const VARIANTS = {
  roti: ['chapati'], chapati: ['roti'], chapatti: ['chapati'], phulka: ['chapati'], naan: ['nan'], paratha: ['flatbread'],
  dal: ['daal', 'lentils'], daal: ['dal', 'lentils'], dhal: ['lentils'], chawal: ['rice'], pulao: ['pilaf'], palao: ['pilaf'],
  biryani: ['biriyani'], biriyani: ['biryani'], murgh: ['chicken'], gosht: ['meat'], anda: ['egg'], ande: ['egg'], doodh: ['milk'],
  dahi: ['yogurt'], aloo: ['potato'], gobi: ['cauliflower'], palak: ['spinach'], bhindi: ['okra'], keema: ['ground beef'], kheer: ['rice pudding'],
};

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
const words = (q) => str(q).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w && !STOP.has(w)).slice(0, 5);
const wordRegex = (w) => new RegExp([w, ...(VARIANTS[w] || []).filter((v) => !v.includes(' '))].map(escapeRegex).join('|'), 'i');

/* ---------------- 1) FitTrack database ---------------- */
const dbOption = (x) => ({
  source: 'database',
  sourceLabel: 'FitTrack Database',
  sourceRef: String(x._id),
  foodId: String(x._id),
  name: x.name,
  category: x.category?.name || '',
  basis: { kind: 'serving', label: `${x.servingAmount} ${x.servingUnit}` }, // values is ek serving ki hain
  per: { kcal: x.kcal, protein: x.protein, carbs: x.carbs, fat: x.fat, fibre: x.fibre ?? null },
  valueType: 'Stored value',
  match: 'exact',
});

async function searchDatabase(query, limit = 8) {
  const w = words(query);
  if (!w.length) return { status: 'empty', items: [] };
  try {
    let items = await FoodItem.find({ active: true, $and: w.map((x) => ({ name: wordRegex(x) })) }).sort({ name: 1 }).limit(limit).populate('category', 'name');
    let match = 'exact';
    if (!items.length && w.length > 1) {
      items = await FoodItem.find({ active: true, $or: w.map((x) => ({ name: wordRegex(x) })) }).sort({ name: 1 }).limit(limit).populate('category', 'name');
      match = 'related';
    }
    return { status: items.length ? 'ok' : 'empty', items: items.map((x) => ({ ...dbOption(x), match })) };
  } catch (e) {
    console.error('Food DB search failed:', e.message);
    return { status: 'error', items: [], message: 'Could not search the FitTrack database right now.' };
  }
}

/* ---------------- 2) Online: USDA FoodData Central ---------------- */
// USDA nutrient ids: energy kcal 1008 (Foundation mein kabhi 2047/2048), protein 1003, fat 1004, carbs 1005, fibre 1079
const NUTR = { kcal: [1008, 2047, 2048], protein: [1003], fat: [1004], carbs: [1005], fibre: [1079] };
const pick = (list, ids) => {
  for (const id of ids) {
    const n = list.find((x) => x.nutrientId === id);
    if (n && Number.isFinite(Number(n.value))) return Number(n.value);
  }
  return null; // data nahi => null (kabhi invent nahi karte)
};
const TYPE_RANK = { Foundation: 0, 'SR Legacy': 1, 'Survey (FNDDS)': 2, Branded: 3 };

function usdaOption(f, qWords) {
  const list = Array.isArray(f.foodNutrients) ? f.foodNutrients : [];
  const kcal = pick(list, NUTR.kcal);
  if (kcal === null) return null; // calories ke baghair option nahi dikhate
  const desc = String(f.description || '').toLowerCase();
  const hit = qWords.filter((w) => desc.includes(w) || (VARIANTS[w] || []).some((v) => desc.includes(v))).length;
  let unit = String(f.servingSizeUnit || '').toLowerCase();
  unit = unit === 'grm' ? 'g' : unit === 'mlt' ? 'ml' : unit;
  const size = Number(f.servingSize);
  const hasServing = (unit === 'g' || unit === 'ml') && size > 0 && size <= 1500;
  const title = String(f.description || '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    source: 'online',
    sourceLabel: 'USDA FoodData Central',
    sourceRef: `USDA FDC:${f.fdcId}`,
    name: title.slice(0, 80),
    brand: f.brandOwner ? String(f.brandOwner).slice(0, 40) : '',
    dataType: f.dataType || '',
    basis: { kind: 'per100', unit: unit === 'ml' ? 'ml' : 'g', label: `100 ${unit === 'ml' ? 'ml' : 'g'}` },
    defaultServing: hasServing ? { amount: size, unit } : { amount: 100, unit: 'g' },
    per: { kcal, protein: pick(list, NUTR.protein), carbs: pick(list, NUTR.carbs), fat: pick(list, NUTR.fat), fibre: pick(list, NUTR.fibre) },
    // Source ki value vs calculated value ko alag dikhane ke liye
    valueType: f.dataType === 'Survey (FNDDS)' ? 'Calculated (average recipe)' : f.dataType === 'Branded' ? 'Label value' : 'Source value',
    match: qWords.length && hit === qWords.length ? 'exact' : 'related',
    _hit: hit,
    _rank: TYPE_RANK[f.dataType] ?? 4,
  };
}

async function usdaRequest(q, key) {
  const url = new URL(USDA_URL);
  url.searchParams.set('api_key', key);
  url.searchParams.set('query', q);
  url.searchParams.set('pageSize', '15');
  url.searchParams.set('dataType', 'Foundation,SR Legacy,Survey (FNDDS),Branded');
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
    if (res.status === 429) { console.warn('USDA: rate limited (429)'); return { error: 'rate_limited' }; }
    if (res.status === 401 || res.status === 403) { console.warn('USDA: key rejected', res.status); return { error: 'bad_key' }; }
    if (!res.ok) {
      console.warn('USDA: HTTP', res.status, (await res.text()).slice(0, 200));
      return { error: 'unavailable' };
    }
    const j = await res.json();
    return { foods: Array.isArray(j.foods) ? j.foods : [] };
  } catch (e) {
    console.warn('USDA: request failed ->', e.name, e.message, e.cause?.code || e.cause?.message || '');
    return { error: 'unavailable' }; // timeout / network / fetch missing
  }
}

const ONLINE_MSG = {
  not_configured: 'Online search is not set up yet. Add USDA_API_KEY to the server .env file.',
  bad_key: 'The nutrition service rejected the API key. Check USDA_API_KEY in the server .env file.',
  rate_limited: 'The online nutrition service is busy right now. Please try again in a few minutes.',
  unavailable: 'The online nutrition service is not reachable right now. Please try again, or use the database or a custom entry.',
};

async function searchOnline(query, limit = 6) {
  const key = process.env.USDA_API_KEY;
  if (!key) return { status: 'not_configured', message: ONLINE_MSG.not_configured, items: [] };
  const w = words(query);
  if (!w.length) return { status: 'empty', items: [] };
  const q = w.join(' ');
  const hit = cache.get(q);
  if (hit && Date.now() - hit.at < TTL) return hit.data;

  const first = await usdaRequest(q, key);
  if (first.error) return { status: first.error, message: ONLINE_MSG[first.error], items: [] };
  let foods = first.foods;

  // Kam match mile to regional variation se ek-do aur koshish
  const options = (list) => list.map((f) => usdaOption(f, w)).filter(Boolean);
  if (options(foods).filter((o) => o.match === 'exact').length < 2) {
    const alts = new Set();
    w.forEach((x, i) => (VARIANTS[x] || []).slice(0, 1).forEach((v) => alts.add(w.map((y, j) => (j === i ? v : y)).join(' '))));
        for (const alt of [...alts].slice(0, 2)) {
      const more = await usdaRequest(alt, key);
      if (more.foods) foods = foods.concat(more.foods);
    }
  }
  const seenIds = new Set();
  const items = options(foods.filter((f) => (seenIds.has(f.fdcId) ? false : seenIds.add(f.fdcId))))
    .sort((a, b) => (b.match === 'exact') - (a.match === 'exact') || b._hit - a._hit || a._rank - b._rank || a.name.length - b.name.length)
    .slice(0, limit)
    .map(({ _hit, _rank, ...o }) => ({ ...o, per: { kcal: r1(o.per.kcal), protein: o.per.protein === null ? null : r1(o.per.protein), carbs: o.per.carbs === null ? null : r1(o.per.carbs), fat: o.per.fat === null ? null : r1(o.per.fat), fibre: o.per.fibre === null ? null : r1(o.per.fibre) } }));

  const data = { status: items.length ? 'ok' : 'empty', items };
  if (items.length) {
    cache.set(q, { at: Date.now(), data });
    if (cache.size > 200) cache.delete(cache.keys().next().value);
  }
  return data;
}

/* ---------------- combined ---------------- */
// source: 'database' | 'online' | 'all'
async function searchFoods(query, source = 'all') {
  const q = str(query).slice(0, 60);
  const wantDb = source !== 'online';
  const wantOnline = source !== 'database';
  const [database, online] = await Promise.all([
    wantDb ? searchDatabase(q) : { status: 'skipped', items: [] },
    wantOnline ? searchOnline(q) : { status: 'skipped', items: [] },
  ]);
  return { query: q, database, online };
}

module.exports = { searchFoods, searchDatabase, searchOnline };