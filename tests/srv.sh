#!/bin/sh
# Serve the repo at http://localhost:8765 for the Playwright tests.
cd "$(dirname "$0")/.." && exec python3 -m http.server 8765
