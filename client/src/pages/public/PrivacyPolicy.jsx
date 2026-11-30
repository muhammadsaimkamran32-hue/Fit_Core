import { Link } from 'react-router-dom';

export default function PrivacyPolicy() {
  document.title = 'Privacy Policy | FitTrack';
  return (
    <main className="doc">
      <Link to="/">← Back to home</Link>
      <h1>Privacy Policy</h1>
      <p>FitTrack stores only the information you provide: your account details, profile and, in later releases, your workout, nutrition and progress records. Your records are visible only to you. Passwords are stored as one-way hashes and are never shown to anyone, including administrators.</p>
      <h2>What administrators can see</h2>
      <p>Administrators can see account details needed to run the service (name, username, email, status). They cannot read your private workout, nutrition or measurement records, and every administrative action is written to an audit log.</p>
      <h2>Your control</h2>
      <p>You can edit your profile, remove your photo and contact support at any time. Accounts are deactivated rather than erased so that history stays consistent.</p>
    </main>
  );
}