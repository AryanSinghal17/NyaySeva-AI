const express = require('express');
const {
  createConsultation,
  getMyConsultations,
  cancelConsultation,
  getAvailableSlots,
} = require('../controllers/consultationController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', protect, (req, res) => {
  return createConsultation(req, res);
});

router.get('/', protect, (req, res) => {
  return getMyConsultations(req, res);
});

router.get('/available-slots', protect, (req, res) => {
  return getAvailableSlots(req, res);
});

router.patch('/:id/cancel', protect, (req, res) => {
  return cancelConsultation(req, res);
});

module.exports = router;
