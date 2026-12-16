require('dotenv').config({ quiet: true });
if (require.main === module && process.argv.includes('--production')) {
  process.env.NODE_ENV = 'production';
}

const { validateEnvironment } = require('./src/config/environment');
const production = process.env.NODE_ENV === 'production';
const serveClient = production && process.env.RENDER !== 'true';
if (require.main === module || production) validateEnvironment(process.env);
require('./src/config/dns');

const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const connectDB = require('./src/config/db');
const { installSecurity } = require('./src/middleware/security');
const User = require('./src/models/User');
const Consultation = require('./src/models/Consultation');
const Lawyer = require('./src/models/Lawyer');
const RevokedLogin = require('./src/models/RevokedLogin');

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
installSecurity(app);
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());

app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/cases', require('./src/routes/caseRoutes'));
app.use('/api/lawyers', require('./src/routes/lawyerRoutes'));
app.use('/api/consultations', require('./src/routes/consultationRoutes'));
app.use('/api/dashboard', require('./src/routes/dashboardRoutes'));
app.use('/api/ai', require('./src/routes/aiRoutes'));

app.get('/api/health', (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({
    success: ready,
    message: ready ? 'NyaySeva API is running' : 'Database unavailable.',
  });
});

app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: 'API route not found.' });
});

const dist = path.resolve(__dirname, '../client/dist');
if (serveClient) {
  app.use(express.static(dist, { index: false }));
  app.get(['/', '/login', '/signup', '/cases', '/cases/:id', '/consultations', '/ai', '/profile'], (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.sendFile(path.join(dist, 'index.html'));
  });
}

app.use((req, res) => res.status(404).json({ success: false, message: 'Page not found.' }));

// Parsing failures happen before the controllers get the request.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Please send valid JSON.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'Request body is too large.' });
  }
  const status = error.status >= 400 && error.status < 500 ? error.status : 500;
  return res.status(status).json({ success: false, message: 'Unable to process the request.' });
});

async function startServer() {
  if (serveClient && !fs.existsSync(path.join(dist, 'index.html'))) {
    console.error('Missing client build. Run npm run build in client first.');
    process.exitCode = 1;
    return;
  }
  try {
    await connectDB();
    await Promise.all([User.init(), Lawyer.init(), Consultation.init(), RevokedLogin.init()]);
    const server = app.listen(PORT, error => {
      if (error) {
        console.error('Could not listen on port', PORT, error.code);
        process.exit(1);
      }
      console.log('NyaySeva server listening on port', PORT);
    });

    function shutdown() {
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 35000).unref();
    }
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  } catch (error) {
    console.error('Server startup failed:', error.name, error.code);
    process.exit(1);
  }
}

if (require.main === module) startServer();
module.exports = app;
