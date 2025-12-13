require('dotenv').config();
const express = require('express');
const cors = require('cors');

const { connectDB, sequelize } = require('./db');
const authRouter = require('./routes/auth');
const networkFlowRouter = require('./routes/networkFlow');
const NetworkMonitor = require('./services/networkMonitor');
const NetworkFlow = require('./models/networkFlow');
const { initNetworkCapture, captureNetworkTraffic } = require('./middleware/networkCapture');

const app = express();
const PORT = process.env.PORT || 4000;

// Initialize network monitor (runs in background)
let networkMonitor = null;

app.use(cors({
  origin: '*', // Allow all origins (update when frontend is ready)
  credentials: false
}));
app.use(express.json());

// Capture network traffic from HTTP requests (captures stress test traffic)
app.use(captureNetworkTraffic);

app.get('/api/ping', (req, res) => res.json({ message: 'pong' }));
app.use('/api/auth', authRouter);
app.use('/api/network-flows', networkFlowRouter);

// Optional: Add endpoint to check network monitor status (for debugging)
app.get('/api/network-monitor/status', (req, res) => {
  if (!networkMonitor) {
    return res.json({ status: 'not_initialized' });
  }
  res.json(networkMonitor.getStatus());
});

app.use((req, res) => {
  res.status(404).json({ message: 'Resource not found' });
});

const start = async () => {
  await connectDB();
  
  // Sync all models including NetworkFlow
  // Use alter: true to add new columns (attack_type, label, class) if they don't exist
  await sequelize.sync({ alter: true });
  console.log('✅ Database models synced');
  
  // Start network monitoring service in background
  try {
    networkMonitor = new NetworkMonitor({
      mode: process.env.NETWORK_MONITOR_MODE || 'nodejs', // Use Node.js by default (set to 'cicflowmeter' if you have CICFlowMeter built)
      cicFlowMeterPath: process.env.CICFLOWMETER_PATH, // Path to CICFlowMeter
      saveInterval: 60000, // Save flows every 1 minute (at the start of each minute)
      interface: process.env.NETWORK_INTERFACE // Optional: set in .env
    });
    await networkMonitor.start();
    console.log('✅ Network monitor service started in background');
    
    // Initialize HTTP request capture (captures real traffic from stress tests)
    if (networkMonitor && networkMonitor.flowAnalyzer) {
      initNetworkCapture(networkMonitor);
      console.log('✅ HTTP traffic capture enabled (stress test traffic will be captured)');
    }
  } catch (error) {
    console.error('⚠️  Failed to start network monitor:', error.message);
    console.log('   Network monitoring will be disabled. Data will not be collected.');
  }
  
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`🚀 Server listening on http://localhost:${PORT}`);
  });
};

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  if (networkMonitor) {
    await networkMonitor.stop();
  }
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  if (networkMonitor) {
    await networkMonitor.stop();
  }
  process.exit(0);
});

if (require.main === module) {
  start().catch((error) => {
    console.error('Failed to start server', error);
    process.exit(1);
  });
}

module.exports = app;

