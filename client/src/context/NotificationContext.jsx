import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../services/notificationService';
import { initSoundUnlock, playSound } from '../utils/sound';
import { soundKindFor } from '../utils/notifyMeta';

const Ctx = createContext(null);
export const useNotifications = () => useContext(Ctx);

const EMPTY = { total: 0, byCategory: {} };

// Live notifications: server se SSE par naya notification turant, phir popup + sound (+ desktop alert tab background mein ho to)
export function NotificationProvider({ children }) {
  const nav = useNavigate();
  const [counts, setCounts] = useState(EMPTY);
  const [recent, setRecent] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [version, setVersion] = useState(0); // naya notification aaya => list pages refresh
  const [pulse, setPulse] = useState(0); // bell ki animation
  const [settings, setSettings] = useState(null);
  const saveTimer = useRef(null);

  const loadRecent = useCallback(() => api.listNotifications({ limit: 6 }).then((d) => setRecent(d.items)).catch(() => {}), []);
  const loadCounts = useCallback(() => api.getGroups().then((d) => setCounts({ total: d.totalUnread, byCategory: Object.fromEntries(d.groups.map((g) => [g.key, g.unread])) })).catch(() => {}), []);

  const openNotification = useCallback((n) => {
    if (!n.read) api.setRead(n.id, true).then((d) => { setCounts(d.counts); setRecent((r) => r.map((x) => (x.id === n.id ? { ...x, read: true } : x))); }).catch(() => {});
    nav(`/notifications?group=${n.category}&open=${n.id}`); // us notification ke apne group mein
  }, [nav]);

  const handleEvent = (data) => {
    const n = data.notification;
    setCounts(data.counts);
    setVersion((v) => v + 1);
    setRecent((r) => [n, ...r.filter((x) => x.id !== n.id)].slice(0, 6));
    if (data.silent) return; // muted group: list mein aayi, par sound/popup nahi
    setPulse((p) => p + 1);
    if (data.popup) setToasts((t) => [n, ...t.filter((x) => x.id !== n.id)].slice(0, 3));
    if (data.sound.enabled && localStorage.getItem('ft:snd') !== n.id) { // kai tabs hon to ek hi baar bajao
      localStorage.setItem('ft:snd', n.id);
      playSound(soundKindFor(n), data.sound.volume);
    }
    if (document.hidden && data.browserPush && 'Notification' in window && Notification.permission === 'granted') {
      const os = new Notification(n.title, { body: n.body, tag: n.id });
      os.onclick = () => { window.focus(); openNotification(n); os.close(); };
    }
  };
  const handlerRef = useRef(handleEvent);
  handlerRef.current = handleEvent;

  useEffect(() => {
    const stopUnlock = initSoundUnlock();
    loadCounts(); loadRecent();
    api.getSettings().then((d) => setSettings(d.settings)).catch(() => {});
    const es = new EventSource('/api/notifications/stream', { withCredentials: true }); // reconnect browser khud karta hai
    es.addEventListener('counts', (e) => setCounts(JSON.parse(e.data)));
    es.addEventListener('notification', (e) => handlerRef.current(JSON.parse(e.data)));
    const poll = setInterval(loadCounts, 60000); // safety net agar live connection toote
    return () => { stopUnlock(); es.close(); clearInterval(poll); };
  }, [loadCounts, loadRecent]);

  // Tab title: "(3) Workouts | FitTrack"
  useEffect(() => {
    const apply = () => {
      const base = document.title.replace(/^\(\d+\+?\)\s/, '');
      const next = counts.total > 0 ? `(${counts.total > 99 ? '99+' : counts.total}) ${base}` : base;
      if (document.title !== next) document.title = next;
    };
    apply();
    const el = document.querySelector('title');
    const mo = new MutationObserver(apply); // page title badle to badge dobara
    if (el) mo.observe(el, { childList: true });
    return () => mo.disconnect();
  }, [counts.total]);

  const markRead = useCallback(async (id, read = true) => {
    const d = await api.setRead(id, read);
    setCounts(d.counts);
    setRecent((r) => r.map((x) => (x.id === id ? { ...x, read } : x)));
    return d.notification;
  }, []);
  const markAllRead = useCallback(async (group) => { const d = await api.readAll(group); setCounts(d.counts); setRecent((r) => r.map((x) => (!group || x.category === group ? { ...x, read: true } : x))); return d; }, []);
  const removeOne = useCallback(async (id) => { const d = await api.removeNotification(id); setCounts(d.counts); setRecent((r) => r.filter((x) => x.id !== id)); }, []);
  const clear = useCallback(async (group, scope) => { const d = await api.clearNotifications(group, scope); setCounts(d.counts); loadRecent(); setVersion((v) => v + 1); return d; }, [loadRecent]);

  // Settings turant badalti hain, server par thodi der baad save
  const updateSettings = useCallback((patch) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => api.saveSettings(next).catch(() => {}), 400);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ counts, recent, toasts, version, pulse, settings, openNotification, markRead, markAllRead, removeOne, clear, updateSettings, dismissToast: (id) => setToasts((t) => t.filter((x) => x.id !== id)) }),
    [counts, recent, toasts, version, pulse, settings, openNotification, markRead, markAllRead, removeOne, clear, updateSettings]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}