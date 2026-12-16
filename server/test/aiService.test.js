const test = require('node:test');
const assert = require('node:assert/strict');
const { OpenAI } = require('openai');
const { askGroq } = require('../src/services/aiService');

test('Groq receives previous turns in order and starts a new chat without them', async t => {
  const priorKey = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = 'test-only';
  t.after(() => {
    if (priorKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = priorKey;
  });

  // Capture the exact request sent by our service without calling the provider.
  const requests = [];
  t.mock.method(OpenAI.Chat.Completions.prototype, 'create', async ({ messages }) => {
    requests.push(messages);
    return { choices: [{
      finish_reason: 'stop',
      message: { content: JSON.stringify({ isLegal: true, answer: 'INR 2840' }) },
    }] };
  });

  const history = [{ question: 'How can I claim a refund of INR 2840?', reply: 'Keep the bill.' }];
  const question = 'How much money did I mention earlier?';
  const reply = await askGroq(JSON.stringify({ history, question }), 'English');
  assert.deepEqual(reply, { isLegal: true, answer: 'INR 2840' });
  const messages = requests[0];
  assert.deepEqual(messages.map(m => m.role), ['system', 'user', 'assistant', 'user']);
  assert.deepEqual(JSON.parse(messages[1].content), { question: history[0].question });
  assert.deepEqual(JSON.parse(messages[2].content), { isLegal: true, answer: history[0].reply });
  assert.deepEqual(JSON.parse(messages[3].content), { question });

  await askGroq(JSON.stringify({ history: [], question: 'What is a court notice?' }));
  assert.deepEqual(requests[1].map(m => m.role), ['system', 'user']);
  assert.doesNotMatch(JSON.stringify(requests[1]), /2840/);
});
