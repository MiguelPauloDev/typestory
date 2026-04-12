#!/usr/bin/env python3.11
import os
from pathlib import Path
from flask import Flask, render_template, request
from database import Database
from datetime import datetime

app = Flask(__name__)
db = Database()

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
        os.kill(pid, 0)
        return True
    except (ProcessLookupError, ValueError, OSError):
        return False

@app.route("/")
def index():
    date_str  = request.args.get("date", datetime.now().strftime("%Y-%m-%d"))
    top_words = db.top_words(date_str=date_str)
    top_keys  = [(clean_key(k), n) for k, n in db.top_keys(date_str=date_str)]
    total     = db.total(date_str)
    per_day   = db.words_per_day()
    streak    = db.streak()
    activity  = db.activity_by_hour(date_str=date_str)
    max_per_day  = max((n for _, n in per_day), default=1)
    max_activity = max((n for _, n in activity), default=1)
    return render_template("index.html",
        date=date_str,
        top_words=top_words,
        top_keys=top_keys,
        total=total,
        per_day=per_day,
        max_per_day=max_per_day,
        streak=streak,
        activity=activity,
        max_activity=max_activity,
        tracker_running=tracker_running(),
    )

if __name__ == "__main__":
    print("Dashboard em http://localhost:7777")
    app.run(port=7777, debug=False)
