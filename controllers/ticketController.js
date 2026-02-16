// controllers/ticketController.js
const { Parser } = require('json2csv');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
let sendNotification;
try {
  // optional – if you have it
  sendNotification = require('../utils/notifications');
} catch {
  sendNotification = async () => {};
}

/**
 * Helper: populate a ticket consistently
 */
const populateTicket = (query) =>
  query
    .populate('customer', 'fullname email')
    .populate('assignedTo', 'fullname email')
    .populate('updates.updatedBy', 'fullname email');

/**
 * POST /api/tickets/create
 */
exports.createTicket = async (req, res) => {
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
      updates: [
        {
          updatedBy: req.user._id,
          comment: 'Ticket created',
          status: 'Open',
        },
      ],
    });

    const populated = await populateTicket(Ticket.findById(ticket._id));
    res
      .status(201)
      .json({ status: true, message: 'Ticket created successfully', ticket: populated });
  } catch (error) {
    console.error('CREATE_TICKET_ERR:', error.message);
    res.status(500).json({ status: false, message: error.message });
  }
};

/**
 * GET /api/tickets/mytickets
 * Query: status, priority, search|q, page, limit
 */
exports.getMyTickets = async (req, res) => {
  try {
    const { status, priority, search, q, page = 1, limit = 10 } = req.query;

    const filter = { customer: req.user._id };
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    const term = (q || search || '').trim();
    if (term) {
      filter.$or = [
        { subject: { $regex: term, $options: 'i' } },
        { description: { $regex: term, $options: 'i' } },
        { referenceId: { $regex: term, $options: 'i' } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [tickets, total] = await Promise.all([
      populateTicket(
        Ticket.find(filter).sort({ updatedAt: -1, createdAt: -1 }).skip(skip).limit(Number(limit))
      ),
      Ticket.countDocuments(filter),
    ]);

    res.status(200).json({
      status: true,
      message: 'Filtered tickets fetched',
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      tickets,
    });
  } catch (error) {
    console.error('MY_TICKETS_ERR:', error.message);
    res.status(500).json({ status: false, message: error.message });
  }
};

/**
 * GET /api/tickets/all   (admin)
 * Query: status, priority, category, customer, assigned(true|false), page, limit, search|q
 */
exports.getAllTickets = async (req, res) => {
  try {
    const {
      status,
      priority,
      category,
      customer,
      assigned,
      page = 1,
      limit = 10,
      search,
      q,
    } = req.query;

    const filter = {};
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (category) filter.category = category;
    if (customer) filter.customer = customer;

    if (typeof assigned !== 'undefined') {
      // assigned=true|false
      const want = String(assigned).toLowerCase() === 'true';
      filter.assignedTo = want ? { $ne: null } : { $eq: null };
    }

    const term = (q || search || '').trim();
    if (term) {
      filter.$or = [
        { subject: { $regex: term, $options: 'i' } },
        { description: { $regex: term, $options: 'i' } },
        { referenceId: { $regex: term, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [total, tickets] = await Promise.all([
      Ticket.countDocuments(filter),
      populateTicket(
        Ticket.find(filter).sort({ updatedAt: -1, createdAt: -1 }).skip(skip).limit(parseInt(limit))
      ),
    ]);

    res.status(200).json({
      status: true,
      message: 'Tickets fetched successfully',
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      tickets,
    });
  } catch (error) {
    console.error('GET_ALL_TICKETS_ERR:', error.message);
    res.status(500).json({ status: false, message: error.message });
  }
};

/**
 * PUT /api/tickets/update/:id
 * Body: status?, comment?
 * File: attachment?
 */
exports.updateTicket = async (req, res) => {
  try {
    const ticketId = req.params.id;
    const { status, comment } = req.body;
    const attachmentPath = req.file ? req.file.path : null;

    const ticket = await Ticket.findById(ticketId);
    if (!ticket) return res.status(404).json({ status: false, message: 'Ticket not found' });

    if (status) ticket.status = status;
    if (attachmentPath) ticket.attachment = attachmentPath;

    ticket.updates.push({
      updatedBy: req.user._id,
      status,
      comment,
      attachment: attachmentPath || undefined,
    });

    await ticket.save();

    // (Optional) notify customer if updater is not the same person
    try {
      if (ticket.customer && String(req.user._id) !== String(ticket.customer)) {
        const customer = await User.findById(ticket.customer);
        await sendNotification(
          customer.email,
          `Update on your ticket: ${ticket.subject}`,
          `Status: ${status || 'Unchanged'}<br/>Comment: ${comment || 'No comment'}`
        );
      }
    } catch (e) {
      console.warn('notify customer failed:', e?.message);
    }

    const updated = await populateTicket(Ticket.findById(ticket._id));
    res
      .status(200)
      .json({ status: true, message: 'Ticket updated successfully', ticket: updated });
  } catch (error) {
    console.error('UPDATE_TICKET_ERR:', error.message);
    res.status(500).json({ status: false, message: error.message });
  }
};

/**
 * PUT /api/tickets/:id/assign
 * Admin: { assigneeId: string|null }  (null → unassign)
 * Agent: { takeOver: true }           (assigns to self)
 */
exports.assignTicket = async (req, res) => {
  try {
    const ticketId = req.params.id;
    const { assigneeId, takeOver } = req.body || {};
    const me = req.user;

    const ticket = await Ticket.findById(ticketId);
    if (!ticket) return res.status(404).json({ status: false, message: 'Ticket not found' });

    // AGENT flow: only self take-over
    if (me.role === 'agent') {
      if (!takeOver) {
        return res
          .status(403)
          .json({ status: false, message: 'Agents can only take over to themselves' });
      }
      ticket.assignedTo = me._id;
      ticket.updates.push({
        updatedBy: me._id,
        comment: 'Ticket taken over by agent',
      });
      await ticket.save();
      const populated = await populateTicket(Ticket.findById(ticket._id));
      return res.json({ status: true, message: 'Taken over', ticket: populated });
    }

    // ADMIN flow: assign to any agent or unassign (when assigneeId is null)
    if (me.role === 'admin') {
      if (!assigneeId) {
        ticket.assignedTo = undefined;
        ticket.updates.push({ updatedBy: me._id, comment: 'Ticket unassigned' });
      } else {
        const agent = await User.findById(assigneeId);
        if (!agent || agent.role !== 'agent') {
          return res
            .status(400)
            .json({ status: false, message: 'assigneeId must be a valid agent' });
        }
        ticket.assignedTo = agent._id;
        ticket.updates.push({
          updatedBy: me._id,
          comment: `Ticket assigned to ${agent.fullname || agent.email}`,
        });
      }
      await ticket.save();
      const populated = await populateTicket(Ticket.findById(ticket._id));
      return res.json({ status: true, message: 'Assignment updated', ticket: populated });
    }

    return res.status(403).json({ status: false, message: 'Forbidden' });
  } catch (error) {
    console.error('ASSIGN_ERR:', error.message);
    res.status(500).json({ status: false, message: error.message });
  }
};

/**
 * DELETE /api/tickets/:id/assign (admin only)
 */
exports.unassignTicket = async (req, res) => {
  try {
    const me = req.user;
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ status: false, message: 'Ticket not found' });
    ticket.assignedTo = undefined;
    ticket.updates.push({ updatedBy: me._id, comment: 'Ticket unassigned' });
    await ticket.save();
    const populated = await populateTicket(Ticket.findById(ticket._id));
    return res.json({ status: true, message: 'Unassigned', ticket: populated });
  } catch (error) {
    console.error('UNASSIGN_ERR:', error.message);
    res.status(500).json({ status: false, message: error.message });
  }
};

/**
 * PUT /api/tickets/escalate/:id   (user)
 */
exports.escalateTicket = async (req, res) => {
  try {
    const ticketId = req.params.id;
    const ticket = await Ticket.findById(ticketId);
    if (!ticket) return res.status(404).json({ status: false, message: 'Ticket not found' });

    ticket.escalated = true;
    ticket.status = 'Escalated';
    ticket.updates.push({
      updatedBy: req.user._id,
      status: 'Escalated',
      comment: 'Ticket escalated',
    });

    await ticket.save();

    try {
      const customer = await User.findById(ticket.customer);
      await sendNotification(
        customer.email,
        `Your ticket "${ticket.subject}" has been escalated`,
        `Status: Escalated<br/>We are working to resolve your issue.`
      );

      const admins = await User.find({ role: 'admin' });
      for (const admin of admins) {
        await sendNotification(
          admin.email,
          `Ticket Escalated: ${ticket.subject}`,
          `Escalated by: ${req.user.fullname || req.user.email}<br/>
           Reference ID: ${ticket.referenceId}`
        );
      }
    } catch (e) {
      console.warn('notify escalation failed:', e?.message);
    }

    const populated = await populateTicket(Ticket.findById(ticket._id));
    res.status(200).json({ status: true, message: 'Ticket escalated', ticket: populated });
  } catch (error) {
    console.error('ESCALATE_ERR:', error.message);
    res.status(500).json({ status: false, message: error.message });
  }
};

/**
 * GET /api/tickets/:id
 */
exports.getTicketById = async (req, res) => {
  try {
    const ticket = await populateTicket(Ticket.findById(req.params.id));
    if (!ticket) return res.status(404).json({ status: false, message: 'Ticket not found' });
    res.status(200).json({ status: true, ticket });
  } catch (err) {
    console.error('GET_TICKET_ERR:', err.message);
    res.status(500).json({ status: false, message: err.message });
  }
};

/**
 * GET /api/tickets/assigned  (agent)
 */
exports.getAssignedTickets = async (req, res) => {
  try {
    const tickets = await populateTicket(
      Ticket.find({ assignedTo: req.user._id }).sort({ updatedAt: -1 })
    );
    res.status(200).json({ status: true, message: 'Assigned tickets fetched', tickets });
  } catch (error) {
    console.error('ASSIGNED_TICKETS_ERR:', error.message);
    res.status(500).json({ status: false, message: error.message });
  }
};

/**
 * GET /api/tickets/dashboard/stats  (admin)
 * Query: from, to
 */
exports.getDashboardStats = async (req, res) => {
  try {
    const { from, to } = req.query;

    const dateFilter = {};
    if (from) dateFilter.createdAt = { ...dateFilter.createdAt, $gte: new Date(from) };
    if (to) dateFilter.createdAt = { ...dateFilter.createdAt, $lte: new Date(to) };

    const [totalTickets, totalUsers, escalatedTickets, statusBreakdown] = await Promise.all([
      Ticket.countDocuments(dateFilter),
      User.countDocuments({ role: { $ne: 'admin' } }),
      Ticket.countDocuments({ escalated: true, ...dateFilter }),
      Ticket.aggregate([
        { $match: dateFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const statusCounts = {};
    for (const s of statusBreakdown) statusCounts[s._id] = s.count;

    res.status(200).json({
      status: true,
      message: 'Dashboard stats fetched successfully',
      stats: { totalTickets, totalUsers, escalatedTickets, statusCounts },
    });
  } catch (error) {
    console.error('ADMIN_STATS_ERR:', error.message);
    res.status(500).json({ status: false, message: 'Failed to fetch stats' });
  }
};

/**
 * GET /api/tickets/agent/dashboard  (agent)
 */
exports.getAgentDashboardStats = async (req, res) => {
  try {
    const agentId = req.user._id;

    const [totalAssigned, resolvedTickets, openTickets] = await Promise.all([
      Ticket.countDocuments({ assignedTo: agentId }),
      Ticket.countDocuments({ assignedTo: agentId, status: 'Resolved' }),
      Ticket.countDocuments({ assignedTo: agentId, status: 'Open' }),
    ]);

    res.status(200).json({
      status: true,
      message: 'Agent dashboard stats fetched',
      stats: { totalAssigned, resolvedTickets, openTickets },
    });
  } catch (error) {
    console.error('AGENT_STATS_ERR:', error.message);
    res.status(500).json({ status: false, message: 'Server error' });
  }
};

/**
 * GET /api/tickets/search?ref=...  (any auth)
 */
exports.searchTicketByReference = async (req, res) => {
  try {
    const { ref } = req.query;
    if (!ref) return res.status(400).json({ status: false, message: 'Reference ID is required' });

    const ticket = await populateTicket(Ticket.findOne({ referenceId: ref }));
    if (!ticket)
      return res.status(404).json({ status: false, message: 'No ticket found with that Reference ID' });

    res.status(200).json({ status: true, message: 'Ticket found', ticket });
  } catch (error) {
    console.error('SEARCH_REF_ERR:', error.message);
    res.status(500).json({ status: false, message: 'Server error' });
  }
};

/**
 * GET /api/tickets/export?status=&priority=&category=&from=&to=&format=json|csv  (admin)
 */
exports.exportTickets = async (req, res) => {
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

    const rows = await populateTicket(Ticket.find(filter)).lean();

    if (String(format).toLowerCase() === 'csv') {
      const csvFields = [
        { label: 'Reference ID', value: 'referenceId' },
        { label: 'Subject', value: 'subject' },
        { label: 'Description', value: 'description' },
        { label: 'Category', value: 'category' },
        { label: 'Priority', value: 'priority' },
        { label: 'Status', value: 'status' },
        { label: 'Escalated', value: 'escalated' },
        { label: 'Customer Name', value: (r) => r.customer?.fullname },
        { label: 'Customer Email', value: (r) => r.customer?.email },
        { label: 'Assigned Agent', value: (r) => r.assignedTo?.fullname || '' },
        { label: 'Created At', value: (r) => r.createdAt },
      ];

      const parser = new Parser({ fields: csvFields });
      const csv = parser.parse(rows);

      res.header('Content-Type', 'text/csv');
      res.attachment('tickets_export.csv');
      return res.send(csv);
    }

    return res.status(200).json({
      status: true,
      message: 'Tickets exported',
      total: rows.length,
      tickets: rows,
    });
  } catch (error) {
    console.error('EXPORT_ERR:', error.message);
    res.status(500).json({ status: false, message: 'Failed to export tickets' });
  }
};