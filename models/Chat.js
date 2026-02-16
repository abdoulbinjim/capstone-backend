// models/Chat.js
const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String, // keep as string to avoid coupling to Ticket model shape
      required: true,
      index: true
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    senderName: {
      type: String,
      default: 'User'
    },
    content: {
      type: String,
      required: true,
      trim: true
    }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('Chat', chatSchema);