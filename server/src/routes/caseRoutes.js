const express = require('express');
const {
  createCase,
  getMyCases,
  getCaseById,
  getCaseActivity,
  updateCase,
  deleteCase,
} = require('../controllers/caseController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', protect, (req, res) => {
  return createCase(req, res);
});

router.get('/', protect, (req, res) => {
  return getMyCases(req, res);
});

router.get('/:id/activity', protect, getCaseActivity);

router.get('/:id', protect, (req, res) => {
  return getCaseById(req, res);
});

router.patch('/:id', protect, (req, res) => {
  return updateCase(req, res);
});

router.delete('/:id', protect, (req, res) => {
  return deleteCase(req, res);
});

module.exports = router;
