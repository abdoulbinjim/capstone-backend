const ChatMessage = require('../models/ChatMessage');

module.exports = (io) => {
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('joinRoom', ({ ticketId, userId }) => {
      const room = `ticket_${ticketId}`;
      socket.join(room);
      console.log(`${userId} joined room ${room}`);
    });

    socket.on('sendMessage', async ({ ticketId, message, sender, receiver }) => {
      const room = `ticket_${ticketId}`;
      const payload = {
        message,
        sender,
        timestamp: new Date()
      };

      // Broadcast to others in the room
      io.to(room).emit('receiveMessage', payload);

      // Save to DB
      try {
        await ChatMessage.create({
          ticketId,
          sender,
          receiver,
          message
        });
        console.log('Chat message saved');
      } catch (err) {
        console.error('Failed to save message:', err.message);
      }
    });

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });
  });
};