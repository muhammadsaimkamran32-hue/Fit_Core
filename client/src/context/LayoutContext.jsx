import { createContext, useContext, useLayoutEffect, useState } from 'react';

const LayoutContext = createContext(null);
export const useLayout = () => useContext(LayoutContext);

export function LayoutProvider({ children }) {
  const [meta, setMeta] = useState({ title: '', subtitle: '', crumbs: null });
  const [drawerOpen, setDrawerOpen] = useState(false);
  return <LayoutContext.Provider value={{ meta, setMeta, drawerOpen, setDrawerOpen }}>{children}</LayoutContext.Provider>;
}

// Har page apna title/subtitle topbar ke liye set karta hai
export function usePageMeta(title, subtitle = '', crumbs = null) {
  const { setMeta } = useLayout();
  const key = JSON.stringify(crumbs);
  useLayoutEffect(() => {
    setMeta({ title, subtitle, crumbs });
    document.title = `${title} | ${document.documentElement.dataset.area === 'admin' ? 'FITCORE' : 'FitTrack'}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, subtitle, key]);
}