# Attack Simulation Tools

This directory contains various attack simulation scripts to test the network monitoring and intrusion detection system.

## Available Attack Scripts

### 1. **Brute Force Attack** (`brute-force.js`)

Simulates credential brute-forcing attacks against the login endpoint.

**Usage:**

```bash
node brute-force.js
```

**Configuration (edit the file):**

- `TARGET_URL`: Target endpoint (default: `http://localhost:4000/api/auth/login`)
- `CONCURRENT_REQUESTS`: Simultaneous requests (default: 100)
- `TOTAL_REQUESTS`: Total requests to send (default: 10,000)
- `RATE_LIMIT`: Requests per second (default: 500)

**What it tests:**

- High-frequency login attempts
- Multiple username/password combinations
- Network flow detection (high packet rate)

---

### 2. **SQL Injection Attack** (`sql-injection.js`)

Tests endpoints for SQL injection vulnerabilities with various payload patterns.

**Usage:**

```bash
node sql-injection.js
```

**Configuration (edit the file):**

- `TARGET_BASE_URL`: Base URL (default: `http://localhost:4000`)
- `TEST_ENDPOINT`: Endpoint to test (default: `/api/auth/login`)
- `CONCURRENT_REQUESTS`: Simultaneous requests (default: 50)

**What it tests:**

- Classic SQL injection (`' OR '1'='1`)
- Union-based injection
- Boolean-based blind injection
- Time-based blind injection
- Error-based injection
- Authentication bypass attempts
- NoSQL injection patterns

**Detection indicators:**

- SQL error messages in responses
- Successful authentication bypass
- Time delays (for SLEEP/WAITFOR payloads)
- Response pattern variations

---

### 3. **DDoS Attack** (`ddos-attack.js`)

Simulates a Distributed Denial of Service attack with high-volume requests.

**Usage:**

```bash
node ddos-attack.js
```

**Configuration (edit the file):**

- `TARGET_URL`: Base URL (default: `http://localhost:4000`)
- `TARGET_PATH`: Endpoint path (default: `/api/auth/login`)
- `CONCURRENT_CONNECTIONS`: Simultaneous connections (default: 500)
- `TOTAL_REQUESTS`: Total requests (default: 50,000)
- `ATTACK_DURATION`: Duration in seconds (0 = unlimited)

**What it tests:**

- Server resource exhaustion
- High concurrent connections
- Network bandwidth saturation
- Response time degradation

---

### 4. **Port Scanner** (`port-scan.js`)

Scans a range of ports to detect open services on the target.

**Usage:**

```bash
node port-scan.js
```

**Configuration (edit the file):**

- `TARGET_HOST`: Target hostname (default: `localhost`)
- `START_PORT`: Starting port (default: 1)
- `END_PORT`: Ending port (default: 10,000)
- `CONCURRENT_SCANS`: Concurrent scans (default: 100)
- `TIMEOUT`: Connection timeout in ms (default: 1000)

**What it tests:**

- Port enumeration
- Service discovery
- Network reconnaissance
- Multiple rapid connection attempts

**Detected services:**

- Common ports (HTTP, HTTPS, SSH, FTP, MySQL, PostgreSQL, MongoDB, etc.)
- Custom application ports

---

## External Tools

### 5. **HTTP Storm** (Rust-based, in `../http-storm/`)

Advanced HTTP load testing tool for DDoS simulation.

**Installation:**

```bash
cd ../http-storm
cargo build --release
```

**Usage:**

```bash
# Basic DDoS simulation
cargo run -- -c 1000 -r 5000 -t 100000 GET http://localhost:4000

# Parameters:
# -c: Concurrency (simultaneous requests)
# -r: Rate (requests per second)
# -t: Total requests
# -d: Duration in seconds
# -j: JSON request data
# -f: Form request data
```

---

## Attack Detection

All attacks are monitored by:

- **CICFlowMeter**: Generates network flow features
- **Attack Detector** (`services/attackDetector.js`): Classifies attacks based on flow patterns
- **Network Monitor** (`services/networkMonitor.js`): Real-time packet capture and analysis

### Detected Attack Types:

1. ✅ **Brute Force** - High request rate to authentication endpoints
2. ✅ **DDoS** - Very high packet/byte rate, sustained traffic
3. ✅ **Port Scan** - Multiple connection attempts to different ports
4. ✅ **SQL Injection** - Pattern-based detection in payloads

---

## How to Run Complete Attack Simulation

### Step 1: Start the Backend Server

```bash
cd backend
npm start
```

### Step 2: Start Network Monitoring

The network monitoring should start automatically with the server, or manually trigger it through the API.

### Step 3: Run Attack Scripts

**Terminal 1 - Brute Force:**

```bash
node brute-force.js
```

**Terminal 2 - SQL Injection:**

```bash
node sql-injection.js
```

**Terminal 3 - DDoS:**

```bash
node ddos-attack.js
```

**Terminal 4 - Port Scan:**

```bash
node port-scan.js
```

### Step 4: Monitor Results

- Check backend logs for detected attacks
- View database for recorded network flows
- Check attack classifications and alerts

---

## Safety Notes

⚠️ **WARNING**: These are attack simulation tools for testing purposes only!

- **Only use on systems you own or have permission to test**
- **Do not use against production systems without authorization**
- **Do not use against third-party systems (illegal)**
- Configure reasonable limits to avoid crashing your system
- Monitor system resources during attacks (CPU, memory, network)

---

## Troubleshooting

### Script crashes with "Out of Memory" or crashes Node.js

- Reduce `CONCURRENT_REQUESTS` / `CONCURRENT_CONNECTIONS`
- Reduce `TOTAL_REQUESTS`
- Add delays between batches

### "ECONNREFUSED" errors

- Ensure the target server is running
- Check the target URL/port is correct
- Verify firewall settings

### No attacks detected

- Verify CICFlowMeter is running
- Check attack detector thresholds in `services/attackDetector.js`
- Ensure network monitoring is active
- Check database for flow records

---

## Adding Custom Attacks

To create a new attack script:

1. Copy an existing script as a template
2. Modify the attack logic and payloads
3. Update configuration parameters
4. Add detection rules in `services/attackDetector.js`
5. Document in this README

---

## Performance Tips

- Start with lower values for concurrent requests
- Gradually increase to find system limits
- Monitor target server resources
- Use `Ctrl+C` to stop attacks gracefully (scripts handle SIGINT)
- Review statistics after each run

---

## License

These tools are for educational and testing purposes only. Use responsibly.
