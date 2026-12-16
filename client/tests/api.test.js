import assert from 'node:assert/strict';
import test from 'node:test';
import {
  changedCaseFields, createCase, deleteCase, getCaseActivity, getCaseById, getMyCases, updateCase,
} from '../src/services/cases.js';
import {
  bookConsultation, cancelConsultation, getLawyerSlots, getLawyers, getMyConsultations,
} from '../src/services/consultations.js';
import { sendQuestion } from '../src/services/assistant.js';

function mockApi(t, responses) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.credentials, 'include');
    calls.push({ url, ...options });
    const body = responses.shift();
    assert.ok(body, 'Unexpected request to ' + url);
    if (body instanceof Response) return body;
    return Response.json({ success: true, ...body });
  });
  return calls;
}

const form = {
  title: 'Sample refund request', category: 'consumer', city: 'Delhi',
  description: 'Fictional purchase for testing', language: 'English',
};
const record = { ...form, _id: 'c1', status: 'open' };
const activity = [{ at: '2030-01-01T09:00:00.000Z', message: 'Case created' }];

test('new case and list use the same IDs and labels, including an empty account', async t => {
  const calls = mockApi(t, [{ cases: [] }, { case: record }, { cases: [record] }]);
  assert.deepEqual(await getMyCases(), []);
  const created = await createCase(form);
  assert.deepEqual(await getMyCases(), [created]);
  assert.equal(created.id, 'c1');
  assert.equal(created.category, 'Consumer Help');
  assert.equal(created.stage, 'Submitted');
  assert.equal(calls[1].url, '/api/cases');
  assert.equal(calls[1].method, 'POST');
  assert.deepEqual(JSON.parse(calls[1].body), form);
});

test('case details keep the stored status when a booking changes the displayed stage', async t => {
  const details = {
    ...record, progress: { stage: 'consultation_booked' }, activity,
    lawyer: { name: 'Test Advocate' }, nextConsultation: { _id: 'b1', durationMinutes: 30 },
  };
  const calls = mockApi(t, [{ case: details }, { activity }]);
  const controller = new AbortController();
  const item = await getCaseById('c1', controller.signal);
  assert.equal(calls[0].signal, controller.signal);
  assert.equal(calls[0].url, '/api/cases/c1');
  assert.equal(item.status, 'open');
  assert.equal(item.stage, 'Consultation Booked');
  assert.equal(item.nextConsultation.lawyer.name, 'Test Advocate');
  assert.equal(item.activity[0].date, activity[0].at);
  assert.deepEqual(await getCaseActivity('c1'), item.activity);
  assert.equal(calls[1].url, '/api/cases/c1/activity');
  assert.deepEqual(changedCaseFields(item, form), {});
  assert.deepEqual(changedCaseFields(item, { ...form, city: 'Pune', category: 'fir', status: 'closed' }),
    { city: 'Pune', category: 'fir' });
});

test('PATCH sends only requested changes and DELETE targets the chosen case', async t => {
  const patch = { checklist: { papers: true } };
  const calls = mockApi(t, [{ case: { ...record, ...patch } }, {}]);
  const item = await updateCase('c1', patch);
  assert.equal(item.checklist.papers, true);
  assert.deepEqual(JSON.parse(calls[0].body), patch);
  await deleteCase('c1');
  assert.deepEqual(calls.map(call => [call.method, call.url]), [
    ['PATCH', '/api/cases/c1'], ['DELETE', '/api/cases/c1'],
  ]);
});

test('slot lookup uses the selected lawyer and IST day and preserves an empty result', async t => {
  const lawyers = [{ _id: 'l1' }];
  const calls = mockApi(t, [{ lawyers }, { availableSlots: [] }]);
  assert.deepEqual(await getLawyers(), lawyers);
  assert.deepEqual(await getLawyerSlots('l1', '2030-01-02'), []);
  assert.equal(calls[0].url, '/api/lawyers');
  assert.equal(calls[1].url, '/api/consultations/available-slots?lawyerId=l1&date=2030-01-02');
});

test('a deleted case leaves its consultation visible and cancellable', async t => {
  const data = { caseId: 'c1', lawyerId: 'l1', date: '2030-01-02', time: '10:30' };
  const booking = { _id: 'b1', status: 'scheduled' };
  const calls = mockApi(t, [
    { consultation: booking },
    { consultations: [{ ...booking, case: { _id: 'c1' } }, { _id: 'b2', case: null }] },
    { consultation: { _id: 'b2', status: 'cancelled' } },
  ]);
  assert.deepEqual(await bookConsultation({ ...data, user: 'ignored' }), booking);
  assert.equal(calls[0].method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].body), data);
  const list = await getMyConsultations();
  assert.deepEqual(list.map(item => item.caseId), ['c1', null]);
  assert.equal((await cancelConsultation(list[1]._id)).status, 'cancelled');
  assert.deepEqual(calls.map(call => call.url),
    ['/api/consultations', '/api/consultations', '/api/consultations/b2/cancel']);
  assert.equal(calls[2].method, 'PATCH');
});

test('booking conflicts and expired logins reach the UI with their HTTP status', async t => {
  mockApi(t, [
    Response.json({ success: false, message: 'Slot taken' }, { status: 409 }),
    Response.json({ success: false, message: 'Login required' }, { status: 401 }),
  ]);
  await assert.rejects(bookConsultation({}), { status: 409, message: 'Slot taken' });
  await assert.rejects(getCaseById('c1'), { status: 401 });
});

test('both text and photos can carry the selected case and current chat', async t => {
  const calls = mockApi(t, [{ chatId: 'chat1' }, { chatId: 'chat1' }]);
  const first = await sendQuestion('My case?', null, null, undefined, 'c1');
  assert.deepEqual(JSON.parse(calls[0].body), { message: 'My case?', caseId: 'c1' });
  const image = new File(['test'], 'test.png', { type: 'image/png' });
  await sendQuestion('My photo?', image, first.chatId, undefined, 'c1');
  assert.equal(calls[1].body.get('caseId'), 'c1');
  assert.equal(calls[1].headers['X-Chat-Id'], 'chat1');
  assert.equal(calls[1].headers['Content-Type'], undefined);
});
