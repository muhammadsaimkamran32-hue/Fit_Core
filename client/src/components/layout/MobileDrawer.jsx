import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Drawer from '../ui/Drawer';
import { useLayout } from '../../context/LayoutContext';

// Mobile/tablet par sidebar isi drawer me khulta hai; route badalte hi band
export default function MobileDrawer({ children }) {
  const { drawerOpen, setDrawerOpen } = useLayout();
  const { pathname } = useLocation();
  useEffect(() => setDrawerOpen(false), [pathname, setDrawerOpen]);
  return (
    <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
      <div className="sidebar" style={{ position: 'static', height: 'auto', minHeight: '100%', borderRight: 0 }}>{children}</div>
    </Drawer>
  );
}