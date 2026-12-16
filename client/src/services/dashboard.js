import { request } from './session.js';
import { toCaseRow } from './cases.js';

export async function getDashboard(signal) {
  const result = await request('/dashboard', { signal });
  const dashboard = result.dashboard;

  return {
    ...dashboard,
    recentCases: dashboard.recentCases.map(toCaseRow),
  };
}

export function getSampleDashboard(cases, upcoming) {
  return {
    activeCases: cases.filter(item => !['Closed', 'Completed'].includes(item.status)).length,
    needsAttention: cases.filter(item => item.status === 'Needs Your Review').length,
    upcomingConsultations: upcoming.length,
    recentCases: cases.slice(0, 3),
    nextConsultation: upcoming[0],
  };
}
