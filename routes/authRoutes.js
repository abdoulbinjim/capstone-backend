// routes/authRoutes.js
const express = require('express');
const router = express.Router();

const {
  signup,
  login,
  logout,
  verifyAccount,
  resendVerification,
  forgotPassword,
  resetPassword,
} = require('../controllers/authController');

// PUBLIC
router.post('/signup', signup);
router.post('/login', login);

// account verification
router.post('/verify', verifyAccount);
router.post('/verify/resend', resendVerification);

// password reset
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

// logout (can be GET or POST; POST avoids accidental crawlers)
router.post('/logout', logout);

module.exports = router;