import { Link } from 'react-router-dom';
import Brand from '../layout/Brand';

export default function Footer() {
  return (
    <footer>
      <div className="l-foot">
        <div className="stack" style={{ gap: 12 }}>
          <Brand />
          <p className="muted" style={{ maxWidth: 280 }}>Track workouts, nutrition and progress in one modern, secure fitness app.</p>
        </div>
        <div><h4>PRODUCT</h4><a href="#features">Features</a><a href="#services">Services</a><a href="#how">How It Works</a></div>
        <div><h4>COMPANY</h4><a href="#about">About</a><a href="#contact">Contact</a></div>
        <div><h4>ACCOUNT</h4><Link to="/login">Login</Link><Link to="/register">Sign Up</Link></div>
      </div>
      <div className="row between wrap dim" style={{ maxWidth: 1180, margin: 'auto', padding: '0 24px 28px', fontSize: 12 }}>
        <span>© {new Date().getFullYear()} FitTrack. All rights reserved.</span>
        <span><Link to="/privacy" style={{ color: 'inherit' }}>Privacy Policy</Link> · <Link to="/terms" style={{ color: 'inherit' }}>Terms of Service</Link></span>
      </div>
    </footer>
  );
}   