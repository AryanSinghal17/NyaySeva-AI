import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, CalendarDays, CircleAlert, FolderOpen, Landmark, ListChecks,
  Plus, RefreshCw, Shield, ShoppingBag,
} from 'lucide-react';
import { useAccount } from '../context/useAccount';
import { live } from '../services/session';
import { getDashboard, getSampleDashboard } from '../services/dashboard';
import StatCard from '../components/StatCard';
import CaseRow from '../components/CaseRow';
import AiBanner from '../components/AiBanner';
import NextConsultation from '../components/NextConsultation';
import HelpCard from '../components/HelpCard';

function Dashboard({ cases, upcoming }) {
  const { user, endSession } = useAccount();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(live);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        const data = await getDashboard(controller.signal);
        if (!controller.signal.aborted) setDashboard(data);
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err.status === 401) {
          endSession('Your session expired. Please log in again.');
          return;
        }
        setError('Unable to load your dashboard. Please try again.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadDashboard();
    return () => controller.abort();
  }, [attempt, endSession]);

  function refresh() {
    setLoading(true);
    setError('');
    setAttempt(previous => previous + 1);
  }

  if (live && !dashboard && !error) {
    return <p className="loading" role="status">Loading your dashboard…</p>;
  }

  if (error) {
    return (
      <div className="panel panel-body">
        <p role="alert">{error}</p>
        <button className="btn secondary" onClick={refresh}><RefreshCw /> Try again</button>
      </div>
    );
  }

  const overview = live ? dashboard : getSampleDashboard(cases, upcoming);
  const { recentCases, nextConsultation, nextStep } = overview;

  const stats = [
    {
      id: 1,
      title: 'Active Cases',
      icon: FolderOpen,
      note: 'Currently open',
      count: overview.activeCases,
    },
    {
      id: 2,
      title: 'Need Attention',
      icon: CircleAlert,
      note: 'Waiting for your review',
      count: overview.needsAttention,
    },
    {
      id: 3,
      title: 'Consultations',
      icon: CalendarDays,
      note: 'Upcoming appointments',
      count: overview.upcomingConsultations,
    },
  ];

  const helpCategories = [
    {
      id: 1,
      title: 'Court Help',
      description: 'Make sense of a court notice or hearing.',
      category: 'court',
      icon: Landmark,
    },
    {
      id: 2,
      title: 'Consumer Help',
      description: 'Get help with refunds and consumer complaints.',
      category: 'consumer',
      icon: ShoppingBag,
    },
    {
      id: 3,
      title: 'FIR & Police Help',
      description: 'Report a lost item or prepare a complaint.',
      category: 'fir',
      icon: Shield,
    },
  ];

  const today = new Date().toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <div className="dashboard">
      <div className="page-title">
        <div>
          <p className="eyebrow">{today}</p>
          <h1>Welcome back, {user.name.split(' ')[0]}.</h1>
          <p>Your papers, your progress, and a little peace of mind.</p>
        </div>
        <div className="actions">
          {live && (
            <button className="btn secondary" onClick={refresh} disabled={loading}>
              <RefreshCw /> {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          )}
          <Link className="btn primary" to="/cases?new=1"><Plus /> New case</Link>
        </div>
      </div>
      <AiBanner />
      <div className="grid-three stats">
        {stats.map(item => <StatCard key={item.id} {...item} />)}
      </div>
      {nextStep?.message && (
        <Link className="info" to={`/cases/${nextStep.caseId}`}>
          <ListChecks size={21} />
          <div>
            <strong>Next step for {nextStep.title}</strong>
            <div>{nextStep.message}</div>
          </div>
        </Link>
      )}
      <div className="columns">
        <section className="panel recent">
          <div className="panel-head">
            <div>
              <h2>Your Recent Cases</h2>
              {live && <p>{overview.totalCases} total · {overview.resolvedCases} resolved</p>}
            </div>
            <Link className="text-link" to="/cases">View All Cases <ArrowRight size={15} /></Link>
          </div>
          {recentCases.map(item => <CaseRow key={item.id} item={item} />)}
          {!recentCases.length && <p className="panel-body">No cases yet.</p>}
        </section>
        <NextConsultation consultation={nextConsultation} />
      </div>
      <section className="help">
        <h2>What can we help you with?</h2>
        <div className="grid-three">
          {helpCategories.map(item => <HelpCard key={item.id} item={item} />)}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
