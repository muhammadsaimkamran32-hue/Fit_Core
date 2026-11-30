// Gemini Vision se khane ki tasveer pehchanta hai. API key sirf backend .env (GEMINI_API_KEY) mein rehti hai.
const ApiError = require('../utils/ApiError');

const PROMPT = `You are a food recognition engine for a fitness tracker. Look at the photo and identify ONLY food that is clearly visible.
Rules:
- If the photo has no food (a person, room, object, screen, blank, etc.) set isFood=false and items=[].
- Never guess. If you are not sure what a food is, give a LOW confidence (below 0.5) or leave it out.
- confidence is 0 to 1 and must honestly reflect how sure you are of the food name.
- List each distinct food you can see (max 6). Mixed dishes (e.g. "Chicken Biryani") are ONE item.
- name: common English name. searchTerm: short generic English term to search a nutrition database (e.g. "ginger root raw", "rice with chicken").
- portionGrams: your estimate of the edible weight visible in grams.
- estKcal and estProtein: your estimate for THAT visible portion (protein in grams).
- imageQuality: "poor" if blurry, dark, far away, or food is mostly hidden, else "good".
Return JSON only.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    isFood: { type: 'BOOLEAN' },
    imageQuality: { type: 'STRING', enum: ['good', 'poor'] },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          searchTerm: { type: 'STRING' },
          confidence: { type: 'NUMBER' },
          portionGrams: { type: 'NUMBER' },
          estKcal: { type: 'NUMBER' },
          estProtein: { type: 'NUMBER' },
        },
        required: ['name', 'searchTerm', 'confidence', 'portionGrams', 'estKcal', 'estProtein'],
      },
    },
  },
  required: ['isFood', 'imageQuality', 'items'],
};

const API = 'https://generativelanguage.googleapis.com/v1beta';
const ATTEMPT_MS = Number(process.env.AI_ATTEMPT_MS) || 25000; // ek model ko itna waqt
const TOTAL_MS = Number(process.env.AI_TOTAL_MS) || 55000; //    poori request ka hadd

// Chalta hua model yaad rakhte hain; na ho to GEMINI_MODEL, phir alias, phir Google se available flash models
let working = null;
let discovered = null;
const candidates = () => [...new Set([working, process.env.FOOD_AI_MODEL, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash'].filter(Boolean))];

// Thinking kam karna (tez jawab): Gemini 3.x ko thinkingLevel, Gemini 2.5 ko thinkingBudget chahiye
const thinkingFor = (name) => (/2\.5/.test(name) ? { thinkingBudget: 0 } : { thinkingLevel: 'low' });
// 0 = network, 408 = timeout, 404 = model nahi mila, 5xx = Google side masla => agla model try karo
const retryable = (s) => s === 0 || s === 408 || s === 404 || s === 429 || s >= 500;

async function discover(key) {
  if (discovered) return discovered;
  try {
    const r = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return (discovered = []);
    const ver = (n) => parseFloat((n.match(/(\d+(?:\.\d+)?)/) || [0, '0'])[1]);
    discovered = ((await r.json()).models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent') && /flash/.test(m.name) && !/image|tts|live|audio|native|embed|robotics|computer/.test(m.name))
      .map((m) => m.name.replace(/^models\//, ''))
      .sort((a, b) => ver(b) - ver(a) || a.length - b.length);
    console.log('[food-ai] available flash models:', discovered.join(', ') || '(none)');
  } catch {
    discovered = [];
  }
  return discovered;
}

// image = data URL ("data:image/jpeg;base64,....")
exports.analyzeImage = async (image) => {
  const key = process.env.FOOD_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!key) throw new ApiError(503, 'AI food recognition is not configured on the server.', { code: 'AI_NOT_CONFIGURED' });
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(image);
  if (!m) throw new ApiError(422, 'Invalid image.', { code: 'VALIDATION_ERROR' });

  const started = Date.now();
  const left = () => TOTAL_MS - (Date.now() - started);

  // Hamesha { status, res? } lautata hai (kabhi throw nahi)
  const call = async (name, thinking) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), Math.max(3000, Math.min(ATTEMPT_MS, left())));
    const t0 = Date.now();
    try {
      const res = await fetch(`${API}/models/${name}:generateContent`, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: m[1], data: m[2] } }] }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json', responseSchema: SCHEMA, ...(thinking ? { thinkingConfig: thinking } : {}) },
        }),
      });
      console.log(`[food-ai] ${name} -> ${res.status} in ${Date.now() - t0} ms`);
      if (!res.ok) console.error('[food-ai] error body:', (await res.clone().text()).slice(0, 300));
      return { status: res.status, res, name };
    } catch (e) {
      const status = e.name === 'AbortError' ? 408 : 0;
      console.error(`[food-ai] ${name} ${status === 408 ? 'timed out' : 'network error'} after ${Date.now() - t0} ms:`, e.cause?.code || e.message);
      return { status, name };
    } finally {
      clearTimeout(timer);
    }
  };
  const attempt = async (name) => {
    let r = await call(name, thinkingFor(name));
    if (r.status === 400 && left() > 3000) r = await call(name, null); // is model ko thinkingConfig pasand nahi
    return r;
  };

  const tried = [];
  let last = null;
  for (const name of candidates()) {
    if (left() < 3000) break;
    tried.push(name);
    last = await attempt(name);
    if (!retryable(last.status)) { working = name; break; }
  }
  if (!last || (retryable(last.status) && left() > 3000)) {
    for (const name of (await discover(key)).filter((n) => !tried.includes(n)).slice(0, 3)) {
      if (left() < 3000) break;
      last = await attempt(name);
      if (!retryable(last.status)) { working = name; break; }
    }
  }

  const tag = last ? ` [${last.status || 'network'} · ${last.name}]` : '';
  if (!last || last.status === 408) throw new ApiError(504, `The AI service took too long. Please try again.${tag}`, { code: 'AI_TIMEOUT' });
  if (last.status === 0) throw new ApiError(502, `Could not reach the AI service. Check the server's internet connection.${tag}`, { code: 'AI_UNREACHABLE' });
 if (last.status === 429) throw new ApiError(429, `The AI service is busy right now (free quota). Please try again in a minute.${tag}`, { code: 'AI_BUSY' });
  if (last.status === 400 || last.status === 403) throw new ApiError(502, `The AI service rejected the request. Check GEMINI_API_KEY and GEMINI_MODEL.${tag}`, { code: 'AI_REJECTED' });
  if (!last.res.ok) throw new ApiError(502, `The AI service failed. Please try again.${tag}`, { code: 'AI_FAILED' });

  try {
    const data = await last.res.json();
    const out = JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text);
    return { isFood: !!out.isFood, imageQuality: out.imageQuality === 'poor' ? 'poor' : 'good', items: Array.isArray(out.items) ? out.items : [] };
  } catch {
    // Jawab samajh nahi aaya => "detect nahi hua" (kuch banaya nahi jata)
    return { isFood: false, imageQuality: 'poor', items: [] };
  }
};