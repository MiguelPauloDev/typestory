#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "Building TypeStory tracker (Swift)..."
swiftc -O "$DIR/tracker.swift" -o "$DIR/tracker" -framework Cocoa -framework IOKit
echo "Done -> $DIR/tracker"
