const { isIP } = require('node:net');

function validateEnvironment(env) {
  const missing = ['MONGO_URI', 'JWT_SECRET'].filter(key => !env[key]?.trim());
  if (missing.length) throw new Error('Missing configuration: ' + missing.join(', '));
  if (!/^mongodb(\+srv)?:\/\//.test(env.MONGO_URI)) throw new Error('Invalid MONGO_URI.');
  if (env.PORT && (!/^\d+$/.test(env.PORT) || Number(env.PORT) < 1 || Number(env.PORT) > 65535)) {
    throw new Error('PORT must be between 1 and 65535.');
  }
  if (env.NODE_ENV !== 'production') return;

  if (Buffer.byteLength(env.JWT_SECRET.trim()) < 32 || new Set(env.JWT_SECRET.trim()).size < 10) {
    throw new Error('Generate a random JWT_SECRET of at least 32 bytes.');
  }
  if (!env.GROQ_API_KEY?.trim() || !env.GEMINI_API_KEY?.trim()) {
    throw new Error('Set GROQ_API_KEY and GEMINI_API_KEY for the production assistant.');
  }
  if (!URL.canParse(env.APP_ORIGIN) || !env.APP_ORIGIN.startsWith('https://') ||
      new URL(env.APP_ORIGIN).origin !== env.APP_ORIGIN) {
    throw new Error('APP_ORIGIN must be the public HTTPS origin without a trailing slash.');
  }
  if (env.TRUST_PROXY && env.TRUST_PROXY !== 'loopback' && !isIP(env.TRUST_PROXY)) {
    throw new Error('TRUST_PROXY must be loopback or the IP of the HTTPS reverse proxy.');
  }
}

module.exports = { validateEnvironment };
