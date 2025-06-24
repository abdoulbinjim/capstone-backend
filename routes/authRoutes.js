const express = require('express');
const { signup, login, logout, verifyuser, forgotpassword, resetpassword } = require('../controllers/authControllers');

const router = express.Router();

router.post('/signup', signup); // create account
router.post('/login', login); // login account
router.post('/logout', logout); // logout
router.post('/verify', verifyuser) // verify account
router.post('/forgotpassword', forgotpassword); // forgot password
router.post('/resetpassword', resetpassword); // reset password

module.exports = router;