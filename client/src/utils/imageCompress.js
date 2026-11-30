// Camera frame / upload ko chhota JPEG banata hai (server ko ~100-200 KB milte hain) + frame ki quality check.
const MAX_SIDE = 1024;
const QUALITY = 0.8;

export function toJpeg(source, w, h) {
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', QUALITY);
}

export const videoToJpeg = (video) => (video?.videoWidth ? toJpeg(video, video.videoWidth, video.videoHeight) : null);

export async function fileToJpeg(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Please choose a JPG, PNG or WebP image.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Image is too large (max 15 MB).');
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try { return toJpeg(bmp, bmp.width, bmp.height); } finally { bmp.close?.(); }
}

// 64x48 grayscale sample: brightness, sharpness (Laplacian variance) aur pichhle frame se farq
const W = 64, H = 48;
let scratch;
export function frameStats(video, prev) {
  if (!video?.videoWidth) return null;
  scratch = scratch || document.createElement('canvas');
  scratch.width = W; scratch.height = H;
  const ctx = scratch.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  const g = new Float32Array(W * H);
  let sum = 0;
  for (let i = 0; i < W * H; i++) { g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; sum += g[i]; }
  let lap = 0, lapSq = 0, n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - W] - g[i + W];
    lap += l; lapSq += l * l; n++;
  }
  const mean = lap / n;
  let diff = null;
  if (prev?.gray) { let s = 0; for (let i = 0; i < g.length; i++) s += Math.abs(g[i] - prev.gray[i]); diff = s / g.length; }
  return { gray: g, brightness: sum / (W * H), sharpness: lapSq / n - mean * mean, diff };
}