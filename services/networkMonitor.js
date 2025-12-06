/**
 * Network Monitor Service
 * Background service that captures network traffic and extracts flow features
 * Runs continuously in the background without frontend interaction
 *
 * Supports two modes:
 * 1. Node.js implementation (default) - uses FlowAnalyzer
 * 2. CICFlowMeter integration - uses actual CICFlowMeter Java tool
 */

const FlowAnalyzer = require("./flowAnalyzer");
const PacketCapture = require("./packetCapture");
const CICFlowMeterIntegration = require("./cicFlowMeterIntegration");
const NetworkFlow = require("../models/networkFlow");
const AttackDetector = require("./attackDetector");

class NetworkMonitor {
	constructor(options = {}) {
		// Choose implementation: 'nodejs' (default) or 'cicflowmeter'
		this.mode = options.mode || process.env.NETWORK_MONITOR_MODE || "nodejs";

		// Initialize attack detector
		this.attackDetector = new AttackDetector();

		if (this.mode === "cicflowmeter") {
			// Use actual CICFlowMeter Java tool
			// Pass cicFlowMeterPath from options or env
			const cicFlowMeterOptions = {
				...options,
				cicFlowMeterPath:
					options.cicFlowMeterPath || process.env.CICFLOWMETER_PATH,
			};
			this.cicFlowMeter = new CICFlowMeterIntegration(cicFlowMeterOptions);
			this.flowAnalyzer = null;
			this.packetCapture = null;
		} else {
			// Use Node.js implementation
			this.flowAnalyzer = new FlowAnalyzer();
			this.packetCapture = new PacketCapture(options);
			this.cicFlowMeter = null;
		}

		this.isRunning = false;
		this.realtimeSaving =
			options.realtimeSaving !== undefined ? options.realtimeSaving : true; // Enable real-time saving by default
		this.saveInterval = options.saveInterval || 5000; // Check for expired flows every 5 seconds
		this.cleanupInterval = null;
		this.saveIntervalId = null;
		this.interfaceName = options.interface || process.env.NETWORK_INTERFACE;
	}

	/**
	 * Start network monitoring
	 */
	async start() {
		if (this.isRunning) {
			console.log("Network monitor is already running");
			return;
		}

		console.log(`🚀 Starting network monitor service (mode: ${this.mode})...`);
		this.isRunning = true;

		if (this.mode === "cicflowmeter") {
			// Use CICFlowMeter integration
			try {
				await this.cicFlowMeter.start(this.interfaceName);

				// Set up periodic processing callback
				this.cicFlowMeter.processingIntervalId = setInterval(async () => {
					try {
						// The CICFlowMeter integration handles its own processing
						// We just need to save the flows it generates
						// This is handled internally by CICFlowMeterIntegration
					} catch (error) {
						console.error("Error in CICFlowMeter processing:", error);
					}
				}, this.cicFlowMeter.processingInterval);

				// Also set up a listener for flows from CICFlowMeter
				// Note: You may need to modify CICFlowMeterIntegration to emit events
				// For now, we'll process flows directly in the integration
			} catch (error) {
				console.error(
					"Failed to start CICFlowMeter integration:",
					error.message
				);
				console.log("Falling back to Node.js implementation...");
				this.mode = "nodejs";
				this.flowAnalyzer = new FlowAnalyzer();
				this.packetCapture = new PacketCapture({
					interface: this.interfaceName,
				});
				await this.startNodeJS();
			}
		} else {
			// Use Node.js implementation
			await this.startNodeJS();
		}

		console.log("✅ Network monitor service started");
	}

	/**
	 * Start periodic saving (real-time or interval-based)
	 */
	startPeriodicSaving() {
		if (this.realtimeSaving) {
			// Real-time mode: Check frequently and save expired flows immediately
			this.saveIntervalId = setInterval(() => {
				this.saveAndCleanupExpiredFlows();
			}, this.saveInterval); // Check every 5 seconds by default
			console.log("📊 Real-time flow saving enabled (saves as flows expire)");
		} else {
			// Batch mode: Save at minute intervals
			const scheduleNextMinute = () => {
				const now = new Date();
				const nextMinute = new Date(now);
				nextMinute.setMinutes(now.getMinutes() + 1);
				nextMinute.setSeconds(0);
				nextMinute.setMilliseconds(0);

				const delay = nextMinute.getTime() - now.getTime();

				setTimeout(() => {
					this.saveExpiredFlows();
					this.saveIntervalId = setInterval(() => {
						this.saveExpiredFlows();
					}, 60000);
				}, delay);
			};
			scheduleNextMinute();
			console.log("📊 Batch flow saving enabled (saves every minute)");
		}
	}

	/**
	 * Start Node.js implementation
	 */
	async startNodeJS() {
		// Set up packet handler
		const packetHandler = (packet) => {
			try {
				this.flowAnalyzer.processPacket(packet);
			} catch (error) {
				console.error("Error processing packet:", error);
			}
		};

		// Start packet capture
		await this.packetCapture.startCapture(packetHandler);

		// Start periodic saving (real-time or batch)
		this.startPeriodicSaving();
	}

	/**
	 * Save flows from CICFlowMeter to database
	 */
	async saveCICFlowMeterFlows(flows) {
		if (!flows || flows.length === 0) {
			return;
		}

		try {
			console.log(
				`💾 Saving ${flows.length} flow(s) from CICFlowMeter to database...`
			);

			for (const flow of flows) {
				try {
					await NetworkFlow.create(flow);
				} catch (error) {
					console.error(`Error saving flow:`, error.message);
				}
			}

			console.log(
				`✅ Successfully saved ${flows.length} flow(s) from CICFlowMeter`
			);
		} catch (error) {
			console.error("Error saving CICFlowMeter flows:", error);
		}
	}

	/**
	 * Save and cleanup expired flows (combined for real-time mode)
	 */
	async saveAndCleanupExpiredFlows() {
		if (this.mode === "cicflowmeter") {
			return;
		}

		try {
			const expiredFlows = this.flowAnalyzer.getExpiredFlows();

			if (expiredFlows.length === 0) {
				return;
			}

			// Save each flow immediately as it expires
			for (const { key, flow } of expiredFlows) {
				try {
					const features = this.flowAnalyzer.extractFeatures(flow);

					// Detect attack type
					const detection = this.attackDetector.detectAttack(features);

					// Save to database
					await NetworkFlow.create({
						destinationPort: features.destinationPort,
						flowDuration: features.flowDuration,
						totalFwdPackets: features.totalFwdPackets,
						totalLengthOfFwdPackets: features.totalLengthOfFwdPackets,
						fwdPacketLengthMax: features.fwdPacketLengthMax,
						fwdPacketLengthMin: features.fwdPacketLengthMin,
						fwdPacketLengthMean: features.fwdPacketLengthMean,
						fwdPacketLengthStd: features.fwdPacketLengthStd,
						bwdPacketLengthMax: features.bwdPacketLengthMax,
						bwdPacketLengthMin: features.bwdPacketLengthMin,
						bwdPacketLengthMean: features.bwdPacketLengthMean,
						bwdPacketLengthStd: features.bwdPacketLengthStd,
						flowBytesPerSec: features.flowBytesPerSec,
						flowPacketsPerSec: features.flowPacketsPerSec,
						flowIATMean: features.flowIATMean,
						flowIATStd: features.flowIATStd,
						flowIATMax: features.flowIATMax,
						flowIATMin: features.flowIATMin,
						fwdIATTotal: features.fwdIATTotal,
						fwdIATMean: features.fwdIATMean,
						fwdIATStd: features.fwdIATStd,
						fwdIATMax: features.fwdIATMax,
						fwdIATMin: features.fwdIATMin,
						bwdIATTotal: features.bwdIATTotal,
						bwdIATMean: features.bwdIATMean,
						bwdIATStd: features.bwdIATStd,
						bwdIATMax: features.bwdIATMax,
						bwdIATMin: features.bwdIATMin,
						fwdHeaderLength: features.fwdHeaderLength,
						bwdHeaderLength: features.bwdHeaderLength,
						fwdPacketsPerSec: features.fwdPacketsPerSec,
						bwdPacketsPerSec: features.bwdPacketsPerSec,
						minPacketLength: features.minPacketLength,
						maxPacketLength: features.maxPacketLength,
						packetLengthMean: features.packetLengthMean,
						packetLengthStd: features.packetLengthStd,
						packetLengthVariance: features.packetLengthVariance,
						finFlagCount: features.finFlagCount,
						pshFlagCount: features.pshFlagCount,
						ackFlagCount: features.ackFlagCount,
						averagePacketSize: features.averagePacketSize,
						subflowFwdBytes: features.subflowFwdBytes,
						initWinBytesForward: features.initWinBytesForward,
						initWinBytesBackward: features.initWinBytesBackward,
						actDataPktFwd: features.actDataPktFwd,
						minSegSizeForward: features.minSegSizeForward,
						activeMean: features.activeMean,
						activeMax: features.activeMax,
						activeMin: features.activeMin,
						idleMean: features.idleMean,
						idleMax: features.idleMax,
						idleMin: features.idleMin,
						sourceIP: features.sourceIP,
						destinationIP: features.destinationIP,
						sourcePort: features.sourcePort,
						protocol: features.protocol,
						attackType: detection.attackType,
						label: detection.label,
						class: detection.class,
					});

					// Log only attacks for cleaner output
					if (detection.attackType !== "Benign") {
						console.log(
							`🚨 [${detection.attackType}] Saved flow: ${features.sourceIP}:${features.sourcePort} -> ${features.destinationIP}:${features.destinationPort}`
						);
					}

					// Remove from active flows immediately
					this.flowAnalyzer.removeFlow(key);
				} catch (error) {
					console.error(`❌ Error saving flow:`, error.message);
				}
			}

			// Only log summary if multiple flows saved
			if (expiredFlows.length > 1) {
				console.log(`💾 Real-time saved ${expiredFlows.length} flow(s)`);
			}
		} catch (error) {
			console.error("Error in real-time flow saving:", error);
		}
	}

	/**
	 * Save expired flows to database (Node.js implementation)
	 */
	async saveExpiredFlows() {
		if (this.mode === "cicflowmeter") {
			// CICFlowMeter handles its own saving
			return;
		}

		try {
			const expiredFlows = this.flowAnalyzer.getExpiredFlows();

			if (expiredFlows.length === 0) {
				return;
			}

			console.log(
				`💾 Saving ${expiredFlows.length} expired flow(s) to database...`
			);

			for (const { key, flow } of expiredFlows) {
				try {
					const features = this.flowAnalyzer.extractFeatures(flow);

					// Detect attack type from CICFlowMeter features
					const detection = this.attackDetector.detectAttack(features);

					// Save to database with attack detection
					await NetworkFlow.create({
						destinationPort: features.destinationPort,
						flowDuration: features.flowDuration,
						totalFwdPackets: features.totalFwdPackets,
						totalLengthOfFwdPackets: features.totalLengthOfFwdPackets,
						fwdPacketLengthMax: features.fwdPacketLengthMax,
						fwdPacketLengthMin: features.fwdPacketLengthMin,
						fwdPacketLengthMean: features.fwdPacketLengthMean,
						fwdPacketLengthStd: features.fwdPacketLengthStd,
						bwdPacketLengthMax: features.bwdPacketLengthMax,
						bwdPacketLengthMin: features.bwdPacketLengthMin,
						bwdPacketLengthMean: features.bwdPacketLengthMean,
						bwdPacketLengthStd: features.bwdPacketLengthStd,
						flowBytesPerSec: features.flowBytesPerSec,
						flowPacketsPerSec: features.flowPacketsPerSec,
						flowIATMean: features.flowIATMean,
						flowIATStd: features.flowIATStd,
						flowIATMax: features.flowIATMax,
						flowIATMin: features.flowIATMin,
						fwdIATTotal: features.fwdIATTotal,
						fwdIATMean: features.fwdIATMean,
						fwdIATStd: features.fwdIATStd,
						fwdIATMax: features.fwdIATMax,
						fwdIATMin: features.fwdIATMin,
						bwdIATTotal: features.bwdIATTotal,
						bwdIATMean: features.bwdIATMean,
						bwdIATStd: features.bwdIATStd,
						bwdIATMax: features.bwdIATMax,
						bwdIATMin: features.bwdIATMin,
						fwdHeaderLength: features.fwdHeaderLength,
						bwdHeaderLength: features.bwdHeaderLength,
						fwdPacketsPerSec: features.fwdPacketsPerSec,
						bwdPacketsPerSec: features.bwdPacketsPerSec,
						minPacketLength: features.minPacketLength,
						maxPacketLength: features.maxPacketLength,
						packetLengthMean: features.packetLengthMean,
						packetLengthStd: features.packetLengthStd,
						packetLengthVariance: features.packetLengthVariance,
						finFlagCount: features.finFlagCount,
						pshFlagCount: features.pshFlagCount,
						ackFlagCount: features.ackFlagCount,
						averagePacketSize: features.averagePacketSize,
						subflowFwdBytes: features.subflowFwdBytes,
						initWinBytesForward: features.initWinBytesForward,
						initWinBytesBackward: features.initWinBytesBackward,
						actDataPktFwd: features.actDataPktFwd,
						minSegSizeForward: features.minSegSizeForward,
						activeMean: features.activeMean,
						activeMax: features.activeMax,
						activeMin: features.activeMin,
						idleMean: features.idleMean,
						idleMax: features.idleMax,
						idleMin: features.idleMin,
						sourceIP: features.sourceIP,
						destinationIP: features.destinationIP,
						sourcePort: features.sourcePort,
						protocol: features.protocol,
						// Attack detection results
						attackType: detection.attackType,
						label: detection.label,
						class: detection.class,
					});

					// Remove from active flows
					this.flowAnalyzer.removeFlow(key);
				} catch (error) {
					console.error(`Error saving flow ${key}:`, error.message);
				}
			}

			console.log(`✅ Successfully saved ${expiredFlows.length} flow(s)`);
		} catch (error) {
			console.error("Error saving expired flows:", error);
		}
	}

	/**
	 * Cleanup expired flows from memory (used in batch mode only)
	 */
	cleanupExpiredFlows() {
		const expiredFlows = this.flowAnalyzer.getExpiredFlows();

		for (const { key } of expiredFlows) {
			this.flowAnalyzer.removeFlow(key);
		}

		// Only log if significant cleanup happened
		if (expiredFlows.length > 50) {
			console.log(
				`🧹 Cleaned up ${expiredFlows.length} expired flow(s) from memory`
			);
		}
	}

	/**
	 * Stop network monitoring
	 */
	async stop() {
		if (!this.isRunning) {
			return;
		}

		console.log("🛑 Stopping network monitor service...");
		this.isRunning = false;

		if (this.mode === "cicflowmeter") {
			// Stop CICFlowMeter integration
			if (this.cicFlowMeter) {
				this.cicFlowMeter.stop();
			}
		} else {
			// Save any remaining flows before stopping
			await this.saveExpiredFlows();

			// Stop packet capture
			if (this.packetCapture) {
				this.packetCapture.stopCapture();
			}
		}

		// Clear intervals
		if (this.saveIntervalId) {
			clearInterval(this.saveIntervalId);
			this.saveIntervalId = null;
		}

		if (this.cleanupInterval) {
			clearInterval(this.cleanupInterval);
			this.cleanupInterval = null;
		}

		console.log("✅ Network monitor service stopped");
	}

	/**
	 * Get monitoring status
	 */
	getStatus() {
		const status = {
			isRunning: this.isRunning,
			mode: this.mode,
		};

		if (this.mode === "cicflowmeter") {
			status.cicFlowMeterStatus = this.cicFlowMeter
				? {
						isRunning: this.cicFlowMeter.isRunning,
						cicFlowMeterPath: this.cicFlowMeter.cicFlowMeterPath,
				  }
				: null;
		} else {
			status.captureStatus = this.packetCapture
				? this.packetCapture.getStatus()
				: null;
			status.activeFlows = this.flowAnalyzer ? this.flowAnalyzer.flows.size : 0;
		}

		return status;
	}
}

module.exports = NetworkMonitor;
