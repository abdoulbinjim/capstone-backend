const express = require('express');
const { auth } = require('../middlewares/auth');
const { getChatMessages, sendChatMessage } = require('../controllers/chatController');

const router = express.Router();

router.get('/:ticketId', auth, getChatMessages);
router.post('/', auth, sendChatMessage);

module.exports = router;
