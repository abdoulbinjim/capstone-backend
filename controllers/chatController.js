const ChatMessage = require('../models/ChatMessage');

exports.sendChatMessage = async (req, res) => {
  try {
    const { ticketId, receiverId, message } = req.body;

    const chat = await ChatMessage.create({
      ticketId,
      sender: req.user._id,
      receiver: receiverId,
      message
    });

    res.status(201).json({
      success: true,
      message: 'Chat message sent successfully',
      data: chat
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({
      success: false,
      message: 'Failed to send chat message'
    });
  }
};

exports.getChatMessages = async (req, res) => {
  const { ticketId } = req.params;

  try {
    const messages = await ChatMessage.find({ ticketId })
      .populate('sender', 'fullName email') // optional
      .populate('receiver', 'fullName email') // optional
      .sort({ timestamp: 1 }); // oldest to newest

    res.status(200).json({ success: true, data: messages });
  } catch (err) {
    console.error('Error fetching chat messages:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch messages' });
  }
};