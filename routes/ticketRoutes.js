const express = require('express');
const {
    createTicket,
    getMyTickets,
    getAllTickets,
    updateTicket,
    assignTicket,
    escalateTicket
} = require('../controllers/ticketController');

const router = express.Router();

router.post('/create', createTicket); // Create a new ticket
router.get('/mytickets', getMyTickets); // Get tickets of logged-in user
router.get('/all', getAllTickets); // Get all tickets (for testing/dev now)
router.put('/update/:id', updateTicket); // Update ticket (status or comment)
router.put('/assign/:id', assignTicket); // Assign a ticket to a user
router.put('/escalate/:id', escalateTicket); // Escalate a ticket

module.exports = router;