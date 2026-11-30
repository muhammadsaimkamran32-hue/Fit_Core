import { Outlet } from 'react-router-dom';

// html[data-area] set karta hai: 'user' => teal theme, 'admin' => red theme (CSS variables switch).
// Render ke dauran set karte hain taake charts pehle paint se hi sahi colors padhen.
export default function AreaScope({ area }) {
  if (document.documentElement.dataset.area !== area) document.documentElement.dataset.area = area;
  return <Outlet />;
}