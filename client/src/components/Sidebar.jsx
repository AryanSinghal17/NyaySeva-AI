import { Link, NavLink } from 'react-router-dom';
import { CalendarDays, FolderOpen, LayoutDashboard, LogOut, MoreHorizontal, Scale, Sparkles } from 'lucide-react';
import { useAccount } from '../context/useAccount';
import { live } from '../services/session';
import Brand from './Brand';

const links = [
  { to: '/', name: 'Overview', icon: LayoutDashboard },
  { to: '/cases', name: 'My Cases', icon: FolderOpen },
  { to: '/ai', name: 'AI Assistant', icon: Sparkles, badge: 'New' },
  { to: '/consultations', name: 'Consultations', icon: CalendarDays, badge: 'Beta' },
];

function Sidebar({ caseCount, close }) {
  const { user, logout, signingOut } = useAccount();
  const initials = user.name.split(/\s+/).slice(0, 2).map(part => part[0]).join('');

  return (
    <aside className="sidebar">
      <Link className="brand-link" to="/" onClick={close}><Brand /></Link>
      <p className="eyebrow nav-label">Your workspace</p>
      <nav aria-label="Main navigation">
        {links.map(({ to, name, icon: Icon, badge }) => (
          <NavLink key={to} className="nav-link" to={to} onClick={close} aria-label={name}>
            <Icon size={19} /><span>{name}</span>
            {to === '/cases' && !live && <small>{caseCount}</small>}
            {badge && <small className="new-tag">{badge}</small>}
          </NavLink>
        ))}
      </nav>
      <section className="side-help">
        <Scale size={29} /><Sparkles size={15} />
        <h3>A little help.<br />A clearer next step.</h3>
        <p>Ask about a notice, a refund or a police complaint.</p>
        <Link to="/ai" className="btn secondary" onClick={close}>Try the AI assistant <Sparkles size={15} /></Link>
      </section>
      <div className="side-bottom">
        <button className="nav-link" disabled={signingOut} onClick={() => { close?.(); logout(); }}>
          <LogOut size={18} />{signingOut ? 'Logging out…' : 'Log out'}
        </button>
        <NavLink to="/profile" className="side-profile" onClick={close} aria-label="My profile">
          <span className="avatar">{initials}</span>
          <span><b>{user.name}</b><small>{live ? 'My profile' : 'Demo account'}</small></span>
          <MoreHorizontal size={18} />
        </NavLink>
      </div>
    </aside>
  );
}

export default Sidebar;
