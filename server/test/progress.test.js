const test = require('node:test');
const assert = require('node:assert/strict');
const Case = require('../src/models/case');
const { caseProgress, buildActivity, normalizeStatus } = require('../src/services/caseProgress');
const { withProgress } = require('../src/services/caseView');

const item = { status: 'open', category: 'court' };
const lawyer = { _id: 'L1', name: 'Sample Advocate' };
const booking = { _id: 'B1', lawyer, scheduledAt: new Date('2030-01-10T09:00:00Z') };

test('existing statuses remain readable and aliases are accepted', () => {
  assert.equal(normalizeStatus('submitted'), 'open');
  assert.equal(normalizeStatus('in_review'), 'in_progress');
  assert.equal(normalizeStatus('needs_your_review'), 'needs_review');
  assert.equal(caseProgress(item).label, 'Submitted');
  assert.equal(caseProgress({ ...item, status: 'in_progress' }).label, 'In review');
});

test('only a police case includes the draft stage', () => {
  assert.equal(caseProgress(item).steps.some(step => step.key === 'draft_ready'), false);
  const progress = caseProgress({ status: 'draft_ready', category: 'fir' });
  assert.deepEqual(progress.steps.filter(step => step.current).map(step => step.label), ['Draft ready']);
});

test('a booking does not overwrite the saved status', () => {
  const view = withProgress(item, booking);
  assert.equal(view.status, 'open');
  assert.equal(view.progress.stage, 'consultation_booked');
  assert.equal(view.lawyer.name, lawyer.name);
  assert.equal(view.nextConsultation._id, booking._id);
  assert.equal(withProgress(item, null).lawyer, null);
  assert.equal(withProgress(item, null).progress.stage, 'open');
});

test('review takes priority even when a meeting is booked', () => {
  const progress = caseProgress({ ...item, status: 'needs_review' }, booking);
  assert.equal(progress.needsAttention, true);
  assert.equal(progress.label, 'Needs your review');
  assert.match(progress.nextStep, /Review/);
});

test('completed and closed cases never request another action', () => {
  for (const status of ['completed', 'closed']) {
    const progress = caseProgress({ ...item, status }, booking);
    assert.equal(progress.stage, status);
    assert.equal(progress.nextStep, null);
    assert.equal(progress.needsAttention, false);
  }
});

test('checklist progress determines the preparation suggestion', () => {
  const prepared = { ...item, checklist: { details: true, papers: true } };
  assert.match(caseProgress(prepared, booking).nextStep, /questions/);
  prepared.checklist.questions = true;
  assert.match(caseProgress(prepared, booking).nextStep, /time/);
});

test('bookings and edits use event timestamps instead of the future appointment date', () => {
  const createdAt = new Date('2026-01-01');
  const changes = [{ at: new Date('2026-01-03'), type: 'updated', fields: ['city'] }];
  const cancelled = {
    ...booking, status: 'cancelled', createdAt: new Date('2026-01-02'),
    updatedAt: new Date('2026-01-04'),
  };
  const events = buildActivity({ ...item, createdAt, changes }, [cancelled]);
  assert.deepEqual(events.map(event => event.type),
    ['consultation_cancelled', 'updated', 'consultation_booked', 'created']);
  assert.equal(events[0].at, cancelled.updatedAt);
  assert.equal(events[0].scheduledAt, booking.scheduledAt);
  assert.ok(!('changes' in withProgress({ ...item, changes }, booking)));
});

test('case validation rejects a manually fabricated booking stage', () => {
  const schema = Case.schema.path('status');
  assert.equal(schema.enumValues.includes('consultation_booked'), false);
  assert.ok(schema.enumValues.includes('needs_review'));
});
