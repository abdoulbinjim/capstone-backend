// import packages
const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
    referenceId: {
        type: String,
        required: true,
        unique: true,
        default: () => 'TCKT-' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5).toUpperCase()
    },

    subject: {
        type: String,
        required: [true, 'Ticket subject is required']
    },

    description: {
        type: String,
        required: [true, 'Ticket description is required']
    },

    category: {
        type: String,
        enum: ['Technical', 'Billing', 'Account', 'General'],
        default: 'General'
    },

    priority: {
        type: String,
        enum: ['Low', 'Medium', 'High', 'Urgent'],
        default: 'Low'
    },

    status: {
        type: String,
        enum: ['Open', 'In Progress', 'Escalated', 'Resolved', 'Closed'],
        default: 'Open'
    },

    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },

    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User', // support agent
        default: null
    },

    escalated: {
        type: Boolean,
        default: false
    },

    attachments: [
        {
            filename: String,
            url: String
        }
    ],

    updates: [
        {
            updatedBy: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User'
            },
            status: String,
            comment: String,
            timestamp: {
                type: Date,
                default: Date.now
            }
        }
    ],

    createdAt: {
        type: Date,
        default: Date.now
    },

    updatedAt: {
        type: Date,
        default: Date.now
    }
});

// Automatically update `updatedAt` on any save
ticketSchema.pre('save', function (next) {
    this.updatedAt = Date.now();
    next();
});

module.exports = mongoose.model('Ticket', ticketSchema); // to export file