const User = require('../models/User');
const RevokedLogin = require('../models/RevokedLogin');
const { readLogin } = require('../services/login');

async function protect(req, res, next) {
  const unauthorized = () => res.status(401).json({
    success: false,
    message: 'Please log in to continue.',
  });

  try {
    const login = readLogin(req.cookies?.accessToken);
    if (!login) return unauthorized();

    const [user, revoked] = await Promise.all([
      User.findById(login.sub).select('name email phone'),
      RevokedLogin.exists({ _id: login.jti }),
    ]);
    if (!user || revoked) return unauthorized();

    req.user = user;
    req.loginId = login.jti;
    req.loginExpiresAt = login.exp * 1000;
    return next();
  } catch (error) {
    console.error('Authentication unavailable:', error.name);
    return res.status(503).json({
      success: false,
      message: 'Unable to check your account. Please try again.',
    });
  }
}

module.exports = { protect };
