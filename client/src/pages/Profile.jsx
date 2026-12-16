import { Link } from 'react-router-dom';
import { ArrowRight, LogOut, Mail, Phone, UserRound } from 'lucide-react';
import { useAccount } from '../context/useAccount';
import { live } from '../services/session';
import { getDashboard } from '../services/dashboard';
import useApi from '../services/useApi';

export default function Profile({ cases, upcoming }) {
  const { user, logout, signingOut } = useAccount();
  const overview = useApi(getDashboard);
  const total = live ? overview.data?.totalCases : cases.length;
  const scheduled = live ? overview.data?.upcomingConsultations : upcoming.length;
  return (
    <div>
      <div className="page-title"><div><p className="eyebrow">Account</p><h1>My profile</h1></div></div>
      <div className="columns">
        <section className="panel profile-card">
          <div className="panel-head"><span className="avatar">{user.name.slice(0, 1)}</span>
            <div><h2>{user.name}</h2><p>{live ? 'Signed in' : 'Demo account'}</p></div>
          </div>
          <dl>
            <dt><UserRound /> Full name</dt><dd>{user.name}</dd>
            <dt><Mail /> Email</dt><dd>{user.email}</dd>
            <dt><Phone /> Mobile number</dt><dd>{user.phone || 'Not provided'}</dd>
          </dl>
          <div className="panel-body">
            <p>{live
              ? 'Logging out clears your active conversation. Your cases and bookings stay in your account.'
              : 'Logging out clears your active conversation and resets this tab’s sample cases and consultations.'}</p>
            <button className="btn danger" onClick={logout} disabled={signingOut}>
              <LogOut size={17} />{signingOut ? 'Logging out…' : 'Log out'}
            </button>
          </div>
        </section>
        <section className="panel shortcuts">
          <h2>My workspace</h2>
          {overview.error && <p role="alert" className="error">Counts unavailable. <button onClick={overview.reload}>Retry</button></p>}
          <Link to="/cases">My cases{total != null && ` (${total})`} <ArrowRight size={16} /></Link>
          <Link to="/consultations">Upcoming consultations{scheduled != null && ` (${scheduled})`} <ArrowRight size={16} /></Link>
          <Link to="/ai">Ask NyaySeva AI <ArrowRight size={16} /></Link>
        </section>
      </div>
    </div>
  );
}
