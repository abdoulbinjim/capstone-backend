const cron = require('node-cron');
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const sendNotification = require('../utils/notifications');

// Schedule daily job at 8:00 AM - 8:05 AM
const agentSummaryJob = cron.schedule('0-5 8 * * *', async () => {
  try {
    const agents = await User.find({ role: 'agent' });

    for (const agent of agents) {
      const [total, open, resolved, escalated] = await Promise.all([
        Ticket.countDocuments({ assignedTo: agent._id }),
        Ticket.countDocuments({ assignedTo: agent._id, status: 'Open' }),
        Ticket.countDocuments({ assignedTo: agent._id, status: 'Resolved' }),
        Ticket.countDocuments({ assignedTo: agent._id, status: 'Escalated' }),
      ]);

      const html = `
        <p>Good morning ${agent.fullname},</p>
        <p>Here is your ticket summary for today:</p>
        <ul>
          <li>Total assigned: <b>${total}</b></li>
          <li>Open: <b>${open}</b></li>
          <li>Resolved: <b>${resolved}</b></li>
          <li>Escalated: <b>${escalated}</b></li>
        </ul>
        <p>Login to your dashboard for details.</p>
      `;

      await sendNotification(agent.email, 'Your Daily Ticket Summary', html);
    }

    console.log('Daily agent summaries sent ✅');
  } catch (error) {
    console.error('Error sending agent summaries:', error?.message || error);
  }
});

// Export and fire on boot
module.exports = agentSummaryJob;
