DB_HOST=localhost
DB_PORT=3306
DB_NAME=mean_auth
DB_USER=root
DB_PASS=
JWT_SECRET=replace-with-a-secret
PORT=4000

# Network Monitor Configuration
# Use 'nodejs' for Node.js implementation (recommended - no build needed)
# Use 'cicflowmeter' only if you have CICFlowMeter.jar built
NETWORK_MONITOR_MODE=nodejs

# Path to CICFlowMeter (only needed if using cicflowmeter mode)
# CICFLOWMETER_PATH=./CICFlowMeter

# Network interface (optional - auto-detected if not set)
# Common Windows interfaces: "Ethernet", "Wi-Fi", "Local Area Connection"
NETWORK_INTERFACE=Ethernet