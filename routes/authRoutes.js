const express = require('express');
const router = express.Router();
const {
    signup,
    login,
    logout,
    verifyAccount,
    forgotPassword,
    resetPassword
} = require('../controllers/authController');

// PUBLIC ROUTES
router.post('/signup', signup);
router.post('/login', login);
router.get('/logout', logout);
router.post('/verify', verifyAccount);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

module.exports = router;