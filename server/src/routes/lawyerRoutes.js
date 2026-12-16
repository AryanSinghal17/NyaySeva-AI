const express = require('express');
const { getLawyers } = require('../controllers/lawyerController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', protect, (req, res) => {
  return getLawyers(req, res);
});

module.exports = router;