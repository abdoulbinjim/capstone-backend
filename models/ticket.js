// models/Ticket.js
const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema(
  {
    referenceId: {
      type: String,
      required: true,
      unique: true,
      default: () => 'TCKT-' + Date.now().toString(36).toUpperCase().slice(-5),
    },

    subject: { type: String, required: true },
    description: { type: String, required: true },

    category: {
      type: String,
      enum: ['Technical', 'Billing', 'Account', 'General'],
      default: 'General',
    },

    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Urgent'],
      default: 'Low',
    },

    status: {
      type: String,
      enum: ['Open', 'In Progress', 'Escalated', 'Resolved', 'Closed'],
      default: 'Open',
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    escalated: { type: Boolean, default: false },

    // top-level attachment used by createTicket/updateTicket
    attachment: { type: String, default: null },

    updates: [
      {
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        status: String,
        comment: String,
        attachment: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

ticketSchema.index({ subject: 'text', description: 'text' });

module.exports = mongoose.model('Ticket', ticketSchema);