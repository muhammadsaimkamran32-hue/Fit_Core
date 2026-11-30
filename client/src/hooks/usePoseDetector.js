// MediaPipe Pose Landmarker (browser mein chalta hai, video server par nahi jati).
// Model/wasm pehle client/public se (/models, /mediapipe-wasm); na milein to CDN se.
import { useCallback, useEffect, useRef, useState } from 'react';

const VERSION = '0.10.14';
const CDN_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const CDN_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';

// Vite dev server missing file par bhi index.html (200) lauta deta hai, is liye text/html ko "nahi hai" mana jata hai
const exists = async (url) => { try { const r = await fetch(url, { method: 'HEAD' }); return r.ok && !(r.headers.get('content-type') || '').includes('text/html'); } catch { return false; } };
let shared = null; // ek hi instance poori app mein

async function load(wasm, model) {
  const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(wasm);
  const make = (delegate) => PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: model, delegate },
    runningMode: 'VIDEO', numPoses: 1,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  try { return await make('GPU'); } catch { return make('CPU'); }
}

async function create() {
  const localOk = (await exists('/mediapipe-wasm/vision_wasm_internal.js')) && (await exists('/models/pose_landmarker_lite.task'));
  if (localOk) {
    try { return await load('/mediapipe-wasm', '/models/pose_landmarker_lite.task'); } catch (e) { console.warn('[pose] local model failed, trying CDN', e); }
  }
  return load(CDN_WASM, CDN_MODEL);
}

export default function usePoseDetector() {
  const [state, setState] = useState({ status: 'loading', error: '' }); // loading | ready | error
  const ref = useRef(null);

  const load_ = useCallback(() => {
    setState({ status: 'loading', error: '' });
    (shared = shared || create())
      .then((lm) => { ref.current = lm; setState({ status: 'ready', error: '' }); })
      .catch((e) => { console.error('[pose] load failed:', e); shared = null; setState({ status: 'error', error: 'Could not load the pose detection model. Check your internet connection and try again.' }); });
  }, []);
  useEffect(() => { load_(); }, [load_]);

  // video frame par pose: 33 landmarks ya null (koi insaan nahi mila)
  const detect = useCallback((video, tsMs) => {
    if (!ref.current) return null;
    const r = ref.current.detectForVideo(video, tsMs);
    return r.landmarks?.[0] || null;
  }, []);

  return { state, detect, retry: load_ };
}