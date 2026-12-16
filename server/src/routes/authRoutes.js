const express = require('express');
const { signup, login, logout } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/signup', (req, res) => {
  return signup(req, res);
});

router.post('/login', (req, res) => {
  return login(req, res);
});

router.post('/logout', (req, res) => {
  return logout(req, res);
});

router.get('/me', protect, (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone ?? null,
    },
  });
});

module.exports = router;
