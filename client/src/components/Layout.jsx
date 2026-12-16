import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Scale } from 'lucide-react';
import { live } from '../services/session';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

function Layout({ caseCount }) {
  const { pathname, search } = useLocation();
  const isChat = pathname.replace(/\/+$/, '') === '/ai';

  useEffect(() => {
    document.documentElement.scrollTop = 0;
  }, [pathname, search]);

  return (
    <div className="shell">
      <Sidebar caseCount={caseCount} />
      <div className={isChat ? 'workspace chat-workspace' : 'workspace'}>
        <Navbar caseCount={caseCount} />
        <main className="content"><Outlet /></main>
        {!isChat && (
          <footer>
            <span><Scale size={15} /> NyaySeva · Clarity, one step at a time.</span>
            <span>{live ? 'Independent project' : 'Independent project · Sample cases and bookings'}</span>
          </footer>
        )}
      </div>
    </div>
  );
}

export default Layout;
