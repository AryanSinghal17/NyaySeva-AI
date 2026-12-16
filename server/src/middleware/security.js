const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const production = process.env.NODE_ENV === 'production';

function limit(max, windowMs, message, options = {}) {
  return rateLimit({
    limit: max,
    windowMs,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message },
    ...options,
  });
}

// Run after authentication, before receiving any upload.
const aiLimit = production
  ? limit(12, 60000, 'Too many AI questions. Please wait a minute.', {
      keyGenerator: req => req.user._id.toString(),
    })
  : (req, res, next) => next();

function checkOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('Origin');
  const referer = req.get('Referer');
  const site = req.get('Sec-Fetch-Site');
  const allowed = process.env.APP_ORIGIN;

  // Browser writes use the same origin. CLI clients may omit browser headers.
  const foreign = origin ? origin !== allowed
    : referer ? !referer.startsWith(allowed + '/')
    : site && site !== 'same-origin';
  if (foreign || site === 'cross-site') {
    return res.status(403).json({ success: false, message: 'Request origin is not allowed.' });
  }
  next();
}

function installSecurity(app) {
  app.disable('x-powered-by');
  app.use(helmet({
    strictTransportSecurity: production,
    referrerPolicy: { policy: 'no-referrer' },
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'blob:', 'data:'],
        fontSrc: ["'self'"],
        workerSrc: ["'self'", 'blob:'],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: production ? [] : null,
      },
    },
  }));
  app.use((req, res, next) => {
    res.set('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
    if (production && !req.secure && req.path !== '/api/health') {
      return res.status(400).json({ success: false, message: 'HTTPS is required.' });
    }
    next();
  });
  if (!production) return;

  // Render terminates TLS at its edge. Trust only the immediate proxy.
  const proxy = process.env.RENDER === 'true' ? 1 : (process.env.TRUST_PROXY || 'loopback');
  app.set('trust proxy', proxy);
  app.use('/api', checkOrigin);
  app.post('/api/auth/login', limit(10, 15 * 60000,
    'Too many failed login attempts. Try again in 15 minutes.', { skipSuccessfulRequests: true }));
  app.post('/api/auth/signup', limit(10, 60 * 60000,
    'Too many signup requests. Try again in an hour.'));
}

module.exports = { installSecurity, aiLimit };
