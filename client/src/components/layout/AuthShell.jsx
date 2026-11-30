import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Brand from './Brand';

// Login/Register ka split layout: left marketing panel, right glass form card (mobile par sirf form)
export default function AuthShell({ left, wide, children }) {
  return (
    <div className="auth-page">
      <div className="auth-left">
        <Brand />
        {left}
      </div>
      <div className="auth-right">
        <motion.div className={`auth-card ${wide ? 'wide' : ''}`} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="show-mobile" style={{ marginBottom: 18 }}><Brand /></div>
          <section className="card">{children}</section>
          <p className="dim" style={{ textAlign: 'center', marginTop: 16, fontSize: 12 }}>
            <Link to="/" style={{ color: 'inherit' }}>← Back to home</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}