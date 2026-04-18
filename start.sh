#!/usr/bin/env bash
# TypeStory – start tracker + dashboard
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DATA_DIR="$HOME/.typestory"
TRACKER_PID="$DATA_DIR/tracker.pid"
DASHBOARD_PID="$DATA_DIR/dashboard.pid"
MENUBAR_PID="$DATA_DIR/menubar.pid"
PORT="${TYPESTORY_PORT:-7777}"

# ── Python: usa o Homebrew 3.11 se disponível, caso contrário python3 ──
if [[ -x "/opt/homebrew/bin/python3.11" ]]; then
  PYTHON="/opt/homebrew/bin/python3.11"
elif command -v python3.11 &>/dev/null; then
  PYTHON="$(command -v python3.11)"
else
  PYTHON="$(command -v python3)"
fi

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
  if [[ ! -x "$PYTHON" ]]; then
    error "Python 3.11 não encontrado. Instala via: brew install python@3.11"
    exit 1
  fi
}

check_deps() {
  "$PYTHON" -c "import flask, flask_cors" 2>/dev/null && return
  warn "Missing dependencies. Installing from requirements.txt…"
  "$PYTHON" -m pip install -r "$SCRIPT_DIR/requirements.txt" --quiet
}

# ── Commands ──────────────────────────────────────────────────────────
do_start() {
  check_python
  check_deps
  mkdir -p "$DATA_DIR"

  if pid_alive "$TRACKER_PID"; then
    warn "Tracker is already running (PID $(cat "$TRACKER_PID"))."
  else
    cd "$SCRIPT_DIR"
    if [[ -x "$SCRIPT_DIR/tracker" ]]; then
      nohup "$SCRIPT_DIR/tracker" >> "$DATA_DIR/tracker.log" 2>&1 &
    else
      nohup "$PYTHON" tracker.py >> "$DATA_DIR/tracker.log" 2>&1 &
    fi
    info "Tracker started (PID $!)."
  fi

  if pid_alive "$DASHBOARD_PID"; then
    warn "Dashboard is already running (PID $(cat "$DASHBOARD_PID"))."
  else
    cd "$SCRIPT_DIR"
    nohup "$PYTHON" dashboard.py >> "$DATA_DIR/dashboard.log" 2>&1 &
    info "Dashboard started (PID $!)."
    # Give Flask a moment to bind the port and write the PID file.
    sleep 4
    if lsof -i ":${PORT}" -sTCP:LISTEN &>/dev/null; then
      info "Dashboard available at http://localhost:${PORT}"
    else
      error "Dashboard failed to start. Check $DATA_DIR/dashboard.log"
    fi
  fi

  if pid_alive "$MENUBAR_PID"; then
    warn "Menu bar is already running (PID $(cat "$MENUBAR_PID"))."
  else
    cd "$SCRIPT_DIR"
    nohup "$PYTHON" menubar.py >> "$DATA_DIR/menubar.log" 2>&1 &
    info "Menu bar started (PID $!)."
  fi
}

do_stop() {
  stop_pid "$MENUBAR_PID"   "Menu bar"
  stop_pid "$TRACKER_PID"   "Tracker"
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
  if pid_alive "$MENUBAR_PID"; then
    info "Menu bar : running (PID $(cat "$MENUBAR_PID"))"
  else
    warn "Menu bar : stopped"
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
