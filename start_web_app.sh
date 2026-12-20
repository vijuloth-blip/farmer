#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/local-preview-server"
echo "Starting Smart Krishi Local Full-Stack Preview Server on http://localhost:${PORT:-8080} ..."
python3 server.py
