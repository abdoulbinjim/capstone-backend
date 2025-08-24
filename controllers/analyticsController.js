const User = require('../models/User');
const Ticket = require('../models/Ticket');
const ChatMessage = require('../models/ChatMessage');

exports.getSummaryStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalTickets = await Ticket.countDocuments();
    const openTickets = await Ticket.countDocuments({ status: 'open' });
    const closedTickets = await Ticket.countDocuments({ status: 'closed' });
    const totalChats = await ChatMessage.countDocuments();

    const usersByRole = await User.aggregate([
      { $group: { _id: "$role", count: { $sum: 1 } } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalTickets,
        openTickets,
        closedTickets,
        totalChats,
        usersByRole
      }
    });
  } catch (err) {
    console.error("Error fetching analytics summary:", err.message);
    res.status(500).json({ success: false, message: "Failed to fetch stats" });
  }
};
