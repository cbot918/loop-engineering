#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$ROOT/sandbox"
cp -R "$ROOT/fixtures/sandbox/." "$ROOT/sandbox/"
echo "✅ sandbox reset to its broken starting state"
