import { Link } from 'react-router-dom';
import { LockKeyhole, Check, Sparkles } from 'lucide-react';
import { demoUser, live } from '../services/session';
import { useAccount } from '../context/useAccount';
import Brand from './Brand';
import PaperArt from './PaperArt';

export default function AccountLayout({ signup, children }) {
  const { signIn } = useAccount();
  return (
    <div className="auth-page">
      <header>
        <Brand />
        <Link className="btn secondary" to={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Sign up'}</Link>
      </header>
      <main className="auth-body">
        <section className="auth-story">
          <p className="eyebrow"><Sparkles size={16} /> Your legal companion</p>
          <h1>A little clarity.<br /><em>A confident next step.</em></h1>
          <p>Understand a notice, organise your case and prepare for a conversation with a lawyer.</p>
          <PaperArt />
          <span><Check /> Ask questions in plain language</span>
          <span><Check /> Keep your cases and next steps together</span>
        </section>
        <section className="panel auth-card">
          <div className="icon-tile"><LockKeyhole /></div>
          <h2>{signup ? 'Create your account' : 'Welcome back'}</h2>
          <p>{live ? (signup ? 'Enter your details to get started.' : 'Log in to continue to your workspace.') : 'Demo only. Use fictional details. Passwords are never saved or verified.'}</p>
          {children}
          {!live && <button className="btn secondary full" onClick={() => signIn(demoUser)}>Explore sample account</button>}
          <p className="switch-account">{signup ? 'Already have an account? ' : 'New to NyaySeva? '}
            <Link className="text-link" to={signup ? '/login' : '/signup'}>{signup ? 'Login' : 'Sign Up'}</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
