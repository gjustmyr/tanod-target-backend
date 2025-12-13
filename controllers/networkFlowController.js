const NetworkFlow = require('../models/networkFlow');
const { Op } = require('sequelize');

/**
 * Get all network flows with pagination and filtering
 */
async function getFlows(req, res) {
  try {
    const { 
      page = 1, 
      limit = 50, 
      attackType, 
      label,
      startDate,
      endDate 
    } = req.query;

    const offset = (page - 1) * limit;
    const where = {};

    // Filter by attack type if provided
    if (attackType && attackType !== 'all') {
      where.attackType = attackType;
    }

    // Filter by label (benign/malicious) if provided
    if (label && label !== 'all') {
      where.label = label;
    }

    // Filter by date range if provided
    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) where.timestamp[Op.gte] = new Date(startDate);
      if (endDate) where.timestamp[Op.lte] = new Date(endDate);
    }

    const { count, rows } = await NetworkFlow.findAndCountAll({
      where,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['timestamp', 'DESC']]
    });

    res.json({
      flows: rows,
      total: count,
      page: parseInt(page),
      totalPages: Math.ceil(count / limit)
    });
  } catch (error) {
    console.error('Error fetching flows:', error);
    res.status(500).json({ error: 'Failed to fetch network flows' });
  }
}

/**
 * Get network flow statistics
 */
async function getStats(req, res) {
  try {
    const { timeRange = '1h' } = req.query;

    // Calculate time range
    const now = new Date();
    let startTime = new Date();
    
    switch (timeRange) {
      case '5m':
        startTime.setMinutes(now.getMinutes() - 5);
        break;
      case '15m':
        startTime.setMinutes(now.getMinutes() - 15);
        break;
      case '1h':
        startTime.setHours(now.getHours() - 1);
        break;
      case '24h':
        startTime.setHours(now.getHours() - 24);
        break;
      case '7d':
        startTime.setDate(now.getDate() - 7);
        break;
      default:
        startTime.setHours(now.getHours() - 1);
    }

    // Get total flows
    const totalFlows = await NetworkFlow.count({
      where: {
        timestamp: { [Op.gte]: startTime }
      }
    });

    // Get benign vs malicious counts
    const benignCount = await NetworkFlow.count({
      where: {
        timestamp: { [Op.gte]: startTime },
        label: 'BENIGN'
      }
    });

    const maliciousCount = totalFlows - benignCount;

    // Get attack types distribution
    const attackTypes = await NetworkFlow.findAll({
      where: {
        timestamp: { [Op.gte]: startTime },
        attackType: { [Op.ne]: null }
      },
      attributes: [
        'attackType',
        [NetworkFlow.sequelize.fn('COUNT', '*'), 'count']
      ],
      group: ['attackType'],
      raw: true
    });

    // Get flows per protocol
    const protocols = await NetworkFlow.findAll({
      where: {
        timestamp: { [Op.gte]: startTime }
      },
      attributes: [
        'protocol',
        [NetworkFlow.sequelize.fn('COUNT', '*'), 'count']
      ],
      group: ['protocol'],
      raw: true
    });

    res.json({
      timeRange,
      totalFlows,
      benignCount,
      maliciousCount,
      attackTypes: attackTypes.map(at => ({
        type: at.attackType,
        count: parseInt(at.count)
      })),
      protocols: protocols.map(p => ({
        protocol: p.protocol || 'unknown',
        count: parseInt(p.count)
      }))
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
}

/**
 * Get recent attacks/threats
 */
async function getRecentAttacks(req, res) {
  try {
    const { limit = 20 } = req.query;

    const attacks = await NetworkFlow.findAll({
      where: {
        label: { [Op.ne]: 'BENIGN' },
        attackType: { [Op.ne]: null }
      },
      limit: parseInt(limit),
      order: [['timestamp', 'DESC']],
      attributes: [
        'id',
        'sourceIP',
        'destinationIP',
        'sourcePort',
        'destinationPort',
        'protocol',
        'attackType',
        'label',
        'timestamp'
      ]
    });

    res.json({ attacks });
  } catch (error) {
    console.error('Error fetching recent attacks:', error);
    res.status(500).json({ error: 'Failed to fetch recent attacks' });
  }
}

/**
 * Get a single flow by ID with all details
 */
async function getFlowById(req, res) {
  try {
    const { id } = req.params;

    const flow = await NetworkFlow.findByPk(id);

    if (!flow) {
      return res.status(404).json({ error: 'Flow not found' });
    }

    res.json({ flow });
  } catch (error) {
    console.error('Error fetching flow:', error);
    res.status(500).json({ error: 'Failed to fetch flow details' });
  }
}

/**
 * Get real-time flow metrics (last minute data)
 */
async function getRealtimeMetrics(req, res) {
  try {
    const oneMinuteAgo = new Date(Date.now() - 60000);

    const recentFlows = await NetworkFlow.count({
      where: {
        timestamp: { [Op.gte]: oneMinuteAgo }
      }
    });

    const recentAttacks = await NetworkFlow.count({
      where: {
        timestamp: { [Op.gte]: oneMinuteAgo },
        label: { [Op.ne]: 'BENIGN' }
      }
    });

    // Get top source IPs in last minute
    const topSourceIPs = await NetworkFlow.findAll({
      where: {
        timestamp: { [Op.gte]: oneMinuteAgo }
      },
      attributes: [
        'sourceIP',
        [NetworkFlow.sequelize.fn('COUNT', '*'), 'count']
      ],
      group: ['sourceIP'],
      order: [[NetworkFlow.sequelize.fn('COUNT', '*'), 'DESC']],
      limit: 5,
      raw: true
    });

    res.json({
      flowsPerMinute: recentFlows,
      attacksPerMinute: recentAttacks,
      topSourceIPs: topSourceIPs.map(ip => ({
        ip: ip.sourceIP,
        count: parseInt(ip.count)
      }))
    });
  } catch (error) {
    console.error('Error fetching realtime metrics:', error);
    res.status(500).json({ error: 'Failed to fetch realtime metrics' });
  }
}

module.exports = {
  getFlows,
  getStats,
  getRecentAttacks,
  getFlowById,
  getRealtimeMetrics
};
