import assert from 'node:assert/strict';
import test from 'node:test';
import { photoError, sampleReply, sendQuestion } from '../src/services/assistant.js';

test('demo keeps legal follow-ups separate from unrelated questions', () => {
  const turns = [{ question: 'A seller refused my ₹5,000 refund.' }];
  assert.match(sampleReply('How much money did I mention earlier?', null, turns), /₹5,000/);
  assert.equal(sampleReply('Will it rain today?', null, turns), null);
  assert.equal(sampleReply('How much money did I mention earlier?', null, []), null);
});

test('case selection gives a follow-up context', () => {
  const selected = { title: 'My hearing', category: 'Court Help' };
  assert.match(sampleReply('What next?', null, [], selected), /My hearing/);
  assert.match(sampleReply('What next?', null, [], selected), /court name/);
});

test('photo limits match the server and the demo labels a preview', () => {
  const limit = 10 * 1024 * 1024;
  for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
    assert.equal(photoError({ type, size: limit }), '');
    assert.match(photoError({ type, size: limit + 1 }), /10 MB/);
    assert.match(photoError({ type, size: 0 }), /empty/);
  }
  assert.match(photoError({ type: 'text/plain', size: 10 }), /JPEG/);
  assert.match(sampleReply('', {}, []), /preview/);
});

test('text sends JSON and photo follow-ups use the chat header and multipart form', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, ...options });
    return Response.json({ success: true, reply: 'Sample', chatId: 'example-id' });
  });

  const response = await sendQuestion('Explain my notice');
  const first = calls[0];
  assert.equal(first.url, '/api/ai/chat');
  assert.equal(first.method, 'POST');
  assert.equal(first.credentials, 'include');
  assert.equal(first.headers['X-Chat-Id'], undefined);
  assert.deepEqual(JSON.parse(first.body), { message: 'Explain my notice' });

  const photo = new File(['sample'], 'notice.png', { type: 'image/png' });
  await sendQuestion('What about this?', photo, response.chatId);
  const second = calls[1];
  assert.equal(second.headers['X-Chat-Id'], 'example-id');
  assert.equal(second.headers['Content-Type'], undefined);
  assert.equal(second.body.get('photo').name, 'notice.png');
  assert.equal(second.body.get('message'), 'What about this?');
});

test('an expired login is distinguishable from a failed response', async t => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ success: false, message: 'Please log in again.' }, { status: 401 })
  );
  await assert.rejects(sendQuestion('My hearing'), { status: 401, message: 'Please log in again.' });
});
