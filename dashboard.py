#!/usr/bin/env python3.11
import os
import re
import signal
import subprocess
import sys
from pathlib import Path
from datetime import datetime, timedelta
from flask import Flask, render_template, request, redirect, url_for
from database import Database

app = Flask(__name__)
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
        return "tracker.py" in result.stdout
    except Exception:
        return False

@app.route("/tracker/start", methods=["POST"])
def start_tracker():
    if not tracker_running():
        subprocess.Popen([sys.executable, str(TRACKER_PATH)])
    return redirect(url_for("index"))

@app.route("/tracker/stop", methods=["POST"])
def stop_tracker():
    pid_file = Path.home() / ".typestory" / "tracker.pid"
    if pid_file.exists():
        try:
            pid = int(pid_file.read_text().strip())
            os.kill(pid, signal.SIGTERM)
        except (ProcessLookupError, ValueError, OSError):
            pass
    return redirect(url_for("index"))

@app.route("/word/delete", methods=["POST"])
def delete_word():
    word = request.form.get("word", "").strip()
    date = request.form.get("date", "")
    if word:
        db.delete_word(word)
    return redirect(url_for("index", date=date))

@app.route("/")
def index():
    today     = datetime.now().strftime("%Y-%m-%d")
    yesterday = (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d")
    raw_date  = request.args.get("date", today)
    date_str  = raw_date if _DATE_RE.match(raw_date) else today
    top_words = db.top_words(date_str=date_str)
    top_words_alltime = db.top_words(date_str=None, limit=15)
    top_keys  = [(clean_key(k), n) for k, n in db.top_keys(date_str=date_str)]
    total     = db.total(date_str)
    per_day   = db.words_per_day()
    streak    = db.streak()
    activity  = db.activity_by_hour(date_str=date_str)
    wpm            = db.wpm_estimate(date_str)
    backspace_pct  = db.backspace_ratio(date_str)
    week_total     = db.total_week(date_str)
    records        = db.personal_records()
    heatmap        = db.heatmap_data()
    max_per_day   = max((n for _, n in per_day), default=1)
    max_activity  = max((n for _, n in activity), default=1)
    max_w_alltime = top_words_alltime[0][1] if top_words_alltime else 1
    return render_template("index.html",
        date=date_str,
        today=today,
        yesterday=yesterday,
        top_words=top_words,
        top_words_alltime=top_words_alltime,
        max_w_alltime=max_w_alltime,
        top_keys=top_keys,
        total=total,
        per_day=per_day,
        max_per_day=max_per_day,
        streak=streak,
        activity=activity,
        max_activity=max_activity,
        wpm=wpm,
        backspace_pct=backspace_pct,
        week_total=week_total,
        records=records,
        heatmap=heatmap,
        tracker_running=tracker_running(),
    )

if __name__ == "__main__":
    print("Dashboard em http://localhost:7777")
    app.run(port=7777, debug=False)
