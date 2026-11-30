// AI Food Scanner. Analyze sirf TEMPORARY result deta hai (DB mein kuch save nahi hota).
// Record tabhi banta hai jab user confirm kare, aur wo bhi existing NutritionEntry model mein.
const NutritionEntry = require('../../models/NutritionEntry');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const vision = require('../../services/foodVision.service');
const nutrition = require('../../services/nutritionLookup.service');

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
const HIGH = 0.75; //   isse upar: detected
const LOW = 0.5; //     isse neeche: detect nahi hua (beech wala: uncertain)
const AI_LABEL = 'AI Scan';

const notDetected = (res, reason, message) => ok(res, { status: 'not_detected', reason, message, items: [] });

// POST /api/ai/food/analyze  { image: dataURL }
exports.analyze = asyncHandler(async (req, res) => {
  const r = await vision.analyzeImage(req.body.image);

  if (!r.isFood) return notDetected(res, 'not_food', 'Food Not Detected. No food was found in this image.');
  const found = r.items.filter((i) => i && str(i.name) && Number(i.confidence) >= 0.35).slice(0, 6);
  if (!found.length) return notDetected(res, 'unrecognized', 'This food is not detectable. Please try again with a clearer image.');

  const top = Math.max(...found.map((i) => Number(i.confidence) || 0));
  if (r.imageQuality === 'poor' && top < HIGH) return notDetected(res, 'poor_image', 'The image is unclear. Please try again with a clearer, closer and brighter image.');
  if (top < LOW) return notDetected(res, 'low_confidence', 'This food is not detectable. Please try again with a clearer image.');

  const items = await Promise.all(found.map(async (i) => {
    const n = await nutrition.lookup(i);
    return { name: str(i.name).slice(0, 80), confidence: Math.round(Math.min(Math.max(Number(i.confidence), 0), 1) * 100), ...n };
  }));
  items.sort((a, b) => b.confidence - a.confidence);

  ok(res, { status: top >= HIGH ? 'detected' : 'uncertain', imageQuality: r.imageQuality, items });
});

// POST /api/ai/food/confirm  { name, meal, eatenAt, kcal, protein }
// Manual quick-add jaisi hi entry; farq sirf servingLabel 'AI Scan' ka hai (admin stats isi se ginte hain)
exports.confirm = asyncHandler(async (req, res) => {
  const b = req.body;
  const doc = { userId: req.user._id, meal: b.meal, eatenAt: new Date(b.eatenAt), name: str(b.name), quantity: 1, servingLabel: AI_LABEL, kcal: r1(b.kcal), protein: r1(b.protein), carbs: 0, fat: 0, fibre: 0 };

  // Double-click / retry par duplicate nahi: pichhle 60 second mein wahi entry mil jaye to wahi lauta do
  const dup = await NutritionEntry.findOne({
    userId: doc.userId, servingLabel: AI_LABEL, name: doc.name, meal: doc.meal, kcal: doc.kcal, protein: doc.protein, eatenAt: doc.eatenAt,
    createdAt: { $gte: new Date(Date.now() - 60000) },
  });
  if (dup) return ok(res, { entry: { id: String(dup._id) }, duplicate: true }, 'Already added to your log');

  const e = await NutritionEntry.create(doc);
  ok(res, { entry: { id: String(e._id) }, duplicate: false }, 'Added to your log', 201);
});