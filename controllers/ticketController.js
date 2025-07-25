const Ticket = require('../models/Ticket');
const User = require('../models/User');
const { Parser } = require('json2csv');
const sendNotification = require('../utils/notifications');

// Create a new ticket
const createTicket = async (req, res) => {
    try {
        const { subject, description, category, priority } = req.body;

        const attachmentPath = req.file ? req.file.path : null;
        const ticket = await Ticket.create({
            subject,
            description,
            category,
            priority,
            customer: req.user._id,
            attachment: attachmentPath,
            updates: [{
                updatedBy: req.user._id,
                comment: 'Ticket created',
                status: 'Open'
            }]
        });

        const populatedTicket = await Ticket.findById(ticket._id)
        .populate('customer', 'fullname email')
        .populate('assignedTo', 'fullname email')
        .populate('updates.updatedBy', 'fullname email');


        res.status(201).json({ status: true, message: 'Ticket created successfully', ticket: populatedTicket });
    } catch (error) {
        res.status(500).json({ status: false, message: error.message });
        console.log('Error in creating ticket:', error.message);
    }
};

// Get tickets for logged-in user with filtering + pagination
const getMyTickets = async (req, res) => {
    try {
        const { status, priority, search, page = 1, limit = 10 } = req.query;

        const filter = { customer: req.user._id };
        if (status) filter.status = status;
        if (priority) filter.priority = priority;
        if (search) {
    filter.$or = [
        { subject: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { referenceId: { $regex: search, $options: 'i' } }
    ];
}

        const skip = (page - 1) * limit;

        const tickets = await Ticket.find(filter)
            .populate('customer', 'fullname email')
            .populate('assignedTo', 'fullname email')
            .populate('updates.updatedBy', 'fullname email')
            .skip(Number(skip))
            .limit(Number(limit));

        const total = await Ticket.countDocuments(filter);

        res.status(200).json({
            status: true,
            message: 'Filtered tickets fetched',
            total,
            page: Number(page),
            totalPages: Math.ceil(total / limit),
            tickets
        });

    } catch (error) {
        res.status(500).json({ status: false, message: error.message });
        console.log('Error in getting Tickets:', error.message);
    }
};

// Get all tickets (no role check)
const getAllTickets = async (req, res) => {
    try {
        const { status, priority, category, customer, page = 1, limit = 10, search } = req.query;

        // Build filter object
        const filter = {};
        if (status) filter.status = status;
        if (priority) filter.priority = priority;
        if (category) filter.category = category;
        if (customer) filter.customer = customer;
        if (search) {
            filter.$or = [
                { subject: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } }
            ];
        }

        // Pagination options
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const total = await Ticket.countDocuments(filter);
        const tickets = await Ticket.find(filter)
            .populate('customer', 'fullname email')
            .populate('assignedTo', 'fullname email')
            .populate('updates.updatedBy', 'fullname email')
            .skip(skip)
            .limit(parseInt(limit));

        res.status(200).json({
            status: true,
            message: 'Tickets fetched successfully',
            total,
            page: parseInt(page),
            pages: Math.ceil(total / limit),
            tickets
        });
    } catch (error) {
        console.error('Error in getAllTickets:', error.message);
        res.status(500).json({ status: false, message: error.message });
    }
};

// Update ticket (status/comment)
const updateTicket = async (req, res) => {
    try {
        const ticketId = req.params.id;
        const { status, comment } = req.body;
        const attachmentPath = req.file ? req.file.path : null;

        const ticket = await Ticket.findById(ticketId);
        if (!ticket) {
            return res.status(404).json({ status: false, message: 'Ticket not found' });
        }

        if (status) ticket.status = status;

        ticket.updates.push({
            updatedBy: req.user._id,
            status,
            comment,
            attachment: attachmentPath
        });

        await ticket.save();
        
        if (ticket.customer && req.user._id.toString() !== ticket.customer.toString()) {
            const customer = await User.findById(ticket.customer);
            await sendNotification(
                customer.email,
                `Update on your ticket: ${ticket.subject}`,
                `Status: ${status || 'Unchanged'}<br>Comment: ${comment || 'No comment'}`
            );
        }

        const updated = await Ticket.findById(ticket._id)
        .populate('customer', 'fullname email')
        .populate('assignedTo', 'fullname email')
        .populate('updates.updatedBy', 'fullname email');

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
        .populate('customer', 'fullname email')
        .populate('assignedTo', 'fullname email')
        .populate('updates.updatedBy', 'fullname email');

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
        
        const customer = await User.findById(ticket.customer);
        await sendNotification(
            customer.email,
            `Your ticket "${ticket.subject}" has been escalated`,
            `Status: Escalated<br>We are working to resolve your issue.`
        );

        const admins = await User.find({ role: 'admin' });
        for (const admin of admins) {
            await sendNotification(
                admin.email,
                `Ticket Escalated: ${ticket.subject}`,
                `A ticket has been escalated by ${req.user.fullname}<br><br>
                Reference ID: ${ticket.referenceId}<br>
                Description: ${ticket.description}`
            );
        }

        const updated = await Ticket.findById(ticket._id)
        .populate('customer', 'fullname email')
        .populate('assignedTo', 'fullname email')
        .populate('updates.updatedBy', 'fullname email');

        res.status(200).json({ status: true, message: 'Ticket escalated', ticket: updated });
    } catch (error) {
        res.status(500).json({ status: false, message: error.message });
        console.log('Error in escalating ticket:', error.message);
    }
};

const getTicketById = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate('customer', 'fullname email')
      .populate('assignedTo', 'fullname email')
      .populate('updates.updatedBy', 'fullname email');

    if (!ticket) return res.status(404).json({ status: false, message: 'Ticket not found' });

    res.status(200).json({ status: true, ticket });
  } catch (err) {
    res.status(500).json({ status: false, message: err.message });
    console.log('Error in getTicketById:', err.message);
  }
};

const getAssignedTickets = async (req, res) => {
    try {
        const tickets = await Ticket.find({ assignedTo: req.user._id })
            .populate('customer', 'fullname email')
            .populate('assignedTo', 'fullname email')
            .populate('updates.updatedBy', 'fullname email');

        res.status(200).json({ status: true, message: 'Assigned tickets fetched', tickets });
    } catch (error) {
        res.status(500).json({ status: false, message: error.message });
    }
};

// Admin Dashboard Stats
const getDashboardStats = async (req, res) => {
    try {
        const { from, to } = req.query;

        const dateFilter = {};
        if (from) dateFilter.createdAt = { ...dateFilter.createdAt, $gte: new Date(from) };
        if (to) dateFilter.createdAt = { ...dateFilter.createdAt, $lte: new Date(to) };

        const totalTickets = await Ticket.countDocuments(dateFilter);
        const totalUsers = await User.countDocuments({ role: { $ne: 'admin' } });
        const escalatedTickets = await Ticket.countDocuments({ escalated: true, ...dateFilter });

        const statusBreakdown = await Ticket.aggregate([
            { $match: dateFilter },
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);

        const statusCounts = {};
        statusBreakdown.forEach(item => {
            statusCounts[item._id] = item.count;
        });

        res.status(200).json({
            status: true,
            message: 'Dashboard stats fetched successfully',
            stats: {
                totalTickets,
                totalUsers,
                escalatedTickets,
                statusCounts
            }
        });
    } catch (error) {
        console.log('Error in getting Dashboard Stats:', error.message);
        res.status(500).json({ status: false, message: 'Failed to fetch stats' });
    }
};

const getAgentDashboardStats = async (req, res) => {
    try {
        const agentId = req.user._id;

        const totalAssigned = await Ticket.countDocuments({ assignedTo: agentId });
        const resolvedTickets = await Ticket.countDocuments({ assignedTo: agentId, status: 'Resolved' });
        const openTickets = await Ticket.countDocuments({ assignedTo: agentId, status: 'Open' });

        res.status(200).json({
            status: true,
            message: 'Agent dashboard stats fetched',
            stats: {
                totalAssigned,
                resolvedTickets,
                openTickets
            }
        });
    } catch (error) {
        console.error('Error in getAgentDashboardStats:', error.message);
        res.status(500).json({ status: false, message: 'Server error' });
    }
};

const searchTicketByReference = async (req, res) => {
    try {
        const { ref } = req.query;
        if (!ref) {
            return res.status(400).json({ status: false, message: 'Reference ID is required' });
        }

        const ticket = await Ticket.findOne({ referenceId: ref })
            .populate('customer', 'fullname email')
            .populate('assignedTo', 'fullname email')
            .populate('updates.updatedBy', 'fullname email');

        if (!ticket) {
            return res.status(404).json({ status: false, message: 'No ticket found with that Reference ID' });
        }

        res.status(200).json({ status: true, message: 'Ticket found', ticket });
    } catch (error) {
        console.error('Error in searchTicketByReference:', error.message);
        res.status(500).json({ status: false, message: 'Server error' });
    }
};

const exportTickets = async (req, res) => {
    try {
        const { status, priority, category, from, to, format = 'json' } = req.query;

        const filter = {};
        if (status) filter.status = status;
        if (priority) filter.priority = priority;
        if (category) filter.category = category;

        if (from || to) {
            filter.createdAt = {};
            if (from) filter.createdAt.$gte = new Date(from);
            if (to) filter.createdAt.$lte = new Date(to);
        }

        const tickets = await Ticket.find(filter)
            .populate('customer', 'fullname email')
            .populate('assignedTo', 'fullname email')
            .lean();

        if (format === 'csv') {
            const csvFields = [
                { label: 'Reference ID', value: 'referenceId' },
                { label: 'Subject', value: 'subject' },
                { label: 'Description', value: 'description' },
                { label: 'Category', value: 'category' },
                { label: 'Priority', value: 'priority' },
                { label: 'Status', value: 'status' },
                { label: 'Escalated', value: 'escalated' },
                { label: 'Customer Name', value: row => row.customer?.fullname },
                { label: 'Customer Email', value: row => row.customer?.email },
                { label: 'Assigned Agent', value: row => row.assignedTo?.fullname || '' },
                { label: 'Created At', value: 'createdAt' }
            ];

            const parser = new Parser({ fields: csvFields });
            const csv = parser.parse(tickets);

            res.header('Content-Type', 'text/csv');
            res.attachment('tickets_export.csv');
            return res.send(csv);
        }

        // Default JSON
        res.status(200).json({
            status: true,
            message: 'Tickets exported',
            total: tickets.length,
            tickets
        });
    } catch (error) {
        console.error('Error in exportTickets:', error.message);
        res.status(500).json({ status: false, message: 'Failed to export tickets' });
    }
};

module.exports = {
    createTicket,
    getMyTickets,
    getAllTickets,
    updateTicket,
    assignTicket,
    escalateTicket,
    getTicketById,
    getAssignedTickets,
    getDashboardStats,
    getAgentDashboardStats,
    searchTicketByReference,
    exportTickets
};