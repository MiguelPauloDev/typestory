#!/usr/bin/env bash
# TypeStory – start tracker + dashboard
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DATA_DIR="$HOME/.typestory"
TRACKER_PID="$DATA_DIR/tracker.pid"
DASHBOARD_PID="$DATA_DIR/dashboard.pid"
PORT="${TYPESTORY_PORT:-7777}"

# ── Colours ───────────────────────────────────────────────────────────
GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
info()  { echo -e "${GREEN}[TypeStory]${NC} $*"; }
warn()  { echo -e "${YELLOW}[TypeStory]${NC} $*"; }
error() { echo -e "${RED}[TypeStory]${NC} $*"; }

# ── Usage ─────────────────────────────────────────────────────────────
usage() {
  echo "Usage: $0 {start|stop|restart|status}"
  exit 1
}

# ── Helpers ───────────────────────────────────────────────────────────
pid_alive() {
  [[ -f "$1" ]] && kill -0 "$(cat "$1")" 2>/dev/null
}

stop_pid() {
  local pidfile="$1" name="$2"
  if pid_alive "$pidfile"; then
    kill "$(cat "$pidfile")" 2>/dev/null && info "$name stopped."
  else
    warn "$name was not running."
  fi
  rm -f "$pidfile"
}

check_python() {
  if ! command -v python3 &>/dev/null; then
    error "python3 not found. Install it via: brew install python"
    exit 1
  fi
}

check_deps() {
  python3 -c "import pynput, flask" 2>/dev/null && return
  warn "Missing dependencies. Installing from requirements.txt…"
  pip3 install -r "$SCRIPT_DIR/requirements.txt" --quiet
}

check_accessibility() {
  # Quick check: try to list trusted accessibility clients.
  # This is informational only — pynput will fail loudly if not granted.
  if ! osascript -e 'tell application "System Events" to get name of first process' \
       &>/dev/null 2>&1; then
    warn "Accessibility permission may not be granted."
    warn "Go to: System Settings → Privacy & Security → Accessibility"
    warn "Add Terminal (or your terminal app) and enable it."
  fi
}

# ── Commands ──────────────────────────────────────────────────────────
do_start() {
  check_python
  check_deps
  check_accessibility
  mkdir -p "$DATA_DIR"

  if pid_alive "$TRACKER_PID"; then
    warn "Tracker is already running (PID $(cat "$TRACKER_PID"))."
  else
    cd "$SCRIPT_DIR"
    nohup python3 tracker.py >> "$DATA_DIR/tracker.log" 2>&1 &
    info "Tracker started (PID $!)."
  fi

  if pid_alive "$DASHBOARD_PID"; then
    warn "Dashboard is already running (PID $(cat "$DASHBOARD_PID"))."
  else
    cd "$SCRIPT_DIR"
    nohup python3 dashboard.py >> "$DATA_DIR/dashboard.log" 2>&1 &
    info "Dashboard started (PID $!)."
    # Give Flask a moment to bind the port.
    sleep 1
    if pid_alive "$DASHBOARD_PID"; then
      info "Dashboard available at http://localhost:${PORT}"
      open "http://localhost:${PORT}" 2>/dev/null || true
    else
      error "Dashboard failed to start. Check $DATA_DIR/dashboard.log"
    fi
  fi
}

do_stop() {
  stop_pid "$TRACKER_PID"  "Tracker"
  stop_pid "$DASHBOARD_PID" "Dashboard"
}

do_status() {
  if pid_alive "$TRACKER_PID"; then
    info "Tracker  : running (PID $(cat "$TRACKER_PID"))"
  else
    warn "Tracker  : stopped"
  fi
  if pid_alive "$DASHBOARD_PID"; then
    info "Dashboard: running (PID $(cat "$DASHBOARD_PID")) → http://localhost:${PORT}"
  else
    warn "Dashboard: stopped"
  fi
}

# ── Entry point ───────────────────────────────────────────────────────
case "${1:-start}" in
  start)   do_start  ;;
  stop)    do_stop   ;;
  restart) do_stop; sleep 1; do_start ;;
  status)  do_status ;;
  *)       usage ;;
esac
