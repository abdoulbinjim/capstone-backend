const express = require('express');
const router = express.Router();
const { auth } = require('../middlewares/auth');
const upload = require('../middlewares/upload');
const { uploadProfilePicture } = require('../controllers/uploadController');

router.put('/profile', auth, upload.single('profilePicture'), uploadProfilePicture);

module.exports = router;