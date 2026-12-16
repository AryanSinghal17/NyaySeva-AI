const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { validateEnvironment } = require('../src/config/environment');

// No database or provider requests are made by these HTTP guard tests.
const settings = {
  NODE_ENV: 'production',
  APP_ORIGIN: 'https://example.invalid',
  TRUST_PROXY: 'loopback',
  MONGO_URI: 'mongodb://127.0.0.1:27017/unused',
  JWT_SECRET: crypto.randomBytes(32).toString('hex'),
  GROQ_API_KEY: 'test-only',
  GEMINI_API_KEY: 'test-only',
};
Object.assign(process.env, settings);
const app = require('../index');

test('production rejects incomplete or unsafe configuration', () => {
  validateEnvironment(settings);
  for (const invalid of [
    { APP_ORIGIN: 'http://example.invalid' }, { APP_ORIGIN: '' },
    { APP_ORIGIN: 'https://example.invalid/path' }, { TRUST_PROXY: 'true' },
    { JWT_SECRET: 'short' }, { MONGO_URI: '' }, { PORT: '68000' },
    { GROQ_API_KEY: '' }, { GEMINI_API_KEY: '' },
  ]) {
    assert.throws(() => validateEnvironment({ ...settings, ...invalid }));
  }
});

test('production HTTPS, headers, origin checks, limits and JSON errors', async t => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  const secure = { 'X-Forwarded-Proto': 'https', Origin: settings.APP_ORIGIN };
  const write = (path, headers = {}, body = '{}') => fetch(base + path, {
    method: 'POST', headers: { ...secure, 'Content-Type': 'application/json', ...headers }, body,
  });

  const health = await fetch(base + '/api/health');
  assert.equal(health.status, 503);
  assert.equal((await health.json()).success, false);
  assert.equal(health.headers.get('cache-control'), 'no-store');
  assert.equal(health.headers.get('x-powered-by'), null);
  assert.match(health.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(health.headers.get('strict-transport-security'), /max-age/);
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await fetch(base + '/api/auth/me')).status, 400);
  assert.equal((await fetch(base + '/api/auth/me', { headers: secure })).status, 401);
  assert.equal((await write('/api/auth/logout', { Origin: 'https://other.invalid' })).status, 403);
  assert.equal((await write('/api/auth/logout', { 'Sec-Fetch-Site': 'cross-site' })).status, 403);

  const logout = await write('/api/auth/logout');
  assert.equal(logout.status, 200);
  for (const flag of ['Secure', 'HttpOnly', 'SameSite=Lax']) {
    assert.ok(logout.headers.get('set-cookie').includes(flag));
  }
  const missing = await fetch(base + '/api/missing', { headers: secure });
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { success: false, message: 'API route not found.' });
  assert.equal((await write('/api/cases', {}, '{"incomplete"')).status, 400);
  assert.equal((await write('/api/cases', {}, JSON.stringify({ text: 'a'.repeat(33000) }))).status, 413);

  for (let i = 0; i < 10; i++) {
    assert.equal((await write('/api/auth/login')).status, 400);
  }
  const limited = await write('/api/auth/login');
  assert.equal(limited.status, 429);
  assert.ok(limited.headers.get('retry-after'));
  assert.equal((await limited.json()).success, false);
});
