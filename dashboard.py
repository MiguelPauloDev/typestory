#!/usr/bin/env python3.11
import logging
import os
import re
import signal
import subprocess
import sys
from logging.handlers import RotatingFileHandler
from pathlib import Path
from datetime import datetime, timedelta
from flask import Flask, request, redirect, url_for, jsonify, send_from_directory
from flask_cors import CORS
from database import Database

# Rotating log: max 5 MB × 3 backups
_LOG_DIR = Path.home() / ".typestory"
_LOG_DIR.mkdir(parents=True, exist_ok=True)
log = logging.getLogger("dashboard")
log.setLevel(logging.INFO)
_log_handler = RotatingFileHandler(
    _LOG_DIR / "dashboard.log", maxBytes=5 * 1024 * 1024, backupCount=3
)
_log_handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
log.addHandler(_log_handler)

app = Flask(__name__, static_folder="frontend/dist", static_url_path="")
CORS(app, resources={r"/api/*": {"origins": "http://localhost:7777"}, r"/tracker/*": {"origins": "http://localhost:7777"}, r"/word/*": {"origins": "http://localhost:7777"}})
db = Database()

TRACKER_PATH = Path(__file__).parent / "tracker.py"
_DATE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')

KEY_NAMES = {
    "Key.space": "Espaço", "Key.backspace": "Backspace", "Key.enter": "Enter",
    "Key.tab": "Tab", "Key.cmd": "Cmd", "Key.cmd_r": "Cmd",
    "Key.ctrl": "Ctrl", "Key.ctrl_r": "Ctrl", "Key.shift": "Shift",
    "Key.shift_r": "Shift", "Key.alt": "Alt", "Key.alt_r": "Alt",
    "Key.caps_lock": "Caps Lock", "Key.delete": "Delete", "Key.esc": "Esc",
}

def clean_key(raw: str) -> str:
    if raw in KEY_NAMES:
        return KEY_NAMES[raw]
    if len(raw) == 3 and raw[0] == "'" and raw[-1] == "'":
        return raw[1].upper()
    return raw

def tracker_running() -> bool:
    pid_file = Path.home() / ".typestory" / "tracker.pid"
    if not pid_file.exists():
        return False
    try:
        pid = int(pid_file.read_text().strip())
        result = subprocess.run(
            ["ps", "-p", str(pid), "-o", "command="],
            capture_output=True, text=True, timeout=1
        )
        return "tracker" in result.stdout
    except Exception:
        return False

def valid_date(raw: str) -> str:
    today = datetime.now().strftime("%Y-%m-%d")
    return raw if _DATE_RE.match(raw or "") else today

# ── Tracker control ──────────────────────────────────────────────────

_tracker_starting = False  # flag para evitar arranques duplos

@app.route("/tracker/start", methods=["POST"])
def start_tracker():
    global _tracker_starting
    if tracker_running():
        return jsonify({"ok": True, "tracker": True})
    if _tracker_starting:
        return jsonify({"ok": True, "tracker": False, "starting": True})
    _tracker_starting = True
    try:
        subprocess.Popen([sys.executable, str(TRACKER_PATH)])
    finally:
        # Limpar flag após tempo suficiente para o tracker escrever o PID
        import threading as _t
        _t.Timer(4.0, lambda: globals().update(_tracker_starting=False)).start()
    return jsonify({"ok": True, "tracker": True})

@app.route("/tracker/stop", methods=["POST"])
def stop_tracker():
    pid_file = Path.home() / ".typestory" / "tracker.pid"
    if pid_file.exists():
        try:
            pid = int(pid_file.read_text().strip())
            os.kill(pid, signal.SIGTERM)
        except (ProcessLookupError, ValueError, OSError):
            pass
    return jsonify({"ok": True, "tracker": False})

# ── Reset ────────────────────────────────────────────────────────────

@app.route("/api/reset/day", methods=["POST"])
def reset_day():
    data = request.get_json(silent=True) or {}
    date_str = valid_date(data.get("date", ""))
    db.reset_day(date_str)
    return jsonify({"ok": True})

@app.route("/api/reset/all", methods=["POST"])
def reset_all():
    db.reset_all()
    return jsonify({"ok": True})

# ── Word delete ──────────────────────────────────────────────────────

@app.route("/word/delete", methods=["POST"])
def delete_word():
    data = request.get_json(silent=True) or {}
    word = (data.get("word") or request.form.get("word", "")).strip()
    if word:
        db.delete_word(word)
    return jsonify({"ok": True})

# ── Stats (full dashboard payload) ──────────────────────────────────

@app.route("/api/stats")
def api_stats():
    date_str   = valid_date(request.args.get("date", ""))
    today      = datetime.now().strftime("%Y-%m-%d")
    yesterday  = (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d")
    words_limit = 10

    top_words_raw  = db.top_words(date_str=date_str, limit=words_limit + 1)
    has_more_words = len(top_words_raw) > words_limit
    top_words      = top_words_raw[:words_limit]

    top_keys_raw      = db.top_keys(date_str=date_str)
    top_keys          = [(clean_key(k), n) for k, n in top_keys_raw]
    top_shortcuts     = db.top_shortcuts(date_str=date_str)
    top_words_alltime = db.top_words(date_str=None, limit=10)

    activity     = db.activity_by_hour(date_str=date_str)
    max_activity = max((n for _, n in activity), default=1)

    return jsonify({
        "date":              date_str,
        "today":             today,
        "yesterday":         yesterday,
        "total":             db.total(date_str),
        "week_total":        db.total_week(date_str),
        "wpm":               db.wpm_estimate(date_str),
        "backspace_pct":  db.backspace_ratio(date_str),
        "streak":         db.streak(),
        "tracker":        tracker_running(),
        "top_words":          top_words,
        "has_more_words":     has_more_words,
        "top_words_alltime":  top_words_alltime,
        "top_keys":           top_keys,
        "top_shortcuts":      top_shortcuts,
        "activity":           activity,
        "max_activity":       max_activity,
        "heatmap":            db.heatmap_data(),
        "diversity":          db.word_diversity(date_str),
        "diversity_history":  db.diversity_history(date_str),
        "records":            db.personal_records(),
        "new_words":          db.new_words(date_str),
        "highlight_words":    db.highlight_words(date_str),
    })

# ── Words (pagination) ───────────────────────────────────────────────

@app.route("/api/words")
def api_words():
    date_str = valid_date(request.args.get("date", ""))
    try:
        offset = max(0, int(request.args.get("offset", 0)))
        limit  = max(1, min(int(request.args.get("limit", 10)), 100))
    except ValueError:
        return jsonify({"error": "invalid params"}), 400
    words    = db.top_words(date_str=date_str, limit=limit + 1, offset=offset)
    has_more = len(words) > limit
    return jsonify({"words": words[:limit], "has_more": has_more, "offset": offset})

# ── Serve React app (production) ────────────────────────────────────

@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path):
    dist = Path(__file__).parent / "frontend" / "dist"
    if dist.exists():
        target = dist / path
        if target.exists() and target.is_file():
            return send_from_directory(str(dist), path)
        return send_from_directory(str(dist), "index.html")
    return jsonify({"error": "Frontend not built. Run: cd frontend && npm run build"}), 404

if __name__ == "__main__":
    # Write PID so start.sh stop/restart can kill this process reliably
    _PID_FILE = Path.home() / ".typestory" / "dashboard.pid"
    _PID_FILE.parent.mkdir(parents=True, exist_ok=True)
    _PID_FILE.write_text(str(os.getpid()))

    def _cleanup_pid(signum, frame):
        _PID_FILE.unlink(missing_ok=True)
        raise SystemExit(0)

    signal.signal(signal.SIGTERM, _cleanup_pid)

    try:
        print("API em http://localhost:7777")
        app.run(port=7777, debug=False)
    finally:
        _PID_FILE.unlink(missing_ok=True)
