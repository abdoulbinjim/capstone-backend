const express = require('express');
const { auth, restrict } = require('../middlewares/auth');
const { getSummaryStats } = require('../controllers/analyticsController');

const router = express.Router();

// Admin only
router.get('/summary', auth, restrict('admin'), getSummaryStats);

module.exports = router;
