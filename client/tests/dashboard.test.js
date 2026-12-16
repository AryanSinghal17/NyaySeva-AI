import assert from 'node:assert/strict';
import test from 'node:test';
import { getDashboard, getSampleDashboard } from '../src/services/dashboard.js';

const empty = {
  activeCases: 0,
  totalCases: 0,
  resolvedCases: 0,
  needsAttention: 0,
  upcomingConsultations: 0,
  recentCases: [],
  nextStep: null,
  nextConsultation: null,
};

test('dashboard uses the protected GET route and preserves zero counts', async t => {
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/dashboard');
    assert.equal(options.method, 'GET');
    assert.equal(options.credentials, 'include');
    assert.equal(options.signal, controller.signal);
    return Response.json({ success: true, dashboard: empty });
  });

  const result = await getDashboard(controller.signal);
  assert.deepEqual(result, empty);
});

test('dashboard preserves server totals, the suggested step and appointment, and adapts recent rows', async t => {
  const dashboard = {
    ...empty,
    activeCases: 5,
    totalCases: 7,
    resolvedCases: 2,
    needsAttention: 1,
    upcomingConsultations: 1,
    nextStep: { title: 'Review an older case', message: 'Review the details.' },
    nextConsultation: { lawyer: { name: 'Sample Counsel' }, scheduledAt: '2030-10-17T05:00:00.000Z' },
    recentCases: [
      { _id: 'a', title: 'Hearing', category: 'court', status: 'in_progress' },
      { _id: 'b', title: 'Refund', category: 'consumer', status: 'consultation_booked' },
      { _id: 'c', title: 'Lost phone', category: 'fir', status: 'draft_ready' },
    ],
  };
  t.mock.method(globalThis, 'fetch', async () => Response.json({ success: true, dashboard }));
  const result = await getDashboard();
  assert.equal(result.activeCases, 5);
  assert.equal(result.totalCases, 7);
  assert.deepEqual(result.nextStep, dashboard.nextStep);
  assert.deepEqual(result.nextConsultation, dashboard.nextConsultation);
  assert.deepEqual(result.recentCases.map(item => [item.id, item.category, item.stage]), [
    ['a', 'Court Help', 'In Review'],
    ['b', 'Consumer Help', 'Consultation Booked'],
    ['c', 'FIR & Police Help', 'Draft Ready'],
  ]);
});

test('dashboard forwards failed login and server errors without substituting sample records', async t => {
  let status = 401;
  t.mock.method(globalThis, 'fetch', async () => Response.json({ success: false }, { status }));
  await assert.rejects(getDashboard(), { status: 401 });
  status = 500;
  await assert.rejects(getDashboard(), { status: 500 });
});

test('demo mode still uses local cases and upcoming bookings', () => {
  const cases = ['Needs Your Review', 'Completed', 'Closed', 'Submitted'].map(status => ({ status }));
  const upcoming = [{ lawyer: { name: 'Demo' } }];
  const result = getSampleDashboard(cases, upcoming);
  assert.equal(result.activeCases, 2);
  assert.equal(result.needsAttention, 1);
  assert.equal(result.upcomingConsultations, 1);
  assert.equal(result.recentCases.length, 3);
  assert.equal(result.nextConsultation, upcoming[0]);
});
