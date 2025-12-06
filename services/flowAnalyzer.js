/**
 * Flow Analyzer Service
 * Extracts CICFlowMeter-compatible features from network packets
 */

class FlowAnalyzer {
  constructor() {
    this.flows = new Map(); // Store active flows
    this.flowTimeout = 120000; // 2 minutes timeout for flows
  }

  /**
   * Generate flow key from packet
   */
  getFlowKey(packet) {
    const srcIP = packet.srcIP || packet.sourceIP;
    const dstIP = packet.dstIP || packet.destinationIP;
    const srcPort = packet.srcPort || packet.sourcePort;
    const dstPort = packet.dstPort || packet.destinationPort;
    const protocol = packet.protocol || 'TCP';
    
    // Use bidirectional flow key
    const key1 = `${srcIP}:${srcPort}-${dstIP}:${dstPort}-${protocol}`;
    const key2 = `${dstIP}:${dstPort}-${srcIP}:${srcPort}-${protocol}`;
    
    // Return the key with smaller IP first (for bidirectional flows)
    return srcIP < dstIP ? key1 : key2;
  }

  /**
   * Calculate statistics for an array of values
   */
  calculateStats(values) {
    if (!values || values.length === 0) {
      return { mean: 0, std: 0, min: 0, max: 0 };
    }
    
    const sum = values.reduce((a, b) => a + b, 0);
    const mean = sum / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    const std = Math.sqrt(variance);
    const min = Math.min(...values);
    const max = Math.max(...values);
    
    return { mean, std, min, max, variance };
  }

  /**
   * Process packet and update flow
   */
  processPacket(packet) {
    const flowKey = this.getFlowKey(packet);
    const now = Date.now();
    
    if (!this.flows.has(flowKey)) {
      // Create new flow
      this.flows.set(flowKey, {
        sourceIP: packet.srcIP || packet.sourceIP,
        destinationIP: packet.dstIP || packet.destinationIP,
        sourcePort: packet.srcPort || packet.sourcePort,
        destinationPort: packet.dstPort || packet.destinationPort,
        protocol: packet.protocol || 'TCP',
        startTime: now,
        lastSeen: now,
        fwdPackets: [],
        bwdPackets: [],
        fwdLengths: [],
        bwdLengths: [],
        fwdIATs: [],
        bwdIATs: [],
        fwdHeaderLengths: [],
        bwdHeaderLengths: [],
        flags: {
          FIN: 0,
          PSH: 0,
          ACK: 0
        },
        initWinBytesForward: null,
        initWinBytesBackward: null,
        actDataPktFwd: 0,
        minSegSizeForward: null
      });
    }
    
    const flow = this.flows.get(flowKey);
    const isForward = (packet.srcIP || packet.sourceIP) === flow.sourceIP;
    
    // Update last seen
    flow.lastSeen = now;
    
    // Calculate IAT (Inter-Arrival Time)
    const packetTime = now;
    const lastPacketTime = isForward 
      ? (flow.fwdPackets.length > 0 ? flow.fwdPackets[flow.fwdPackets.length - 1].time : flow.startTime)
      : (flow.bwdPackets.length > 0 ? flow.bwdPackets[flow.bwdPackets.length - 1].time : flow.startTime);
    
    const iat = packetTime - lastPacketTime;
    
    const packetLength = packet.length || packet.packetLength || 0;
    const headerLength = packet.headerLength || (packetLength > 0 ? Math.min(packetLength, 40) : 0);
    
    if (isForward) {
      flow.fwdPackets.push({ time: packetTime, length: packetLength });
      flow.fwdLengths.push(packetLength);
      if (flow.fwdPackets.length > 1) {
        flow.fwdIATs.push(iat);
      }
      flow.fwdHeaderLengths.push(headerLength);
      
      // Track initial window size (first packet)
      if (flow.fwdPackets.length === 1 && packet.windowSize) {
        flow.initWinBytesForward = packet.windowSize;
      }
      
      // Track data packets
      if (packetLength > headerLength) {
        flow.actDataPktFwd++;
      }
      
      // Track minimum segment size
      if (packetLength > 0 && (flow.minSegSizeForward === null || packetLength < flow.minSegSizeForward)) {
        flow.minSegSizeForward = packetLength;
      }
    } else {
      flow.bwdPackets.push({ time: packetTime, length: packetLength });
      flow.bwdLengths.push(packetLength);
      if (flow.bwdPackets.length > 1) {
        flow.bwdIATs.push(iat);
      }
      flow.bwdHeaderLengths.push(headerLength);
      
      // Track initial window size (first backward packet)
      if (flow.bwdPackets.length === 1 && packet.windowSize) {
        flow.initWinBytesBackward = packet.windowSize;
      }
    }
    
    // Update flags
    if (packet.flags) {
      if (packet.flags.FIN) flow.flags.FIN++;
      if (packet.flags.PSH) flow.flags.PSH++;
      if (packet.flags.ACK) flow.flags.ACK++;
    }
    
    return flow;
  }

  /**
   * Extract CICFlowMeter features from a completed flow
   */
  extractFeatures(flow) {
    const flowDuration = flow.lastSeen - flow.startTime;
    const totalFwdPackets = flow.fwdPackets.length;
    const totalBwdPackets = flow.bwdPackets.length;
    const totalPackets = totalFwdPackets + totalBwdPackets;
    
    const totalLengthOfFwdPackets = flow.fwdLengths.reduce((a, b) => a + b, 0);
    const totalLengthOfBwdPackets = flow.bwdLengths.reduce((a, b) => a + b, 0);
    const totalLength = totalLengthOfFwdPackets + totalLengthOfBwdPackets;
    
    // Forward packet statistics
    const fwdStats = this.calculateStats(flow.fwdLengths);
    const bwdStats = this.calculateStats(flow.bwdLengths);
    
    // IAT statistics
    const flowIATs = [...flow.fwdIATs, ...flow.bwdIATs];
    const flowIATStats = this.calculateStats(flowIATs);
    const fwdIATStats = this.calculateStats(flow.fwdIATs);
    const bwdIATStats = this.calculateStats(flow.bwdIATs);
    
    // Packet length statistics (all packets)
    const allLengths = [...flow.fwdLengths, ...flow.bwdLengths];
    const packetLengthStats = this.calculateStats(allLengths);
    
    // Flow rates
    const flowBytesPerSec = flowDuration > 0 ? (totalLength / flowDuration) * 1000 : 0;
    const flowPacketsPerSec = flowDuration > 0 ? (totalPackets / flowDuration) * 1000 : 0;
    const fwdPacketsPerSec = flowDuration > 0 ? (totalFwdPackets / flowDuration) * 1000 : 0;
    const bwdPacketsPerSec = flowDuration > 0 ? (totalBwdPackets / flowDuration) * 1000 : 0;
    
    // Header lengths
    const fwdHeaderLength = flow.fwdHeaderLengths.reduce((a, b) => a + b, 0);
    const bwdHeaderLength = flow.bwdHeaderLengths.reduce((a, b) => a + b, 0);
    
    // IAT totals
    const fwdIATTotal = flow.fwdIATs.reduce((a, b) => a + b, 0);
    const bwdIATTotal = flow.bwdIATs.reduce((a, b) => a + b, 0);
    
    return {
      destinationPort: flow.destinationPort,
      flowDuration: flowDuration / 1000.0, // Convert to seconds
      totalFwdPackets: totalFwdPackets,
      totalLengthOfFwdPackets: totalLengthOfFwdPackets,
      fwdPacketLengthMax: fwdStats.max,
      fwdPacketLengthMin: fwdStats.min,
      fwdPacketLengthMean: fwdStats.mean,
      fwdPacketLengthStd: fwdStats.std,
      bwdPacketLengthMax: bwdStats.max,
      bwdPacketLengthMin: bwdStats.min,
      bwdPacketLengthMean: bwdStats.mean,
      bwdPacketLengthStd: bwdStats.std,
      flowBytesPerSec: flowBytesPerSec,
      flowPacketsPerSec: flowPacketsPerSec,
      flowIATMean: flowIATStats.mean,
      flowIATStd: flowIATStats.std,
      flowIATMax: flowIATStats.max,
      flowIATMin: flowIATStats.min,
      fwdIATTotal: fwdIATTotal,
      fwdIATMean: fwdIATStats.mean,
      fwdIATStd: fwdIATStats.std,
      fwdIATMax: fwdIATStats.max,
      fwdIATMin: fwdIATStats.min,
      bwdIATTotal: bwdIATTotal,
      bwdIATMean: bwdIATStats.mean,
      bwdIATStd: bwdIATStats.std,
      bwdIATMax: bwdIATStats.max,
      bwdIATMin: bwdIATStats.min,
      fwdHeaderLength: fwdHeaderLength,
      bwdHeaderLength: bwdHeaderLength,
      fwdPacketsPerSec: fwdPacketsPerSec,
      bwdPacketsPerSec: bwdPacketsPerSec,
      minPacketLength: packetLengthStats.min,
      maxPacketLength: packetLengthStats.max,
      packetLengthMean: packetLengthStats.mean,
      packetLengthStd: packetLengthStats.std,
      packetLengthVariance: packetLengthStats.variance || 0,
      finFlagCount: flow.flags.FIN,
      pshFlagCount: flow.flags.PSH,
      ackFlagCount: flow.flags.ACK,
      averagePacketSize: totalPackets > 0 ? totalLength / totalPackets : 0,
      subflowFwdBytes: totalLengthOfFwdPackets,
      initWinBytesForward: flow.initWinBytesForward || 0,
      initWinBytesBackward: flow.initWinBytesBackward || 0,
      actDataPktFwd: flow.actDataPktFwd,
      minSegSizeForward: flow.minSegSizeForward || 0,
      activeMean: 0, // Placeholder - requires active time calculation
      activeMax: 0,
      activeMin: 0,
      idleMean: 0, // Placeholder - requires idle time calculation
      idleMax: 0,
      idleMin: 0,
      sourceIP: flow.sourceIP,
      destinationIP: flow.destinationIP,
      sourcePort: flow.sourcePort,
      protocol: flow.protocol
    };
  }

  /**
   * Get expired flows (flows that haven't seen packets in timeout period)
   */
  getExpiredFlows() {
    const now = Date.now();
    const expired = [];
    
    for (const [key, flow] of this.flows.entries()) {
      if (now - flow.lastSeen > this.flowTimeout) {
        expired.push({ key, flow });
      }
    }
    
    return expired;
  }

  /**
   * Remove flow from active flows
   */
  removeFlow(flowKey) {
    this.flows.delete(flowKey);
  }
}

module.exports = FlowAnalyzer;

