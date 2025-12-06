/**
 * Network Traffic Capture Middleware
 * Intercepts HTTP requests and converts them to packet-like objects
 * for flow analysis - captures real traffic from stress tests
 */

let networkMonitorInstance = null;

/**
 * Initialize network capture middleware
 * This should be called after NetworkMonitor is started
 */
function initNetworkCapture(monitorInstance) {
  networkMonitorInstance = monitorInstance;
}

/**
 * Convert HTTP request to packet-like object
 */
function requestToPacket(req) {
  const clientIP = req.ip || req.connection.remoteAddress || '127.0.0.1';
  const serverIP = req.connection.localAddress || '127.0.0.1';
  const clientPort = req.connection.remotePort || Math.floor(Math.random() * 65535);
  const serverPort = req.connection.localPort || parseInt(process.env.PORT || 4000);
  
  // Get request size
  const contentLength = parseInt(req.get('content-length') || '0');
  const headersSize = JSON.stringify(req.headers).length;
  const totalSize = contentLength + headersSize;
  
  return {
    srcIP: clientIP.replace('::ffff:', ''), // Remove IPv6 prefix if present
    dstIP: serverIP.replace('::ffff:', ''),
    srcPort: clientPort,
    dstPort: serverPort,
    protocol: 'TCP',
    length: totalSize || 100, // Default size if unknown
    headerLength: headersSize || 40,
    flags: {
      FIN: false,
      PSH: true, // HTTP requests push data
      ACK: true
    },
    windowSize: 65535,
    timestamp: Date.now(),
    method: req.method,
    path: req.path,
    userAgent: req.get('user-agent') || ''
  };
}

/**
 * Express middleware to capture network traffic
 */
function captureNetworkTraffic(req, res, next) {
  // Skip if network monitor not initialized
  if (!networkMonitorInstance || !networkMonitorInstance.flowAnalyzer) {
    return next();
  }

  // Capture request packet
  const requestPacket = requestToPacket(req);
  
  // Process packet through flow analyzer
  try {
    networkMonitorInstance.flowAnalyzer.processPacket(requestPacket);
  } catch (error) {
    // Silently fail - don't interrupt request processing
  }

  // Capture response when it's sent
  const originalSend = res.send;
  res.send = function(data) {
    // Create response packet
    const responseSize = typeof data === 'string' ? Buffer.byteLength(data) : (data?.length || 0);
    const responseHeadersSize = JSON.stringify(res.getHeaders()).length;
    
    const responsePacket = {
      srcIP: requestPacket.dstIP, // Server to client
      dstIP: requestPacket.srcIP,
      srcPort: requestPacket.dstPort,
      dstPort: requestPacket.srcPort,
      protocol: 'TCP',
      length: responseSize + responseHeadersSize || 100,
      headerLength: responseHeadersSize || 40,
      flags: {
        FIN: false,
        PSH: true,
        ACK: true
      },
      windowSize: 65535,
      timestamp: Date.now(),
      statusCode: res.statusCode
    };

    // Process response packet
    try {
      networkMonitorInstance.flowAnalyzer.processPacket(responsePacket);
    } catch (error) {
      // Silently fail
    }

    // Call original send
    return originalSend.call(this, data);
  };

  next();
}

module.exports = {
  initNetworkCapture,
  captureNetworkTraffic
};

