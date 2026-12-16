const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
};

function readLogin(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const login = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (!mongoose.isObjectIdOrHexString(login.sub) || typeof login.jti !== 'string' ||
        !login.jti || !Number.isFinite(login.exp)) return null;
    return login;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null;
    throw error;
  }
}

module.exports = { readLogin, cookieOptions };
