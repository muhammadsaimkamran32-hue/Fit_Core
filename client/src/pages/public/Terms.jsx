import { Link } from 'react-router-dom';

export default function Terms() {
  document.title = 'Terms of Service | FitTrack';
  return (
    <main className="doc">
      <Link to="/">← Back to home</Link>
      <h1>Terms of Service</h1>
      <p>By creating an account you agree to provide accurate information, keep your password private and use FitTrack only for lawful, personal fitness tracking.</p>
      <h2>Accounts</h2>
      <p>Accounts that abuse the service may be suspended or deactivated by an administrator, and you can contact support to ask for a review.</p>
      <h2>Health notice</h2>
      <p>FitTrack is a tracking tool and does not provide medical advice. Consult a qualified professional before changing your training or nutrition.</p>
    </main>
  );
}