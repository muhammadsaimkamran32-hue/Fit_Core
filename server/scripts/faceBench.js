// server/scripts/faceBench.js
// Speed test: face engine ek frame par kitna time leta hai (alag alag size par).
// Is se pata chalta hai ke camera se kitne frames bhejna theek rahega.
// Chalana (server folder se):  node scripts/faceBench.js
// Zaroorat: server/scripts/test-face.jpg

const fs = require('fs');
const path = require('path');
const jpeg = require('jpeg-js');
const face = require('../src/services/face.service');

// Photo ko max side tak chhota karta hai (nearest neighbour, sirf test ke liye)
const shrink = (buf, maxSide) => {
  const img = jpeg.decode(buf, { useTArray: true });
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = Math.min(img.width - 1, Math.floor(x / scale));
      const sy = Math.min(img.height - 1, Math.floor(y / scale));
      const si = (sy * img.width + sx) * 4;
      const di = (y * w + x) * 4;
      out[di] = img.data[si];
      out[di + 1] = img.data[si + 1];
      out[di + 2] = img.data[si + 2];
      out[di + 3] = 255;
    }
  }
  return { buf: jpeg.encode({ data: out, width: w, height: h }, 80).data, w, h };
};

const time = async (fn, n) => {
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < n; i++) await fn();
  return Number(process.hrtime.bigint() - t0) / 1e6 / n;
};

(async () => {
  const IMG = path.join(__dirname, 'test-face.jpg');
  if (!fs.existsSync(IMG)) { console.error('X test-face.jpg nahi mili: ' + IMG); process.exit(1); }
  const original = fs.readFileSync(IMG);

  console.log('Engine load ho raha hai...');
  await face.analyzeFrame(shrink(original, 320).buf, { full: true }); // warm-up (pehli call dheemi hoti hai)
  console.log('Warm-up ho gaya.\n');
  console.log('size (px)     faces   light/frame    full/frame');
  for (const side of [240, 320, 480]) {
    const s = shrink(original, side);
    const probe = await face.analyzeFrame(s.buf, { full: false });
    const light = await time(() => face.analyzeFrame(s.buf, { full: false }), 8);
    const full = await time(() => face.analyzeFrame(s.buf, { full: true }), 3);
    console.log(`${(s.w + 'x' + s.h).padEnd(12)}  ${String(probe.faces).padEnd(5)}   ${light.toFixed(0).padStart(6)} ms    ${full.toFixed(0).padStart(6)} ms`);
  }
  console.log('\nIs output ko copy karke bhej do.');
  process.exit(0);
})().catch((e) => { console.error('CRASH:', e && e.stack ? e.stack : e); process.exit(1); });