// Notification sound: Web Audio API se banaya hua soft chime (koi audio file nahi). Browser ko pehle ek click/key chahiye hoti hai
let ctx = null;
let pending = null; // sound aayi lekin audio abhi locked tha => pehli interaction par bajti hai
const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;

const ensure = () => { if (!AC) return null; if (!ctx) ctx = new AC(); return ctx; };

// [frequency Hz, start offset sec]
const NOTES = {
  default: [[783.99, 0], [1046.5, 0.13]], // G5 -> C6 : halka sa "ting-ting"
  reminder: [[523.25, 0], [659.25, 0.14], [783.99, 0.28]], // C5 E5 G5 : upar jata hua
  success: [[523.25, 0], [659.25, 0.11], [783.99, 0.22], [1046.5, 0.33]], // goal / PR / milestone
};

function play(kind, volume) {
  const c = ctx;
  const t0 = c.currentTime + 0.02;
  const master = c.createGain();
  master.gain.value = Math.max(0, Math.min(1, volume)) * 0.5;
  const lp = c.createBiquadFilter(); // sharpness kam, awaaz smooth
  lp.type = 'lowpass'; lp.frequency.value = 4200;
  const delay = c.createDelay(); delay.delayTime.value = 0.16; // halka echo
  const fb = c.createGain(); fb.gain.value = 0.28;
  const wet = c.createGain(); wet.gain.value = 0.25;
  master.connect(lp); lp.connect(c.destination);
  lp.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(c.destination);

  const notes = NOTES[kind] || NOTES.default;
  notes.forEach(([f, off], i) => {
    const dur = i === notes.length - 1 ? 0.95 : 0.5;
    [[f, 1, 'sine'], [f * 2, 0.18, 'sine'], [f * 3, 0.06, 'triangle']].forEach(([freq, g, type]) => { // bell jaisi tone
      const o = c.createOscillator();
      const e = c.createGain();
      o.type = type; o.frequency.value = freq;
      const s = t0 + off;
      e.gain.setValueAtTime(0.0001, s);
      e.gain.exponentialRampToValueAtTime(g * 0.5, s + 0.012); // nazuk attack
      e.gain.exponentialRampToValueAtTime(0.0001, s + dur); // smooth decay
      o.connect(e); e.connect(master);
      o.start(s); o.stop(s + dur + 0.05);
    });
  });
  setTimeout(() => { try { [master, lp, delay, fb, wet].forEach((n) => n.disconnect()); } catch { /* ignore */ } }, 2600);
}

export function unlockAudio() {
  const c = ensure();
  if (!c || c.state === 'running') return;
  c.resume().then(() => { if (pending && c.state === 'running') { const p = pending; pending = null; play(p.kind, p.volume); } }).catch(() => {});
}

// App khulte hi pehli click/key/touch par audio unlock
export function initSoundUnlock() {
  const on = () => unlockAudio();
  const events = ['pointerdown', 'keydown', 'touchstart'];
  events.forEach((e) => window.addEventListener(e, on, { passive: true }));
  return () => events.forEach((e) => window.removeEventListener(e, on));
}

// true = baj gayi, false = browser ne abhi block ki (interaction ke baad baj jayegi)
export function playSound(kind = 'default', volume = 0.7) {
  const c = ensure();
  if (!c) return false;
  if (c.state !== 'running') {
    pending = { kind, volume };
    c.resume().then(() => { if (c.state === 'running' && pending) { const p = pending; pending = null; play(p.kind, p.volume); } }).catch(() => {});
    return false;
  }
  play(kind, volume);
  return true;
}