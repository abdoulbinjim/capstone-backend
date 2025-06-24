const Ticket = require('../models/ticket');
const User = require('../models/user');

// Create a new ticket
const createTicket = async (req, res) => {
    try {
        const { subject, description, category, priority } = req.body;

        const ticket = await Ticket.create({
            subject,
            description,
            category,
            priority,
            customer: req.user._id,
            updates: [{
                updatedBy: req.user._id,
                comment: 'Ticket created',
                status: 'Open'
            }]
        });

        const populatedTicket = await Ticket.findById(ticket._id)
            .populate('customer', 'name email')
            .populate('assignedTo', 'name email')
            .populate('updates.updatedBy', 'name email');

        res.status(201).json({ status: true, message: 'Ticket created successfully', ticket: populatedTicket });
    } catch (error) {
        res.status(500).json({ status: false, message: error.message });
        console.log('Error in creating ticket:', error.message);
    }
};

// Get tickets for logged-in user
const getMyTickets = async (req, res) => {
    try {
        const tickets = await Ticket.find({ customer: req.user._id })
            .populate('customer', 'name email')
            .populate('assignedTo', 'name email')
            .populate('updates.updatedBy', 'name email');

        res.status(200).json({ status: true, message: 'User tickets fetched', tickets });
    } catch (error) {
        res.status(500).json({ status: false, message: error.message });
        console.log('Error in getting user tickets:', error.message);
    }
};

// Get all tickets (no role check)
const getAllTickets = async (req, res) => {
    try {
        const tickets = await Ticket.find()
            .populate('customer', 'name email')
            .populate('assignedTo', 'name email')
            .populate('updates.updatedBy', 'name email');

        res.status(200).json({ status: true, message: 'All tickets fetched', tickets });
    } catch (error) {
        res.status(500).json({ status: false, message: error.message });
        console.log('Error in getting all tickets:', error.message);
    }
};

// Update ticket (status/comment)
const updateTicket = async (req, res) => {
    try {
        const ticketId = req.params.id;
        const { status, comment } = req.body;

        const ticket = await Ticket.findById(ticketId);
        if (!ticket) {
            return res.status(404).json({ status: false, message: 'Ticket not found' });
        }

        if (status) ticket.status = status;

        ticket.updates.push({
            updatedBy: req.user._id,
            status,
            comment
        });

        await ticket.save();

        const updated = await Ticket.findById(ticket._id)
            .populate('customer', 'name email')
            .populate('assignedTo', 'name email')
            .populate('updates.updatedBy', 'name email');

        res.status(200).json({ status: true, message: 'Ticket updated successfully', ticket: updated });
    } catch (error) {
        res.status(500).json({ status: false, message: error.message });
        console.log('Error in updating ticket:', error.message);
    }
};

// Assign ticket to a user
const assignTicket = async (req, res) => {
    try {
        const ticketId = req.params.id;
        const { userId } = req.body;

        const user = await User.findById(userId);
        if (!user) {
            return res.status(400).json({ status: false, message: 'Invalid user selected' });
        }

        const ticket = await Ticket.findById(ticketId);
        if (!ticket) {
            return res.status(404).json({ status: false, message: 'Ticket not found' });
        }

        ticket.assignedTo = user._id;
        ticket.updates.push({
            updatedBy: req.user._id,
            comment: `Ticket assigned to ${user.name}`
        });

        await ticket.save();

        const updated = await Ticket.findById(ticket._id)
            .populate('customer', 'name email')
            .populate('assignedTo', 'name email')
            .populate('updates.updatedBy', 'name email');

        res.status(200).json({ status: true, message: 'Ticket assigned successfully', ticket: updated });
    } catch (error) {
        res.status(500).json({ status: false, message: error.message });
        console.log('Error in assigning ticket:', error.message);
    }
};

// Escalate ticket (no role check)
const escalateTicket = async (req, res) => {
    try {
        const ticketId = req.params.id;

        const ticket = await Ticket.findById(ticketId);
        if (!ticket) {
            return res.status(404).json({ status: false, message: 'Ticket not found' });
        }

        ticket.escalated = true;
        ticket.status = 'Escalated';
        ticket.updates.push({
            updatedBy: req.user._id,
            status: 'Escalated',
            comment: 'Ticket escalated'
        });

        await ticket.save();

        const updated = await Ticket.findById(ticket._id)
            .populate('customer', 'name email')
            .populate('assignedTo', 'name email')
            .populate('updates.updatedBy', 'name email');

        res.status(200).json({ status: true, message: 'Ticket escalated', ticket: updated });
    } catch (error) {
        res.status(500).json({ status: false, message: error.message });
        console.log('Error in escalating ticket:', error.message);
    }
};

module.exports = {
    createTicket,
    getMyTickets,
    getAllTickets,
    updateTicket,
    assignTicket,
    escalateTicket
};