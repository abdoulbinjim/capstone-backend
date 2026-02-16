// controllers/chatController.js
const mongoose = require('mongoose');
const Chat = require('../models/Chat');
const Ticket = require('../models/Ticket'); // if you have it; safe to keep even if not used

/**
 * GET /api/chats/:ticketId
 * Returns messages for a ticket (newest last)
 */
const getChatMessages = async (req, res) => {
  const { ticketId } = req.params;

  if (!ticketId) {
    return res.status(400).json({ status: false, message: 'ticketId is required' });
  }

  try {
    const messages = await Chat
      .find({ ticketId })
      .sort({ createdAt: 1 }) // oldest first
      .select('-__v');

    return res.json({
      status: true,
      messages: messages.map(m => ({
        _id: m._id,
        ticketId: m.ticketId,
        sender: m.sender,
        senderName: m.senderName,
        content: m.content,
        createdAt: m.createdAt
      }))
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

/**
 * POST /api/chats
 * Body: { ticketId, content }
 * Creates a new message from the authenticated user
 */
const sendChatMessage = async (req, res) => {
  const { ticketId, content } = req.body;

  if (!ticketId || !content || !content.trim()) {
    return res.status(400).json({ status: false, message: 'ticketId and content are required' });
  }

  try {
    const msg = await Chat.create({
      ticketId,
      sender: req.user._id,
      senderName: req.user.fullname || req.user.email || 'User',
      content: content.trim()
    });

    return res.status(201).json({
      status: true,
      message: {
        _id: msg._id,
        ticketId: msg.ticketId,
        sender: msg.sender,
        senderName: msg.senderName,
        content: msg.content,
        createdAt: msg.createdAt
      }
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

module.exports = { getChatMessages, sendChatMessage };