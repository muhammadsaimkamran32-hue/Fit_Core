const steps = [
  ['01', 'Create your account', 'Sign up with a unique username, add your name, email and profile picture, and you are ready to go.'],
  ['02', 'Log your fitness', 'Add workouts, meals and progress records. Set reminders so logging becomes a habit.'],
  ['03', 'Review and improve', 'Open your dashboard and analytics to see trends, then export a report whenever you need one.'],
];

export default function HowItWorks() {
  return (
    <section id="how" className="l-sec">
      <div className="l-head"><span className="eyebrow">How it works</span><h2>Up and running in three steps</h2></div>
      <div className="grid grid-3">
        {steps.map(([n, t, d]) => (
          <article key={n} className="card card-hover f-card"><span className="step-no">{n}</span><h3>{t}</h3><p>{d}</p></article>
        ))}
      </div>
    </section>
  );
}