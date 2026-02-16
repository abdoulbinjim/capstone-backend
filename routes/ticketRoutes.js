// routes/ticketRoutes.js
const express = require('express');
const router = express.Router();

const upload = require('../utils/multer');
const { auth, restrict } = require('../middlewares/auth');

const ctrl = require('../controllers/ticketController');

// ---------- CREATE ----------
router.post('/create', auth, upload.single('attachment'), ctrl.createTicket);

// ---------- COMPATIBILITY/LIST ENDPOINTS ----------
// Many UIs call GET /api/tickets for listing.
// Make it smart: admin → all tickets; others → my tickets.
router.get('/', auth, (req, res, next) => {
  if (req.user?.role === 'admin') return ctrl.getAllTickets(req, res, next);
  return ctrl.getMyTickets(req, res, next);
});

// Extra aliases some UIs use
router.get('/list', auth, (req, res, next) => {
  if (req.user?.role === 'admin') return ctrl.getAllTickets(req, res, next);
  return ctrl.getMyTickets(req, res, next);
});

// Explicit admin list (kept)
router.get('/all', auth, restrict('admin'), ctrl.getAllTickets);

// ---------- UPDATE ----------
router.put('/update/:id', auth, upload.single('attachment'), ctrl.updateTicket);

// ---------- ASSIGNMENT ----------
// Admin: { assigneeId?: string|null }
// Agent: { takeOver: true }
router.put('/:id/assign', auth, ctrl.assignTicket);
router.delete('/:id/assign', auth, restrict('admin'), ctrl.unassignTicket);

// ---------- ESCALATE ----------
router.put('/escalate/:id', auth, restrict('user'), ctrl.escalateTicket);

// ---------- AGENT ----------
router.get('/assigned', auth, restrict('agent'), ctrl.getAssignedTickets);
router.get('/agent/dashboard', auth, restrict('agent'), ctrl.getAgentDashboardStats);

// ---------- ADMIN DASH ----------
router.get('/dashboard/stats', auth, restrict('admin'), ctrl.getDashboardStats);

// ---------- LOOKUP / EXPORT ----------
router.get('/search', auth, ctrl.searchTicketByReference);
router.get('/export', auth, restrict('admin'), ctrl.exportTickets);

// ---------- BY ID (keep LAST) ----------
router.get('/:id', auth, ctrl.getTicketById);

module.exports = router;