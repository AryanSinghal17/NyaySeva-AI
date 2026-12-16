import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Menu, X } from 'lucide-react';
import { useRef } from 'react';
import { live } from '../services/session';
import Sidebar from './Sidebar';
import Brand from './Brand';

const pageNames = {
  '/': 'Overview',
  '/cases': 'My Cases',
  '/ai': 'AI Assistant',
  '/consultations': 'Consultations',
  '/profile': 'My profile',
};

function Navbar({ caseCount }) {
  const path = useLocation().pathname.replace(/\/+$/, '') || '/';
  const currentPage = path.startsWith('/cases/') ? 'Case Details' : pageNames[path];
  const menu = useRef(null);
  const close = () => menu.current?.close();

  return (
    <header className="topbar">
      <div className="breadcrumb"><span>Workspace</span><ChevronRight size={15} />{currentPage}</div>
      <div className="mobile-brand">
        <button className="icon-btn" onClick={() => menu.current.showModal()} aria-label="Open navigation"><Menu /></button>
        <Link to="/"><Brand /></Link>
      </div>
      {live ? (
        <Link className="text-link" to="/profile">My profile</Link>
      ) : (
        <span className="demo-tag">{path === '/consultations' ? 'Sample bookings' : 'Sample cases'}</span>
      )}
      <dialog ref={menu} className="drawer" aria-label="Navigation" onClick={event => {
        if (event.target === menu.current) close();
      }}>
        <button className="icon-btn drawer-close" onClick={close} aria-label="Close navigation"><X /></button>
        <Sidebar caseCount={caseCount} close={close} />
      </dialog>
    </header>
  );
}

export default Navbar;
