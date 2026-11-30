import { useCallback, useEffect, useRef, useState } from 'react';

// Browser ki free speech recognition (Chrome / Edge / Safari). Koi API key ya server kharcha nahi.
const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export const VOICE_LANGS = [
  { code: 'ur-PK', label: 'اردو' }, // Urdu / Roman Urdu bolne ke liye
  { code: 'en-US', label: 'EN' },
];

export const voiceErrorText = (code) => ({
  'not-allowed': 'Microphone is blocked. Allow microphone access in the browser address bar.',
  'service-not-allowed': 'Microphone is blocked. Allow microphone access in the browser address bar.',
  'no-speech': "I couldn't hear anything. Tap the mic and try again.",
  'audio-capture': 'No microphone found on this device.',
  network: 'Voice needs an internet connection.',
  'language-not-supported': 'This language is not supported for voice in your browser.',
}[code] || 'Voice input stopped. Please try again.');

export default function useVoice({ lang, onInterim, onFinal, onError }) {
  const recRef = useRef(null);
  const cb = useRef({});
  cb.current = { onInterim, onFinal, onError }; // hamesha latest callbacks
  const [listening, setListening] = useState(false);

  const stop = useCallback(() => { try { recRef.current?.stop(); } catch { /* ignore */ } }, []);

  const start = useCallback(() => {
    if (!SR) return;
    try { recRef.current?.abort(); } catch { /* ignore */ }
    const r = new SR();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    let finalText = '';
    r.onstart = () => setListening(true);
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t; else interim += t;
      }
      cb.current.onInterim?.((finalText + interim).trim());
    };
    r.onerror = (e) => { if (e.error !== 'aborted') cb.current.onError?.(e.error); };
    r.onend = () => {
      setListening(false);
      if (recRef.current === r) recRef.current = null;
      if (finalText.trim()) cb.current.onFinal?.(finalText.trim());
    };
    recRef.current = r;
    try { r.start(); } catch { setListening(false); }
  }, [lang]);

  useEffect(() => () => { try { recRef.current?.abort(); } catch { /* ignore */ } }, []);

  return { supported: Boolean(SR), listening, start, stop };
}