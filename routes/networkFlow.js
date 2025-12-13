const express = require('express');
const {
  getFlows,
  getStats,
  getRecentAttacks,
  getFlowById,
  getRealtimeMetrics
} = require('../controllers/networkFlowController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Apply authentication to all network flow routes
router.use(authenticate);

// Get all flows with filtering and pagination
router.get('/', getFlows);

// Get statistics
router.get('/stats', getStats);

// Get recent attacks/threats
router.get('/attacks', getRecentAttacks);

// Get realtime metrics
router.get('/realtime', getRealtimeMetrics);

// Get specific flow by ID
router.get('/:id', getFlowById);

module.exports = router;
