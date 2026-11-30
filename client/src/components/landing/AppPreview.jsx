export default function AppPreview() {
  const bars = [40, 62, 35, 74, 52, 84, 48];
  return (
    <section className="l-sec" style={{ paddingTop: 20 }}>
      <div className="l-head">
        <span className="eyebrow">Inside the app</span>
        <h2>A first look at FitTrack</h2>
        <p className="muted">One consistent, modern interface across every screen.</p>
      </div>
      <div className="grid grid-3" aria-hidden>
        {['Dashboard', 'Workouts & Nutrition', 'Analytics & Progress'].map((t, idx) => (
          <div key={t} className="stack" style={{ alignItems: 'center' }}>
            <div className="laptop" style={{ width: '100%', padding: 12 }}>
              {idx === 0 && (
                <div className="row" style={{ alignItems: 'flex-end', height: 120, gap: 8 }}>
                  {bars.map((h, i) => <i key={i} style={{ flex: 1, height: `${h}%`, borderRadius: 7, background: 'linear-gradient(#19e68c,#0e8a54)' }} />)}
                </div>
              )}
              {idx === 1 && (
                <div className="stack" style={{ gap: 9, height: 120 }}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="row between">
                      <i style={{ height: 9, width: '70%', borderRadius: 6, background: 'rgba(255,255,255,.1)' }} />
                      <i style={{ height: 9, width: 26, borderRadius: 6, background: i % 2 ? 'rgba(25,230,140,.4)' : 'rgba(56,189,248,.4)' }} />
                    </div>
                  ))}
                </div>
              )}
              {idx === 2 && (
                <svg viewBox="0 0 200 120" width="100%" height="120">
                  <path d="M0 90 C30 80 50 70 80 72 S140 50 200 30 L200 120 L0 120Z" fill="rgba(56,189,248,.12)" />
                  <path d="M0 90 C30 80 50 70 80 72 S140 50 200 30" fill="none" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
                </svg>
              )}
            </div>
            <i className="muted" style={{ fontSize: 12.5, fontWeight: 600 }}>{t}</i>
          </div>
        ))}
      </div>
    </section>
  );
}