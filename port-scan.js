/**
 * Port Scanner
 * Scans a range of ports to detect open services
 */

const net = require("net");

// Configuration
const TARGET_HOST = "localhost";
const START_PORT = 1;
const END_PORT = 65535; // Scan all ports (1-65535)
const CONTINUOUS_SCAN = true; // Keep scanning repeatedly until Ctrl+C
const CONCURRENT_SCANS = 100; // Number of concurrent port scans
const TIMEOUT = 1000; // Connection timeout in ms
const DELAY_BETWEEN_CYCLES = 1000; // Delay between scan cycles in ms

// Statistics
let stats = {
	totalPorts: 0,
	openPorts: [],
	closedPorts: 0,
	filteredPorts: 0,
	startTime: null,
	endTime: null,
};

/**
 * Scan a single port
 */
function scanPort(host, port) {
	return new Promise((resolve) => {
		const socket = new net.Socket();
		const startTime = Date.now();

		socket.setTimeout(TIMEOUT);

		socket.on("connect", () => {
			const responseTime = Date.now() - startTime;
			socket.destroy();
			stats.openPorts.push({ port, responseTime });
			console.log(`[OPEN] Port ${port} - Response time: ${responseTime}ms`);
			resolve("open");
		});

		socket.on("timeout", () => {
			socket.destroy();
			stats.filteredPorts++;
			resolve("filtered");
		});

		socket.on("error", (err) => {
			socket.destroy();
			if (err.code === "ECONNREFUSED") {
				stats.closedPorts++;
				resolve("closed");
			} else {
				stats.filteredPorts++;
				resolve("filtered");
			}
		});

		try {
			socket.connect(port, host);
		} catch (error) {
			stats.closedPorts++;
			resolve("closed");
		}
	});
}

/**
 * Print progress
 */
function printProgress(current, total) {
	const percentage = ((current / total) * 100).toFixed(1);
	process.stdout.write(
		`\rScanning... ${current}/${total} ports (${percentage}%) | ` +
			`Open: ${stats.openPorts.length} | Closed: ${stats.closedPorts} | ` +
			`Filtered: ${stats.filteredPorts}`
	);
}

/**
 * Print final results
 */
function printResults() {
	const duration = ((stats.endTime - stats.startTime) / 1000).toFixed(2);
	const portsPerSec = (stats.totalPorts / duration).toFixed(2);

	console.log("\n\n" + "=".repeat(70));
	console.log("PORT SCAN RESULTS");
	console.log("=".repeat(70));
	console.log(`Target: ${TARGET_HOST}`);
	console.log(`Port Range: ${START_PORT}-${END_PORT}`);
	console.log(`Duration: ${duration}s`);
	console.log(`Ports Scanned: ${stats.totalPorts}`);
	console.log(`Scan Rate: ${portsPerSec} ports/sec`);
	console.log(`Open Ports: ${stats.openPorts.length}`);
	console.log(`Closed Ports: ${stats.closedPorts}`);
	console.log(`Filtered Ports: ${stats.filteredPorts}`);
	console.log("=".repeat(70));

	if (stats.openPorts.length > 0) {
		console.log("\nOPEN PORTS:");
		stats.openPorts.forEach((portInfo) => {
			const service = getServiceName(portInfo.port);
			console.log(
				`  Port ${portInfo.port}/tcp - ${service} (${portInfo.responseTime}ms)`
			);
		});
	} else {
		console.log("\nNo open ports found.");
	}

	console.log("\n" + "=".repeat(70));
}

/**
 * Get common service name for port
 */
function getServiceName(port) {
	const services = {
		20: "FTP Data",
		21: "FTP Control",
		22: "SSH",
		23: "Telnet",
		25: "SMTP",
		53: "DNS",
		80: "HTTP",
		110: "POP3",
		143: "IMAP",
		443: "HTTPS",
		445: "SMB",
		3306: "MySQL",
		3389: "RDP",
		5432: "PostgreSQL",
		5900: "VNC",
		8080: "HTTP Proxy",
		8443: "HTTPS Alt",
		27017: "MongoDB",
		6379: "Redis",
		9200: "Elasticsearch",
		4000: "Custom API",
	};

	return services[port] || "Unknown";
}

/**
 * Main scan function
 */
async function runPortScan() {
	console.log("=".repeat(70));
	console.log("PORT SCANNER");
	console.log("=".repeat(70));
	console.log(`Target: ${TARGET_HOST}`);
	console.log(`Port Range: ${START_PORT}-${END_PORT}`);
	console.log(`Concurrent Scans: ${CONCURRENT_SCANS}`);
	console.log(`Timeout: ${TIMEOUT}ms`);
	console.log(
		`Continuous Mode: ${CONTINUOUS_SCAN ? "ON (runs until Ctrl+C)" : "OFF"}`
	);
	console.log("=".repeat(70));
	console.log("\nStarting scan...\n");

	stats.startTime = Date.now();
	let cycleCount = 0;

	do {
		if (cycleCount > 0) {
			console.log(`\n\n--- Starting Scan Cycle ${cycleCount + 1} ---\n`);
			await new Promise((resolve) => setTimeout(resolve, DELAY_BETWEEN_CYCLES));
		}

		const ports = [];
		for (let port = START_PORT; port <= END_PORT; port++) {
			ports.push(port);
		}

		stats.totalPorts = ports.length;

		// Scan ports in batches
		for (let i = 0; i < ports.length; i += CONCURRENT_SCANS) {
			const batch = ports.slice(i, i + CONCURRENT_SCANS);
			const promises = batch.map((port) => scanPort(TARGET_HOST, port));

			await Promise.all(promises);
			printProgress(
				Math.min(i + CONCURRENT_SCANS, ports.length),
				stats.totalPorts
			);
		}

		cycleCount++;
	} while (CONTINUOUS_SCAN);

	stats.endTime = Date.now();
	printResults();
}

// Handle Ctrl+C gracefully
process.on("SIGINT", () => {
	console.log("\n\nScan interrupted by user.");
	stats.endTime = Date.now();
	printResults();
	process.exit(0);
});

// Run the scan
runPortScan().catch((error) => {
	console.error("Error during scan:", error);
	process.exit(1);
});
