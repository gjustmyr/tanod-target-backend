/**
 * CICFlowMeter Integration Service
 * Integrates with the actual CICFlowMeter Java tool
 * Requires CICFlowMeter to be installed and configured
 */

const { exec, spawn } = require('child_process');
const fs = require('fs').promises;
const path = require('path');
const csv = require('csv-parser');
const { createReadStream } = require('fs');
const NetworkFlow = require('../models/networkFlow');

class CICFlowMeterIntegration {
  constructor(options = {}) {
    // Path to CICFlowMeter installation - resolve to absolute path
    const defaultPath = path.join(__dirname, '../CICFlowMeter');
    const envPath = process.env.CICFLOWMETER_PATH;
    const optionPath = options.cicFlowMeterPath;
    
    // Resolve path: option > env > default, and make it absolute
    let rawPath = optionPath || envPath || defaultPath;
    if (!path.isAbsolute(rawPath)) {
      // If relative, resolve from backend directory
      rawPath = path.resolve(__dirname, '..', rawPath);
    }
    this.cicFlowMeterPath = rawPath;
    
    // Paths for pcap files and output
    this.pcapInputDir = options.pcapInputDir || path.join(__dirname, '../temp/captures');
    this.csvOutputDir = options.csvOutputDir || path.join(__dirname, '../temp/output');
    
    // Processing interval
    this.processingInterval = options.processingInterval || 60000; // Process every 60 seconds
    
    this.isRunning = false;
    this.processingIntervalId = null;
  }

  /**
   * Check if CICFlowMeter is available
   */
  async checkCICFlowMeter() {
    return new Promise((resolve) => {
      // Check multiple possible locations for the JAR file
      const possiblePaths = [
        path.join(this.cicFlowMeterPath, 'CICFlowMeter.jar'), // Root directory
        path.join(this.cicFlowMeterPath, 'build', 'libs', 'CICFlowMeter.jar'), // Gradle build location
        path.join(this.cicFlowMeterPath, 'target', 'CICFlowMeter.jar') // Maven build location (if using Maven)
      ];
      
      // Check each possible path
      const checkPath = async (index) => {
        if (index >= possiblePaths.length) {
          // None found
          const normalizedPath = path.normalize(possiblePaths[0]);
          console.warn(`⚠️  CICFlowMeter.jar not found in any of these locations:`);
          possiblePaths.forEach(p => console.warn(`   - ${path.normalize(p)}`));
          console.warn(`   Looking in directory: ${this.cicFlowMeterPath}`);
          console.warn('   Please build CICFlowMeter:');
          console.warn('   Windows: cd CICFlowMeter && gradlew.bat build');
          console.warn('   Linux/Mac: cd CICFlowMeter && ./gradlew build');
          console.warn('   Then copy: build/libs/CICFlowMeter.jar to CICFlowMeter/CICFlowMeter.jar');
          resolve(false);
          return;
        }
        
        const jarPath = possiblePaths[index];
        const normalizedPath = path.normalize(jarPath);
        
        try {
          await fs.access(normalizedPath);
          // Found it!
          this.cicFlowMeterJarPath = normalizedPath;
          console.log(`✅ Found CICFlowMeter at: ${normalizedPath}`);
          resolve(true);
        } catch {
          // Not found, try next path
          checkPath(index + 1);
        }
      };
      
      checkPath(0);
    });
  }

  /**
   * Capture packets using tcpdump and save to pcap file
   */
  async capturePackets(interfaceName, duration = 60) {
    const timestamp = Date.now();
    const pcapFile = path.join(this.pcapInputDir, `capture_${timestamp}.pcap`);
    
    // Ensure directory exists
    await fs.mkdir(this.pcapInputDir, { recursive: true });
    
    return new Promise((resolve, reject) => {
      // Use tcpdump to capture packets
      const tcpdump = spawn('tcpdump', [
        '-i', interfaceName,
        '-w', pcapFile,
        '-s', '0', // Capture full packets
        '-c', '1000' // Capture 1000 packets or until duration
      ]);

      let errorOutput = '';

      tcpdump.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });

      tcpdump.on('close', (code) => {
        if (code === 0 || code === null) {
          resolve(pcapFile);
        } else {
          reject(new Error(`tcpdump failed: ${errorOutput}`));
        }
      });

      // Set timeout
      setTimeout(() => {
        tcpdump.kill();
        resolve(pcapFile);
      }, duration * 1000);
    });
  }

  /**
   * Process pcap file using CICFlowMeter
   */
  async processPcapWithCICFlowMeter(pcapFile) {
    const timestamp = Date.now();
    const outputFile = path.join(this.csvOutputDir, `flow_${timestamp}.csv`);
    
    // Ensure output directory exists
    await fs.mkdir(this.csvOutputDir, { recursive: true });
    
    return new Promise((resolve, reject) => {
      // Use the JAR path found during checkCICFlowMeter
      const jarPath = this.cicFlowMeterJarPath || path.join(this.cicFlowMeterPath, 'CICFlowMeter.jar');
      const normalizedJarPath = path.normalize(jarPath);
      
      // Run CICFlowMeter Java tool
      const javaProcess = spawn('java', [
        '-jar', normalizedJarPath,
        pcapFile,
        this.csvOutputDir
      ], {
        cwd: this.cicFlowMeterPath
      });

      let stdout = '';
      let stderr = '';

      javaProcess.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      javaProcess.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      javaProcess.on('close', (code) => {
        if (code === 0) {
          // Find the generated CSV file
          this.findGeneratedCSV(this.csvOutputDir, timestamp)
            .then(resolve)
            .catch(reject);
        } else {
          reject(new Error(`CICFlowMeter failed: ${stderr || stdout}`));
        }
      });

      javaProcess.on('error', (error) => {
        reject(new Error(`Failed to start CICFlowMeter: ${error.message}`));
      });
    });
  }

  /**
   * Find the generated CSV file
   */
  async findGeneratedCSV(outputDir, timestamp) {
    const files = await fs.readdir(outputDir);
    
    // CICFlowMeter typically names files with timestamp or flow prefix
    const csvFile = files.find(file => 
      file.endsWith('.csv') && 
      (file.includes(timestamp.toString().substring(0, 10)) || file.startsWith('Flow'))
    );
    
    if (csvFile) {
      return path.join(outputDir, csvFile);
    }
    
    // If not found, return the most recent CSV file
    const csvFiles = files
      .filter(file => file.endsWith('.csv'))
      .map(file => ({
        name: file,
        path: path.join(outputDir, file),
        time: fs.stat(path.join(outputDir, file)).then(stat => stat.mtime)
      }));
    
    if (csvFiles.length > 0) {
      const sorted = await Promise.all(csvFiles.map(async f => ({
        ...f,
        time: await f.time
      })));
      sorted.sort((a, b) => b.time - a.time);
      return sorted[0].path;
    }
    
    throw new Error('No CSV file generated by CICFlowMeter');
  }

  /**
   * Parse CICFlowMeter CSV output and convert to database format
   */
  async parseCICFlowMeterCSV(csvFile) {
    return new Promise((resolve, reject) => {
      const flows = [];
      
      createReadStream(csvFile)
        .pipe(csv())
        .on('data', (row) => {
          // Map CICFlowMeter CSV columns to our database format
          const flow = {
            destinationPort: parseInt(row['Destination Port']) || null,
            flowDuration: parseFloat(row['Flow Duration']) || 0,
            totalFwdPackets: parseInt(row['Total Fwd Packets']) || 0,
            totalLengthOfFwdPackets: parseFloat(row['Total Length of Fwd Packets']) || 0,
            fwdPacketLengthMax: parseFloat(row['Fwd Packet Length Max']) || 0,
            fwdPacketLengthMin: parseFloat(row['Fwd Packet Length Min']) || 0,
            fwdPacketLengthMean: parseFloat(row['Fwd Packet Length Mean']) || 0,
            fwdPacketLengthStd: parseFloat(row['Fwd Packet Length Std']) || 0,
            bwdPacketLengthMax: parseFloat(row['Bwd Packet Length Max']) || 0,
            bwdPacketLengthMin: parseFloat(row['Bwd Packet Length Min']) || 0,
            bwdPacketLengthMean: parseFloat(row['Bwd Packet Length Mean']) || 0,
            bwdPacketLengthStd: parseFloat(row['Bwd Packet Length Std']) || 0,
            flowBytesPerSec: parseFloat(row['Flow Bytes/s']) || 0,
            flowPacketsPerSec: parseFloat(row['Flow Packets/s']) || 0,
            flowIATMean: parseFloat(row['Flow IAT Mean']) || 0,
            flowIATStd: parseFloat(row['Flow IAT Std']) || 0,
            flowIATMax: parseFloat(row['Flow IAT Max']) || 0,
            flowIATMin: parseFloat(row['Flow IAT Min']) || 0,
            fwdIATTotal: parseFloat(row['Fwd IAT Total']) || 0,
            fwdIATMean: parseFloat(row['Fwd IAT Mean']) || 0,
            fwdIATStd: parseFloat(row['Fwd IAT Std']) || 0,
            fwdIATMax: parseFloat(row['Fwd IAT Max']) || 0,
            fwdIATMin: parseFloat(row['Fwd IAT Min']) || 0,
            bwdIATTotal: parseFloat(row['Bwd IAT Total']) || 0,
            bwdIATMean: parseFloat(row['Bwd IAT Mean']) || 0,
            bwdIATStd: parseFloat(row['Bwd IAT Std']) || 0,
            bwdIATMax: parseFloat(row['Bwd IAT Max']) || 0,
            bwdIATMin: parseFloat(row['Bwd IAT Min']) || 0,
            fwdHeaderLength: parseFloat(row['Fwd Header Length']) || 0,
            bwdHeaderLength: parseFloat(row['Bwd Header Length']) || 0,
            fwdPacketsPerSec: parseFloat(row['Fwd Packets/s']) || 0,
            bwdPacketsPerSec: parseFloat(row['Bwd Packets/s']) || 0,
            minPacketLength: parseFloat(row['Min Packet Length']) || 0,
            maxPacketLength: parseFloat(row['Max Packet Length']) || 0,
            packetLengthMean: parseFloat(row['Packet Length Mean']) || 0,
            packetLengthStd: parseFloat(row['Packet Length Std']) || 0,
            packetLengthVariance: parseFloat(row['Packet Length Variance']) || 0,
            finFlagCount: parseInt(row['FIN Flag Count']) || 0,
            pshFlagCount: parseInt(row['PSH Flag Count']) || 0,
            ackFlagCount: parseInt(row['ACK Flag Count']) || 0,
            averagePacketSize: parseFloat(row['Average Packet Size']) || 0,
            subflowFwdBytes: parseFloat(row['Subflow Fwd Bytes']) || 0,
            initWinBytesForward: parseFloat(row['Init_Win_bytes_forward']) || 0,
            initWinBytesBackward: parseFloat(row['Init_Win_bytes_backward']) || 0,
            actDataPktFwd: parseFloat(row['act_data_pkt_fwd']) || 0,
            minSegSizeForward: parseFloat(row['min_seg_size_forward']) || 0,
            activeMean: parseFloat(row['Active Mean']) || 0,
            activeMax: parseFloat(row['Active Max']) || 0,
            activeMin: parseFloat(row['Active Min']) || 0,
            idleMean: parseFloat(row['Idle Mean']) || 0,
            idleMax: parseFloat(row['Idle Max']) || 0,
            idleMin: parseFloat(row['Idle Min']) || 0,
            sourceIP: row['Source IP'] || null,
            destinationIP: row['Destination IP'] || null,
            sourcePort: parseInt(row['Source Port']) || null,
            protocol: row['Protocol'] || 'TCP'
          };
          
          flows.push(flow);
        })
        .on('end', () => {
          resolve(flows);
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }

  /**
   * Save flows to database
   */
  async saveFlowsToDatabase(flows) {
    try {
      console.log(`💾 Saving ${flows.length} flow(s) from CICFlowMeter to database...`);

      for (const flow of flows) {
        try {
          await NetworkFlow.create(flow);
        } catch (error) {
          console.error(`Error saving flow:`, error.message);
        }
      }

      console.log(`✅ Successfully saved ${flows.length} flow(s) from CICFlowMeter`);
    } catch (error) {
      console.error('Error saving CICFlowMeter flows:', error);
    }
  }

  /**
   * Start continuous packet capture and processing
   */
  async start(interfaceName) {
    if (this.isRunning) {
      console.log('CICFlowMeter integration is already running');
      return;
    }

    // Check if CICFlowMeter is available
    const isAvailable = await this.checkCICFlowMeter();
    if (!isAvailable) {
      throw new Error('CICFlowMeter is not available. Please install and configure it.');
    }

    console.log('🚀 Starting CICFlowMeter integration...');
    this.isRunning = true;

    // Start periodic processing
    this.processingIntervalId = setInterval(async () => {
      try {
        // Capture packets for 60 seconds
        const pcapFile = await this.capturePackets(interfaceName, 60);
        console.log(`📦 Captured packets: ${pcapFile}`);

        // Process with CICFlowMeter
        const csvFile = await this.processPcapWithCICFlowMeter(pcapFile);
        console.log(`📊 Processed with CICFlowMeter: ${csvFile}`);

        // Parse flows from CSV
        const flows = await this.parseCICFlowMeterCSV(csvFile);
        console.log(`✅ Extracted ${flows.length} flow(s) from CICFlowMeter`);

        // Save flows to database
        if (flows.length > 0) {
          await this.saveFlowsToDatabase(flows);
        }

        // Clean up processed files
        await fs.unlink(pcapFile).catch(() => {});
        await fs.unlink(csvFile).catch(() => {});
      } catch (error) {
        console.error('Error in CICFlowMeter processing:', error.message);
      }
    }, this.processingInterval);
  }

  /**
   * Stop the integration
   */
  stop() {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;

    if (this.processingIntervalId) {
      clearInterval(this.processingIntervalId);
      this.processingIntervalId = null;
    }

    console.log('✅ CICFlowMeter integration stopped');
  }
}

module.exports = CICFlowMeterIntegration;

