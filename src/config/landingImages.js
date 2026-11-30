// Landing page ki saari images yahan se aati hain. Link badalni ho to sirf yahan badlo.
// Unsplash (free, hotlink allowed). Size/quality URL params se control hoti hai.
const u = (id, w = 1920) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

export const HERO_SLIDES = [
  { id: 'photo-1534438327276-14e5300c3a48', tag: 'Strength', title: 'Lift heavier, log every rep' },
  { id: 'photo-1552674605-db6ffd4facb5', tag: 'Cardio', title: 'Every mile, tracked' },
  { id: 'photo-1517836357463-d25dfeac3438', tag: 'Training', title: 'Build the habit, see the progress' },
  { id: 'photo-1490645935967-10de6ba17061', tag: 'Nutrition', title: 'Fuel it right, count the macros' },
].map((s) => ({ ...s, src: u(s.id, 1920), small: u(s.id, 900) }));

export const SHOWCASE = [
  { id: 'photo-1534438327276-14e5300c3a48', title: 'Strength Training', text: 'Sets, reps and weights with PR tracking.' },
  { id: 'photo-1552674605-db6ffd4facb5', title: 'Cardio & Running', text: 'Distance, pace and time in one log.' },
  { id: 'photo-1490645935967-10de6ba17061', title: 'Smart Nutrition', text: 'Calories and macros for every meal.' },
  { id: 'photo-1544367567-0f2fcb009e0b', title: 'Mobility & Recovery', text: 'Stretch, rest and stay consistent.' },
].map((s) => ({ ...s, src: u(s.id, 900) }));

export const ABOUT_IMG = u('photo-1571019613454-1cb2f99b2d8b', 1000);
export const CTA_IMG = u('photo-1540497077202-7c8a3999166f', 1920);