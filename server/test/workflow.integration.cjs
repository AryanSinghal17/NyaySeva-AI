// Run explicitly with npm run test:integration. Uses a new database and mocked AI.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const sharp = require('sharp');
const app = require('../index');
const Case = require('../src/models/case');
const User = require('../src/models/User');
const Lawyer = require('../src/models/Lawyer');
const Consultation = require('../src/models/Consultation');
const RevokedLogin = require('../src/models/RevokedLogin');
const seedLawyers = require('../src/scripts/seedLawyers');
const ai = require('../src/services/aiService');

test('NyaySeva HTTP workflow', { timeout: 120000 }, async t => {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
  delete process.env.GROQ_API_KEY;
  delete process.env.GEMINI_API_KEY;

  // Use the host from .env with a new, empty database. Refuse to touch existing data.
  const url = new URL(process.env.MONGO_URI);
  const dbName = 'ns_workflow_' + crypto.randomBytes(12).toString('hex');
  assert.ok(['mongodb:', 'mongodb+srv:'].includes(url.protocol));
  assert.notEqual(decodeURIComponent(url.pathname), '/' + dbName);
  url.pathname = '/' + dbName;
  const uri = url.toString();
  const guard = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 15000 }).asPromise();
  let server;
  let safeToDrop = false;
  t.after(async () => {
    try {
      if (server) await new Promise(resolve => server.close(resolve));
      if (!safeToDrop) return;
      assert.match(dbName, /^ns_workflow_[a-f0-9]{24}$/);
      assert.equal(guard.name, dbName);
      await guard.dropDatabase();
      assert.equal((await guard.db.listCollections().toArray()).length, 0);
    } finally {
      await mongoose.disconnect();
    }
  });
  assert.equal(guard.name, dbName);
  assert.equal((await guard.db.listCollections().toArray()).length, 0);
  safeToDrop = true;
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  assert.equal(mongoose.connection.name, dbName);
  await Promise.all([User.init(), Case.init(), Lawyer.init(), Consultation.init(), RevokedLogin.init()]);

  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  async function request(method, path, cookie, body, expected = 200, chatId) {
    const headers = {};
    if (cookie) headers.Cookie = cookie;
    if (chatId) headers['X-Chat-Id'] = chatId;
    if (body !== undefined && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = typeof body === 'string' ? body : JSON.stringify(body);
    }
    const response = await fetch(base + path, { method, headers, body });
    const data = await response.json();
    assert.equal(response.status, expected, method + ' ' + path + ' returned ' + response.status);
    assert.equal(data.success, expected < 400);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const setCookie = response.headers.get('set-cookie');
    return {
      ...data,
      cookie: setCookie?.split(';')[0],
      maxAge: Number(setCookie?.match(/Max-Age=(\d+)/i)?.[1]),
    };
  }
  await t.test('signup rejects missing and invalid phones before saving', async () => {
    const email = 'invalid@example.invalid';
    const details = { name: 'Test', email, password: 'Example-1234' };
    for (const phone of [undefined, null, 9876543210, {}, '', '   ', '1234567890',
      '987654321', '98765432100', '98765abc10', '+1 9876543210']) {
      const result = await request('POST', '/auth/signup', null, { ...details, phone }, 400);
      assert.match(result.message, /mobile/i);
    }
    assert.equal(await User.countDocuments({ email }), 0);
  });

  await t.test('an existing account without a phone can log in and load its profile', async accountTest => {
    const email = 'legacy@example.invalid';
    const password = crypto.randomBytes(16).toString('hex');
    const passwordHash = await require('bcryptjs').hash(password, 4);
    await User.collection.insertOne({ name: 'Legacy', email, passwordHash });
    const login = await request('POST', '/auth/login', null, { email, password });
    assert.equal(login.user.phone, null);
    await accountTest.test('the login cookie and JWT both expire after one hour', () => {
      assert.equal(login.maxAge, 3600);
      const token = login.cookie.split('=')[1];
      const { iat, exp } = jwt.verify(token, process.env.JWT_SECRET);
      assert.equal(exp - iat, 3600);
      const verifyAt = seconds => jwt.verify(token, process.env.JWT_SECRET, { clockTimestamp: iat + seconds });
      assert.doesNotThrow(() => verifyAt(3599));
      assert.throws(() => verifyAt(3600), jwt.TokenExpiredError);
    });
    const profile = await request('GET', '/auth/me', login.cookie);
    assert.equal(profile.user.phone, null);
    const oldUser = await User.findById(login.user.id);
    oldUser.name = 'Updated name';
    await oldUser.save();
  });

  async function account(name, phone, expectedPhone) {
    const email = name + '@example.invalid';
    const password = crypto.randomBytes(16).toString('hex');
    const signup = await request('POST', '/auth/signup', null, { name, email, phone, password }, 201);
    assert.equal(signup.user.phone, expectedPhone);
    const saved = await User.findById(signup.user.id).lean();
    assert.equal(saved.phone, expectedPhone);
    const user = await request('POST', '/auth/login', null, { email, password });
    const profile = await request('GET', '/auth/me', user.cookie);
    for (const data of [signup, user, profile]) {
      assert.equal(data.user.phone, expectedPhone);
      assert.equal(data.user.email, email);
      assert.equal(data.user.passwordHash, undefined);
    }
    return user.cookie;
  }
  const a = await account('alice', '9876543210', '+919876543210');
  const b = await account('bob', ' +91 81234-56789 ', '+918123456789');
  const get = path => request('GET', path, a);
  const post = (path, body) => request('POST', path, a, body, 201);
  const patch = (path, body, status) => request('PATCH', path, a, body, status);
  const dashboard = async () => (await get('/dashboard')).dashboard;
  await t.test('running the directory seed twice gives four active practice profiles', async () => {
    await seedLawyers();
    await seedLawyers();
    const { lawyers } = await get('/lawyers');
    assert.deepEqual(lawyers.map(item => item.specialty).sort(), ['consumer', 'court', 'fir', 'general']);
  });
  const draft = { title: 'Sample complaint', category: 'fir', city: 'Delhi', language: 'Hindi',
    description: 'My sample phone was lost on the way to work.' };
  const first = (await post('/cases', draft)).case;
  const id = first._id;
  const path = '/cases/' + id;
  const detail = async () => (await get(path)).case;
  const activity = async () => (await get(path + '/activity')).activity;
  const other = (await post('/cases', { ...draft, category: 'consumer' })).case;
  let lastInput;
  function fakeAnswer(raw, language, photo) {
    lastInput = { ...JSON.parse(raw), language, size: photo?.size };
    return { isLegal: lastInput.question !== 'Pasta recipe', answer: 'Sample reply' };
  }
  t.mock.method(ai, 'askGroq', (raw, language) => fakeAnswer(raw, language));
  t.mock.method(ai, 'askGemini', async (raw, photo, language) => {
    const meta = await sharp(photo.buffer).metadata();
    assert.equal(meta.format, 'jpeg');
    assert.equal(photo.mimetype, 'image/jpeg');
    assert.equal(meta.exif, undefined);
    assert.equal(photo.originalname, undefined);
    return fakeAnswer(raw, language, photo);
  });

  await t.test('case creation, owner checks, invalid updates and checklist persistence', async () => {
    assert.equal(first.progress.label, 'Submitted');
    assert.equal((await activity())[0].type, 'created');
    await request('GET', path + '/activity', b, undefined, 404);
    await request('GET', path + '/activity', null, undefined, 401);
    await request('GET', '/cases/bad/activity', a, undefined, 400);
    await patch(path, { changes: [] }, 400);
    await patch(path, { lawyer: 'owner-supplied' }, 400);
    await patch(path, { status: 'consultation_booked' }, 400);
    await patch('/cases/' + other._id, { status: 'draft_ready' }, 400);
    await patch(path, { checklist: { details: 'false' } }, 400);
    await patch(path, { checklist: { unknown: true } }, 400);
    assert.equal((await activity()).length, 1);
    await patch(path, { status: 'draft_ready', title: 'Lost sample phone', checklist: { details: true } });
    await patch(path, { checklist: { papers: true } });
    const saved = await detail();
    assert.deepEqual(saved.checklist, { details: true, papers: true, questions: false });
    assert.equal(saved.progress.label, 'Draft ready');
    assert.equal(saved.activity.length, 5);
    await patch(path, { status: 'draft_ready', checklist: { papers: true } });
    assert.equal((await activity()).length, 5);
    assert.ok(saved.activity.some(event => event.fromStatus === 'open' && event.toStatus === 'draft_ready'));
  });

  await t.test('review count and dashboard action are scoped, even outside the top three', async () => {
    await patch(path, { status: 'needs_review' });
    for (let i = 0; i < 3; i++) await post('/cases', { ...draft, title: 'Other case ' + i });
    const dash = await dashboard();
    assert.equal(dash.totalCases, 5);
    assert.equal(dash.activeCases, 5);
    assert.equal(dash.needsAttention, 1);
    assert.equal(dash.nextStep.caseId, id);
    assert.equal(dash.nextStep.stage, 'needs_review');
    assert.ok(dash.recentCases.every(row => row._id !== id));
    const bob = (await request('GET', '/dashboard', b)).dashboard;
    assert.equal(bob.needsAttention, 0);
    assert.equal(bob.nextStep, null);
  });

  await t.test('booking order, lawyer fallback, cancellation history and status restoration', async () => {
    const lawyers = await Lawyer.create(['One', 'Two'].map(name => ({
      slug: name, name, specialty: 'fir', city: 'Delhi', experienceYears: 4, languages: ['Hindi'],
    })));
    const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    const book = async (index, time) => (await post('/consultations', {
      caseId: id, lawyerId: lawyers[index].id, date, time,
    })).consultation;
    const later = await book(0, '14:00');
    const earlier = await book(1, '10:00');
    const cancel = appointment => patch('/consultations/' + appointment._id + '/cancel');
    const review = await detail();
    assert.equal(review.progress.stage, 'needs_review');
    assert.equal(review.lawyer.name, 'Two');
    await patch(path, { status: 'in_review' });
    assert.equal((await detail()).status, 'in_progress');
    assert.equal((await detail()).progress.stage, 'consultation_booked');
    const dash = await dashboard();
    assert.equal(dash.nextStep.caseId, id);
    assert.equal(dash.needsAttention, 0);
    assert.equal(dash.recentCases[0].status, 'consultation_booked');
    const listing = (await get('/cases')).cases.find(row => row._id === id);
    assert.equal(listing.lawyer.name, 'Two');
    assert.ok(!('changes' in listing));
    await cancel(earlier);
    assert.equal((await detail()).lawyer.name, 'One');
    await cancel(later);
    const after = await detail();
    assert.equal(after.lawyer, null);
    assert.equal(after.progress.stage, 'in_progress');
    const events = await activity();
    assert.equal(events.filter(e => e.type === 'consultation_booked').length, 2);
    assert.equal(events.filter(e => e.type === 'consultation_cancelled').length, 2);
    assert.ok(events.every((e, i) => !i || e.at <= events[i - 1].at));
    await patch(path, { status: 'completed' });
    await patch('/cases/' + other._id, { status: 'closed' });
    const final = await dashboard();
    assert.equal(final.resolvedCases, 2);
    assert.equal(final.activeCases, 3);
    assert.equal(final.totalCases, 5);
  });

  await t.test('scoped case context, language selection, follow-ups and reset', async () => {
    const ask = (body, code, chatId) => request('POST', '/ai/chat', a, body, code, chatId);
    const message = 'Explain my case in one sentence.';
    await request('POST', '/ai/chat', b, { caseId: id, message }, 404);
    await ask({ caseId: 'bad-id', message }, 400);
    await ask({ language: 'unsupported', message }, 400);
    await ask({ category: 'other', message }, 400);
    assert.equal(lastInput, undefined);

    const start = await ask({ caseId: id, message });
    assert.equal(lastInput.language, 'Hindi');
    assert.equal(lastInput.caseContext.title, 'Lost sample phone');
    assert.deepEqual(Object.keys(lastInput.caseContext).sort(),
      ['category','city','description','language','status','title']);
    await patch(path, { city: 'Pune' });
    await ask({ message, language: 'en' }, 200, start.chatId);
    assert.equal(lastInput.caseContext.city, 'Pune');
    assert.equal(lastInput.language, 'English');
    assert.equal(lastInput.history.length, 1);
    await ask({ message, caseId: other._id }, 409, start.chatId);
    const offTopic = await ask({ message: 'Pasta recipe', language: 'hi' }, 200, start.chatId);
    assert.match(offTopic.reply, /कानून/);
    const read = () => request('GET', '/ai/chat', a, undefined, 200, start.chatId);
    assert.equal((await read()).turns.length, 2);
    assert.equal((await read()).caseId, id);
    await request('DELETE', path, a);
    assert.equal((await read()).turns.length, 0);
    await ask({ message, caseId: id }, 404);
    const plain = await ask({ message, category: 'court' });
    assert.equal(lastInput.caseContext, undefined);
    assert.equal(lastInput.category, 'court');
    await request('DELETE', '/ai/chat', a, undefined, 200, plain.chatId);
  });

  await t.test('multipart fields, image signatures and the 10 MiB limit', async () => {
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'white' } })
      .withMetadata().png().toBuffer();
    function upload(size, code, image) {
      const file = Buffer.alloc(size);
      if (image) image.copy(file);
      const form = new FormData();
      form.append('caseId', other._id);
      form.append('message', 'Explain this test photo.');
      form.append('category', 'consumer');
      form.append('language', 'English');
      form.append('photo', new Blob([file], { type: 'image/png' }), 'fixture.png');
      return request('POST', '/ai/chat', a, form, code);
    }
    const max = 10 * 1024 * 1024;
    await upload(100, 400);
    await upload(100, 400, png.subarray(0, 8));
    await upload(max + 1, 400, png);
    const photo = await upload(max, 200, png);
    assert.ok(lastInput.size > 0 && lastInput.size < max);
    assert.equal(lastInput.language, 'English');
    assert.equal(lastInput.caseContext.category, 'consumer');
    await request('DELETE', '/ai/chat', a, undefined, 200, photo.chatId);
  });

  await t.test('2 PM IST stays reserved for the user and lawyer across cases until cancellation', async () => {
    const lawyers = (await get('/lawyers')).lawyers;
    const general = lawyers.find(lawyer => lawyer.specialty === 'general');
    const specialist = lawyers.find(lawyer => lawyer.specialty === 'consumer');
    const date = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const slots = async (cookie, lawyer) => (await request('GET',
      '/consultations/available-slots?lawyerId=' + lawyer._id + '&date=' + date, cookie)).availableSlots;
    const alice = (await get('/auth/me')).user;
    const first = (await post('/cases', draft)).case;
    const second = (await post('/cases', { ...draft, category: 'consumer' })).case;
    const third = (await request('POST', '/cases', b, draft, 201)).case;
    const start = { caseId: first._id, lawyerId: general._id, date, time: '14:00' };
    const booked = (await post('/consultations', start)).consultation;
    const saved = await Consultation.findById(booked._id);
    assert.equal(String(saved.user), alice.id);
    assert.equal(String(saved.case), first._id);
    assert.equal(String(saved.lawyer), general._id);
    assert.equal(saved.scheduledAt.toISOString(), date + 'T08:30:00.000Z');
    assert.ok(saved.createdAt);
    assert.ok(!(await slots(b, general)).includes('14:00'));
    assert.ok((await slots(b, specialist)).includes('14:00'));
    assert.ok(!(await slots(a, specialist)).includes('14:00'));
    assert.deepEqual((await request('GET', '/consultations', b)).consultations, []);
    const bobSlot = { ...start, caseId: third._id };
    await request('POST', '/consultations', b, bobSlot, 409);
    await request('POST', '/consultations', b, { ...start, time: '14:30' }, 404);
    const anotherCase = { ...start, caseId: second._id, lawyerId: specialist._id };
    await request('POST', '/consultations', a, anotherCase, 409);
    await post('/consultations', { ...anotherCase, time: '14:30' });
    const cancel = '/consultations/' + booked._id + '/cancel';
    await request('PATCH', cancel, b, undefined, 404);
    await patch(cancel);
    assert.ok((await slots(b, general)).includes('14:00'));
    await request('POST', '/consultations', b, bobSlot, 201);
    assert.ok(!(await slots(a, general)).includes('14:00'));

    const race = (cookie, body) => fetch(base + '/consultations', {
      method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, time: '11:30' }),
    });
    const responses = await Promise.all([race(a, start), race(b, bobSlot)]);
    assert.deepEqual(responses.map(response => response.status).sort(), [201, 409]);
  });

  await t.test('malformed JSON returns a safe error', async () => {
    const error = await request('POST', '/ai/chat', a, '{broken json', 400);
    assert.equal(error.message, 'Please send valid JSON.');
  });
  await t.test('logout revokes a single login and clears its chat', async () => {
    const { chatId } = await request('POST', '/ai/chat', a, { message: 'My consumer complaint' });
    assert.ok(chatId);
    const result = await request('POST', '/auth/logout', a);
    assert.equal(result.cookie, 'accessToken=');
    await request('GET', '/auth/me', a, undefined, 401);
    await request('GET', '/ai/chat', a, undefined, 401, chatId);
    await request('GET', '/cases', a, undefined, 401);
    await request('POST', '/auth/logout', a);
    assert.equal(await RevokedLogin.countDocuments(), 1);
    assert.ok((await RevokedLogin.findOne()).expiresAt > new Date());
    await request('GET', '/auth/me', b);
    await request('POST', '/auth/logout', b);
  });
});
