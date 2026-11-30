// Pehchane hue khane ki calories + protein. Sirf wahi 2 values jo NutritionEntry mein chahiye.
// Order: 1) admin ka FoodItem catalogue  2) USDA FoodData Central  3) AI estimate (saaf "estimate" likha hota hai)
const FoodItem = require('../models/FoodItem');
const { escapeRegex } = require('../utils/sanitize');

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
const STOP = new Set(['and', 'with', 'the', 'of', 'a', 'raw', 'fresh', 'cooked']);
const tokens = (s) => String(s).toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 1 && !STOP.has(t));

async function fromCatalogue(name) {
  const f = await FoodItem.findOne({ active: true, name: new RegExp(`^${escapeRegex(name.trim())}$`, 'i') });
  if (!f) return null;
  return { kcal: Math.round(f.kcal), protein: r1(f.protein), source: 'catalogue', sourceLabel: 'Your food catalogue', portionLabel: `${f.servingAmount} ${f.servingUnit}`, verified: true };
}

async function fromUsda(term, grams) {
  const key = process.env.USDA_API_KEY;
  if (!key || !term) return null;
  const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
  url.searchParams.set('query', term);
  url.searchParams.set('pageSize', '15');
  url.searchParams.set('dataType', 'Foundation,SR Legacy,Survey (FNDDS)');
  let data;
  try {
    const res = await fetch(url, { headers: { 'X-Api-Key': key }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    data = await res.json();
  } catch {
    return null;
  }
  const need = tokens(term);
  if (!need.length) return null;
  // Sirf wohi result jisme saare lafz hon, aur unmein se sabse chhota naam (sabse seedha match)
  const hit = (data.foods || [])
    .filter((f) => { const d = tokens(f.description); return need.every((t) => d.some((x) => x === t || x === `${t}s` || `${x}s` === t)); })
    .sort((a, b) => a.description.length - b.description.length)[0];
  if (!hit) return null;
  const n = hit.foodNutrients || [];
  const kcal = n.find((x) => x.nutrientId === 1008 && /kcal/i.test(x.unitName || 'KCAL'))?.value ?? n.find((x) => /^energy$/i.test(x.nutrientName) && /kcal/i.test(x.unitName || ''))?.value;
  const protein = n.find((x) => x.nutrientId === 1003)?.value;
  if (typeof kcal !== 'number') return null;
  const g = Math.min(Math.max(Number(grams) || 100, 5), 1500);
  return {
    kcal: Math.round((kcal * g) / 100),
    protein: r1(((protein || 0) * g) / 100),
    source: 'usda',
    sourceLabel: `USDA FoodData Central: ${hit.description}`,
    portionLabel: `about ${Math.round(g)} g (portion estimated from the photo)`,
    verified: true,
  };
}

// item = { name, searchTerm, portionGrams, estKcal, estProtein }
exports.lookup = async (item) => {
  const cat = await fromCatalogue(item.name).catch(() => null);
  if (cat) return cat;
  const usda = await fromUsda(item.searchTerm || item.name, item.portionGrams).catch(() => null);
  if (usda) return usda;
  const g = Math.min(Math.max(Number(item.portionGrams) || 0, 0), 1500);
  return {
    kcal: Math.round(Math.min(Math.max(Number(item.estKcal) || 0, 0), 5000)),
    protein: r1(Math.min(Math.max(Number(item.estProtein) || 0, 0), 500)),
    source: 'ai_estimate',
    sourceLabel: 'AI estimate (not from a verified database)',
    portionLabel: g ? `about ${Math.round(g)} g (estimated)` : 'visible portion (estimated)',
    verified: false,
  };
};
