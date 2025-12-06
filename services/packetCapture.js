/**
 * Packet Capture Service
 * Captures network packets from the system interface
 * Note: Requires appropriate permissions (sudo/administrator)
 */

const os = require('os');
const { exec } = require('child_process');
const fs = require('fs').promises;
const path = require('path');

class PacketCapture {
  constructor(options = {}) {
    this.interface = options.interface || this.detectInterface();
    this.isCapturing = false;
    this.captureProcess = null;
    this.outputDir = options.outputDir || path.join(__dirname, '../temp/captures');
    this.packetHandler = null;
  }

  /**
   * Detect the primary network interface
   */
  detectInterface() {
    const platform = os.platform();
    const interfaces = os.networkInterfaces();
    
    // Prefer Ethernet or WiFi interfaces
    for (const [name, addrs] of Object.entries(interfaces)) {
      if (name.includes('eth') || name.includes('en') || name.includes('wlan') || name.includes('Wi-Fi')) {
        for (const addr of addrs) {
          if (!addr.internal && addr.family === 'IPv4') {
            return name;
          }
        }
      }
    }
    
    // Fallback to first non-internal interface
    for (const [name, addrs] of Object.entries(interfaces)) {
      for (const addr of addrs) {
        if (!addr.internal && addr.family === 'IPv4') {
          return name;
        }
      }
    }
    
    return 'eth0'; // Default fallback
  }

  /**
   * Parse packet from raw data
   * This is a simplified parser - in production, use a proper pcap library
   */
  parsePacket(rawData) {
    try {
      // This is a placeholder - actual implementation would parse Ethernet/IP/TCP headers
      // For now, we'll create a mock packet structure
      // In production, use node-pcap or similar library
      
      return {
        srcIP: this.extractIP(rawData, 26), // Simplified IP extraction
        dstIP: this.extractIP(rawData, 30),
        srcPort: this.extractPort(rawData, 34),
        dstPort: this.extractPort(rawData, 36),
        protocol: 'TCP',
        length: rawData.length,
        headerLength: Math.min(rawData.length, 40),
        flags: {
          FIN: (rawData[47] & 0x01) !== 0,
          PSH: (rawData[47] & 0x08) !== 0,
          ACK: (rawData[47] & 0x10) !== 0
        },
        windowSize: rawData.length > 48 ? (rawData[48] << 8) | rawData[49] : 0,
        timestamp: Date.now()
      };
    } catch (error) {
      console.error('Error parsing packet:', error);
      return null;
    }
  }

  /**
   * Extract IP address from buffer (simplified)
   */
  extractIP(buffer, offset) {
    if (buffer.length < offset + 4) return '0.0.0.0';
    return `${buffer[offset]}.${buffer[offset + 1]}.${buffer[offset + 2]}.${buffer[offset + 3]}`;
  }

  /**
   * Extract port from buffer (simplified)
   */
  extractPort(buffer, offset) {
    if (buffer.length < offset + 2) return 0;
    return (buffer[offset] << 8) | buffer[offset + 1];
  }

  /**
   * Start packet capture using tcpdump (requires tcpdump installed)
   * Alternative: Use node-pcap library for better integration
   */
  async startCapture(packetHandler) {
    if (this.isCapturing) {
      console.log('Packet capture already running');
      return;
    }

    this.packetHandler = packetHandler;
    this.isCapturing = true;

    // Ensure output directory exists
    await fs.mkdir(this.outputDir, { recursive: true });

    console.log(`Starting packet capture on interface: ${this.interface}`);

    // Note: This is a simplified implementation
    // For production, consider using:
    // - node-pcap (npm install pcap)
    // - raw-socket (npm install raw-socket)
    // - Or integrate with CICFlowMeter Java tool directly
    
    // For now, we'll use a mock capture that simulates packet capture
    // In production, replace this with actual packet capture
    this.simulateCapture();
  }

  /**
   * Simulate packet capture (for development/testing)
   * Replace this with actual packet capture in production
   */
  simulateCapture() {
    console.log('⚠️  Using simulated packet capture. Install pcap library for real capture.');
    
    // Simulate periodic packets
    this.captureInterval = setInterval(() => {
      if (!this.isCapturing) return;

      // Generate mock packet
      const mockPacket = {
        srcIP: `192.168.1.${Math.floor(Math.random() * 255)}`,
        dstIP: `10.0.0.${Math.floor(Math.random() * 255)}`,
        srcPort: Math.floor(Math.random() * 65535),
        dstPort: [22, 80, 443, 53, 3306][Math.floor(Math.random() * 5)],
        protocol: 'TCP',
        length: Math.floor(Math.random() * 1500) + 40,
        headerLength: 40,
        flags: {
          FIN: Math.random() > 0.9,
          PSH: Math.random() > 0.7,
          ACK: Math.random() > 0.5
        },
        windowSize: Math.floor(Math.random() * 65535),
        timestamp: Date.now()
      };

      if (this.packetHandler) {
        this.packetHandler(mockPacket);
      }
    }, 100); // Simulate packet every 100ms
  }

  /**
   * Stop packet capture
   */
  stopCapture() {
    if (!this.isCapturing) {
      return;
    }

    this.isCapturing = false;

    if (this.captureInterval) {
      clearInterval(this.captureInterval);
      this.captureInterval = null;
    }

    if (this.captureProcess) {
      this.captureProcess.kill();
      this.captureProcess = null;
    }

    console.log('Packet capture stopped');
  }

  /**
   * Get capture status
   */
  getStatus() {
    return {
      isCapturing: this.isCapturing,
      interface: this.interface,
      outputDir: this.outputDir
    };
  }
}

module.exports = PacketCapture;

