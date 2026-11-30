import { useEffect, useRef } from 'react';

// 6 alag boxes: digits type karo (auto next), Backspace, arrows, aur poora code paste bhi chalta hai
export default function OtpInput({ value, onChange, onComplete, disabled, invalid, length = 6, autoFocus }) {
  const refs = useRef([]);
  const digits = Array.from({ length }, (_, i) => value[i] || '');
  const focus = (i) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();
  useEffect(() => { if (autoFocus) focus(0); }, [autoFocus]); // eslint-disable-line

  // Digits hamesha value ke aakhir mein judte hain
  const add = (text) => {
    const d = String(text).replace(/\D/g, '');
    if (!d) return;
    const v = (value + d).slice(0, length);
    onChange(v);
    focus(v.length >= length ? length - 1 : v.length);
    if (v.length === length) onComplete?.(v);
  };
  const keyDown = (e) => {
    if (/^\d$/.test(e.key)) { e.preventDefault(); add(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); const v = value.slice(0, -1); onChange(v); focus(v.length); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); focus(value.length - 1); }
  };

  return (
    <div className="otp-row" role="group" aria-label="6-digit verification code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          className={`otp-box ${d ? 'filled' : ''} ${i === value.length ? 'active' : ''} ${invalid ? 'invalid' : ''}`}
          value={d}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={i === 0 ? length : 2}
          disabled={disabled}
          aria-label={`Digit ${i + 1}`}
          onFocus={() => focus(Math.min(value.length, length - 1))}
          onKeyDown={keyDown}
          onPaste={(e) => { e.preventDefault(); add(e.clipboardData.getData('text')); }}
          onChange={(e) => { const raw = e.target.value.replace(/\D/g, ''); add(d ? raw.slice(-1) : raw); }} // mobile keyboard / autofill
        />
      ))}
    </div>
  );
}