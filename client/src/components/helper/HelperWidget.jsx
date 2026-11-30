import { Component, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, ArrowUp, BarChart3, CheckCheck, Headset, Megaphone, Mic, RotateCcw, Search, ShieldCheck, Square, Trash2, UserX, X } from 'lucide-react';
import { useAdminAuth } from '../../hooks/useAuth';
import { clearHistory, decideCard, getHistory, quickAction, sendMessage, undoAction } from '../../services/adminHelperService';
import useVoice, { VOICE_LANGS, voiceErrorText } from '../../hooks/useVoice';
import HelperCard from './HelperCards';
import '../../styles/helper.css';

const SPRING = { type: 'spring', stiffness: 420, damping: 32 };
const changed = () => window.dispatchEvent(new CustomEvent('coach:changed')); // admin pages chupke refresh

const TILES = [
  { icon: BarChart3, title: 'Overview', sub: 'Users, tickets, activity', send: 'Show the dashboard overview' },
  { icon: Search, title: 'Find a user', sub: 'Open their data card', fill: 'Show me the data of @' },
  { icon: UserX, title: 'Suspend a user', sub: 'Say the username', fill: 'Suspend @' },
  { icon: Headset, title: 'Tickets', sub: 'What needs a reply', send: 'Show support tickets waiting for our reply' },
  { icon: Megaphone, title: 'Announcement', sub: 'Draft and confirm', fill: 'Send an announcement to all active users: ' },
  { icon: Activity, title: 'Activity log', sub: 'Latest admin actions', send: 'Show the latest activity log entries' },
];

const timeOf = (iso) => new Date(iso || Date.now()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const inline = (s) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.length > 4 && p.startsWith('**') && p.endsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p));
function Rich({ text }) {
  const out = []; let list = [];
  const flush = () => { if (list.length) { out.push(<ul key={`u${out.length}`}>{list}</ul>); list = []; } };
  String(text || '').split('\n').forEach((raw, i) => {
    const line = raw.trimEnd();
    const m = /^\s*[-*•]\s+(.*)$/.exec(line);
    if (m) list.push(<li key={i}>{inline(m[1])}</li>);
    else { flush(); if (line.trim()) out.push(<p key={i}>{inline(line)}</p>); }
  });
  flush();
  return <>{out}</>;
}

// Orb: red shield-core. state: idle | thinking | listening | happy
export function HelperOrb({ size = 40, state = 'idle' }) {
  return (
    <span className="ah-orb" data-state={state} style={{ '--s': `${size}px` }} aria-hidden="true">
      <i className="ah-orb-ring" /><i className="ah-orb-core" />
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></svg>
    </span>
  );
}

class Boundary extends Component {
  constructor(p) { super(p); this.state = { bad: false }; }
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? <div className="ah-card ah-empty">This card could not be shown.</div> : this.props.children; }
}

export default function HelperWidget() {
  const { user } = useAdminAuth() || {};
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [lang, setLang] = useState(VOICE_LANGS[0].code);
  const [heard, setHeard] = useState('');
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const lastText = useRef('');
  const noteTimer = useRef(0);

  const toast = useCallback((t) => { setNote(t); clearTimeout(noteTimer.current); noteTimer.current = setTimeout(() => setNote(''), 3500); }, []);
  const scroll = useCallback(() => requestAnimationFrame(() => { const el = listRef.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); }), []);

  useEffect(() => {
    if (!open || loaded) return;
    getHistory().then((d) => { setMessages(d.messages || []); setLoaded(true); scroll(); }).catch((e) => setError(e.message));
  }, [open, loaded, scroll]);
  useEffect(() => { if (open) { const t = setTimeout(() => inputRef.current?.focus(), 250); return () => clearTimeout(t); } return undefined; }, [open]);
  useEffect(() => { scroll(); }, [messages, working, scroll]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { if (voiceOpen) setVoiceOpen(false); else setOpen(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [voiceOpen]);

  const addLocalUser = (text) => setMessages((m) => [...m, { id: `l${Date.now()}`, role: 'user', text, createdAt: new Date().toISOString(), local: true }]);

  const send = useCallback(async (raw) => {
    const text = String(raw ?? input).trim();
    if (!text || working) return;
    lastText.current = text;
    setInput(''); setError(''); setWorking(true);
    addLocalUser(text);
    try {
      const d = await sendMessage(text);
      setMessages((m) => [...m, d.message]);
      if (d.changed) changed();
    } catch (e) { setError(e.message); } finally { setWorking(false); }
  }, [input, working]);

  // Card ke buttons (suspend / activate / open user...)
  const onQuick = useCallback(async (tool, args, label) => {
    if (working) return;
    setError(''); setWorking(true); addLocalUser(label);
    try {
      const d = await quickAction(tool, args, label);
      setMessages((m) => [...m, d.message]);
      if (d.changed) changed();
    } catch (e) { setError(e.message); } finally { setWorking(false); }
  }, [working]);

  const onDecide = useCallback(async (msgId, card, decision) => {
    const d = await decideCard(msgId, card.id, decision);
    setMessages((list) => list.map((m) => (m.id !== msgId ? m : {
      ...m,
      cards: m.cards.map((c) => (c.id === card.id ? { ...c, state: d.state, resultText: d.text } : c)),
      actions: d.action ? [...(m.actions || []), d.action] : m.actions,
    })));
    if (d.changed) changed();
  }, []);

  const onUndo = async (msgId, a) => {
    try {
      const d = await undoAction(msgId, a.id);
      setMessages((list) => list.map((m) => (m.id !== msgId ? m : { ...m, actions: m.actions.map((x) => (x.id === a.id ? { ...x, undone: true } : x)) })));
      toast(d.text); changed();
    } catch (e) { toast(e.message); }
  };

  const clear = async () => {
    if (!window.confirm('Clear this chat history?')) return;
    try { await clearHistory(); setMessages([]); } catch (e) { setError(e.message); }
  };

  const voice = useVoice({
    lang,
    onInterim: setHeard,
    onFinal: (t) => { setVoiceOpen(false); setHeard(''); send(t); },
    onError: (c) => { setVoiceOpen(false); setError(voiceErrorText(c)); },
  });
  const openVoice = () => { setHeard(''); setVoiceOpen(true); setTimeout(() => voice.start(), 120); };
  const closeVoice = () => { voice.stop(); setVoiceOpen(false); };
  useEffect(() => { if (!open && voice.listening) voice.stop(); }, [open, voice]);
  // Mic ruk gaya aur kuch suna nahi gaya => overlay band
  const wasListening = useRef(false);
  useEffect(() => {
    if (voice.listening) wasListening.current = true;
    else if (wasListening.current && voiceOpen) { wasListening.current = false; const t = setTimeout(() => setVoiceOpen(false), 400); return () => clearTimeout(t); }
    return undefined;
  }, [voice.listening, voiceOpen]);

  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  const hasText = input.trim().length > 0;
  const orbState = voice.listening ? 'listening' : working ? 'thinking' : 'idle';
  const first = (user?.name || 'Admin').split(' ')[0];

  const tile = (t) => { if (t.send) send(t.send); else { setInput(t.fill); inputRef.current?.focus(); } };

  return (
    <>
      <motion.button type="button" className="ah-fab" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close Admin Helper' : 'Open Admin Helper'} whileTap={{ scale: 0.92 }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={SPRING}>
        <HelperOrb size={30} state={orbState} />
        <span className="ah-fab-label">Helper</span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.section className="ah-panel" role="dialog" aria-label="Admin Helper" initial={{ opacity: 0, y: 28, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }} transition={SPRING}>
            <header className="ah-head">
              <HelperOrb size={38} state={orbState} />
              <div className="ah-head-text"><b>FitCore Helper</b><span>{working ? 'working…' : voice.listening ? 'listening…' : `ready, ${first}`}</span></div>
              <button type="button" className="ah-icon" onClick={clear} aria-label="Clear history" title="Clear history"><Trash2 size={17} /></button>
              <button type="button" className="ah-icon" onClick={() => setOpen(false)} aria-label="Close"><X size={19} /></button>
            </header>

            <div className="ah-scroll" ref={listRef}>
              {!messages.length && loaded && (
                <div className="ah-welcome">
                  <HelperOrb size={64} state="idle" />
                  <h3>What should I handle, {first}?</h3>
                  <p>I can open any user as a card, suspend or activate accounts, manage the catalogue, reply to tickets and send announcements. Everything is logged.</p>
                  <div className="ah-tilegrid">
                    {TILES.map((t) => (
                      <button type="button" key={t.title} onClick={() => tile(t)}><t.icon size={18} /><b>{t.title}</b><span>{t.sub}</span></button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m) => (
                <motion.div key={m.id} className={`ah-msg ${m.role}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
                  {m.role === 'assistant' && <HelperOrb size={28} state="idle" />}
                  <div className="ah-stack">
                    {m.text ? <div className="ah-bubble"><Rich text={m.text} /><time>{timeOf(m.createdAt)}{m.role === 'user' && <CheckCheck size={13} />}</time></div> : null}
                    {(m.cards || []).map((c) => (
                      <Boundary key={c.id}>
                        <HelperCard card={c} busy={working} onQuick={onQuick} onDecide={(card, dec) => onDecide(m.id, card, dec)} onOpen={(to) => { navigate(to); setOpen(false); }} />
                      </Boundary>
                    ))}
                    {(m.actions || []).map((a) => (
                      <div key={a.id} className={`ah-action${a.undone ? ' undone' : ''}`}>
                        <ShieldCheck size={15} /><span>{a.label}</span>
                        {a.undone ? <em>undone</em> : <button type="button" onClick={() => onUndo(m.id, a)}><RotateCcw size={13} />Undo</button>}
                      </div>
                    ))}
                  </div>
                </motion.div>
              ))}
              {working && (
                <div className="ah-msg assistant"><HelperOrb size={28} state="thinking" /><div className="ah-bubble ah-typing"><i /><i /><i /></div></div>
              )}
              {error && (
                <div className="ah-error">{error}{lastText.current && <button type="button" onClick={() => send(lastText.current)}>Retry</button>}</div>
              )}
            </div>

            <AnimatePresence>{note && <motion.div className="ah-toast" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{note}</motion.div>}</AnimatePresence>

            <footer className="ah-foot">
              <div className={`ah-composer${voice.listening ? ' live' : ''}`}>
                <textarea ref={inputRef} rows={1} maxLength={800} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} placeholder="Ask or command, e.g. Suspend @username" aria-label="Message" />
                {voice.supported && !hasText && <button type="button" className="ah-mic" onClick={openVoice} aria-label="Voice input"><Mic size={19} /></button>}
                {(hasText || !voice.supported) && <button type="button" className="ah-send" onClick={() => send()} disabled={!hasText || working} aria-label="Send"><ArrowUp size={19} /></button>}
              </div>
            </footer>

            <AnimatePresence>
              {voiceOpen && (
                <motion.div className="ah-voice" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <button type="button" className="ah-icon ah-voice-x" onClick={closeVoice} aria-label="Cancel voice"><X size={20} /></button>
                  <div className={`ah-voice-orb${voice.listening ? ' live' : ''}`}><HelperOrb size={96} state={voice.listening ? 'listening' : 'idle'} /></div>
                  <p className="ah-voice-state">{voice.listening ? 'Listening…' : 'Starting microphone…'}</p>
                  <p className="ah-voice-text" dir="auto">{heard || 'Speak your command'}</p>
                  <div className="ah-voice-row">
                    <button type="button" className="ah-pill" onClick={() => { voice.stop(); setLang((l) => VOICE_LANGS[(VOICE_LANGS.findIndex((x) => x.code === l) + 1) % VOICE_LANGS.length].code); }}>{VOICE_LANGS.find((l) => l.code === lang)?.label}</button>
                    <button type="button" className="ah-stop" onClick={() => voice.stop()} aria-label="Stop and send"><Square size={18} fill="currentColor" /></button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}