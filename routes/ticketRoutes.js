const upload = require('../utils/multer');
const express = require('express');
const { auth, restrict } = require('../middlewares/auth');
const {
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
} = require('../controllers/ticketController');

const router = express.Router();

router.post('/create', auth, upload.single('attachment'), createTicket); // Create a new ticket
router.get('/mytickets', auth, getMyTickets); // Get tickets of logged-in user
router.get('/all', auth, restrict('admin'), getAllTickets); // Get all tickets (for admin)
router.put('/update/:id', auth, upload.single('attachment'), updateTicket); // Update ticket (status or comment)
router.put('/assign/:id', auth, restrict('admin'), assignTicket); // Assign a ticket to a user (for admin)
router.put('/escalate/:id', auth, restrict('user'), escalateTicket); // Escalate a ticket (for user)
router.get('/assigned', auth, restrict('agent'), getAssignedTickets); //New endpoint
router.get('/dashboard/stats', auth, restrict('admin'), getDashboardStats);
router.get('/agent/dashboard', auth, restrict('agent'), getAgentDashboardStats);
router.get('/search', auth, searchTicketByReference);
router.get('/export', auth, restrict('admin'), exportTickets);
router.get('/:id', auth, getTicketById); // New endpoint

module.exports = router;