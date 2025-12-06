/**
 * Attack Detection Service
 * Analyzes CICFlowMeter features to detect and classify network attacks
 * Uses rule-based detection (can be extended with ML models)
 */

class AttackDetector {
  constructor() {
    // Thresholds for attack detection (based on CICFlowMeter research)
    this.thresholds = {
      // Brute Force Detection
      bruteForce: {
        flowPacketsPerSec: 50, // High packet rate
        flowBytesPerSec: 10000, // High byte rate
        totalFwdPackets: 10, // Multiple requests
        destinationPort: [4000, 80, 443, 22, 3306], // Common service ports
        flowDuration: 5000 // Short duration bursts
      },
      // DDoS Detection
      ddos: {
        flowPacketsPerSec: 200, // Very high packet rate
        flowBytesPerSec: 50000, // Very high byte rate
        totalFwdPackets: 100, // Many packets
        flowDuration: 10000 // Sustained attack
      },
      // Port Scan Detection
      portScan: {
        totalFwdPackets: 5, // Few packets per flow
        flowDuration: 1000, // Very short duration
        destinationPort: null, // Various ports
        fwdPacketLengthMean: 100 // Small packets
      },
      // SQL Injection Detection
      sqlInjection: {
        fwdPacketLengthMean: 500, // Larger payloads
        totalFwdPackets: 3, // Few packets
        flowDuration: 3000 // Medium duration
      }
    };
  }

  /**
   * Detect attack type from flow features
   * @param {Object} features - CICFlowMeter flow features
   * @returns {Object} - { attackType: string, confidence: number, label: string }
   */
  detectAttack(features) {
    const detections = [];

    // Check for Brute Force
    if (this.isBruteForce(features)) {
      detections.push({
        attackType: 'Brute Force',
        confidence: this.calculateBruteForceConfidence(features),
        label: 'MALICIOUS',
        class: 'Attack'
      });
    }

    // Check for DDoS
    if (this.isDDoS(features)) {
      detections.push({
        attackType: 'DDoS',
        confidence: this.calculateDDoSConfidence(features),
        label: 'MALICIOUS',
        class: 'Attack'
      });
    }

    // Check for Port Scan
    if (this.isPortScan(features)) {
      detections.push({
        attackType: 'Port Scan',
        confidence: this.calculatePortScanConfidence(features),
        label: 'MALICIOUS',
        class: 'Attack'
      });
    }

    // Check for SQL Injection
    if (this.isSQLInjection(features)) {
      detections.push({
        attackType: 'SQL Injection',
        confidence: this.calculateSQLInjectionConfidence(features),
        label: 'MALICIOUS',
        class: 'Attack'
      });
    }

    // Return highest confidence detection, or BENIGN if none
    if (detections.length > 0) {
      detections.sort((a, b) => b.confidence - a.confidence);
      return detections[0];
    }

    return {
      attackType: null,
      confidence: 0,
      label: 'BENIGN',
      class: 'Normal'
    };
  }

  /**
   * Check if flow matches brute force pattern
   */
  isBruteForce(features) {
    const t = this.thresholds.bruteForce;
    
    return (
      features.flowPacketsPerSec >= t.flowPacketsPerSec &&
      features.flowBytesPerSec >= t.flowBytesPerSec &&
      features.totalFwdPackets >= t.totalFwdPackets &&
      (t.destinationPort.includes(features.destinationPort) || !features.destinationPort) &&
      features.flowDuration <= t.flowDuration
    );
  }

  /**
   * Calculate brute force confidence (0-1)
   */
  calculateBruteForceConfidence(features) {
    const t = this.thresholds.bruteForce;
    let confidence = 0.5; // Base confidence

    // Higher packet rate = higher confidence
    if (features.flowPacketsPerSec > t.flowPacketsPerSec * 2) confidence += 0.2;
    if (features.flowPacketsPerSec > t.flowPacketsPerSec * 5) confidence += 0.1;

    // Multiple requests
    if (features.totalFwdPackets > t.totalFwdPackets * 2) confidence += 0.1;
    if (features.totalFwdPackets > t.totalFwdPackets * 5) confidence += 0.1;

    return Math.min(confidence, 1.0);
  }

  /**
   * Check if flow matches DDoS pattern
   */
  isDDoS(features) {
    const t = this.thresholds.ddos;
    
    return (
      features.flowPacketsPerSec >= t.flowPacketsPerSec &&
      features.flowBytesPerSec >= t.flowBytesPerSec &&
      features.totalFwdPackets >= t.totalFwdPackets &&
      features.flowDuration >= t.flowDuration
    );
  }

  /**
   * Calculate DDoS confidence
   */
  calculateDDoSConfidence(features) {
    const t = this.thresholds.ddos;
    let confidence = 0.6; // Base confidence

    if (features.flowPacketsPerSec > t.flowPacketsPerSec * 2) confidence += 0.2;
    if (features.flowBytesPerSec > t.flowBytesPerSec * 2) confidence += 0.2;

    return Math.min(confidence, 1.0);
  }

  /**
   * Check if flow matches port scan pattern
   */
  isPortScan(features) {
    const t = this.thresholds.portScan;
    
    return (
      features.totalFwdPackets <= t.totalFwdPackets &&
      features.flowDuration <= t.flowDuration &&
      features.fwdPacketLengthMean <= t.fwdPacketLengthMean
    );
  }

  /**
   * Calculate port scan confidence
   */
  calculatePortScanConfidence(features) {
    const t = this.thresholds.portScan;
    let confidence = 0.4; // Base confidence

    if (features.totalFwdPackets <= 2) confidence += 0.2;
    if (features.flowDuration <= 500) confidence += 0.2;
    if (features.fwdPacketLengthMean <= 50) confidence += 0.2;

    return Math.min(confidence, 1.0);
  }

  /**
   * Check if flow matches SQL injection pattern
   */
  isSQLInjection(features) {
    const t = this.thresholds.sqlInjection;
    
    return (
      features.fwdPacketLengthMean >= t.fwdPacketLengthMean &&
      features.totalFwdPackets <= t.totalFwdPackets &&
      features.flowDuration <= t.flowDuration
    );
  }

  /**
   * Calculate SQL injection confidence
   */
  calculateSQLInjectionConfidence(features) {
    const t = this.thresholds.sqlInjection;
    let confidence = 0.5; // Base confidence

    if (features.fwdPacketLengthMean > t.fwdPacketLengthMean * 2) confidence += 0.2;
    if (features.totalFwdPackets <= 2) confidence += 0.2;
    if (features.flowDuration <= 2000) confidence += 0.1;

    return Math.min(confidence, 1.0);
  }

  /**
   * Batch detect attacks for multiple flows
   */
  detectBatch(flows) {
    return flows.map(flow => {
      const detection = this.detectAttack(flow);
      return {
        ...flow,
        attackType: detection.attackType,
        label: detection.label,
        class: detection.class,
        confidence: detection.confidence
      };
    });
  }
}

module.exports = AttackDetector;

