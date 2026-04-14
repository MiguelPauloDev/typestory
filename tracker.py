#!/usr/bin/env python3.11
"""TypeStory keyboard tracker."""

import json
import logging
import os
import signal
import sys
import time
from datetime import date, datetime
from logging.handlers import RotatingFileHandler

from pynput import keyboard

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH  = os.path.join(BASE_DIR, "typestory.db")
LOG_PATH = os.path.join(BASE_DIR, "tracker.log")
PID_PATH = os.path.join(BASE_DIR, "tracker.pid")
CFG_PATH = os.path.join(BASE_DIR, "config.json")

_handler = RotatingFileHandler(LOG_PATH, maxBytes=5*1024*1024, backupCount=3)
_handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
logging.basicConfig(level=logging.INFO, handlers=[_handler])
log = logging.getLogger(__name__)

_Key = keyboard.Key
_MOD_NAMES = {
    _Key.cmd: "Cmd", _Key.cmd_r: "Cmd",
    _Key.shift: "Shift", _Key.shift_r: "Shift",
    _Key.ctrl: "Ctrl", _Key.ctrl_r: "Ctrl",
    _Key.alt: "Alt", _Key.alt_r: "Alt",
}
try:
    _MOD_NAMES[_Key.alt_gr] = "Alt"
except AttributeError:
    pass
_ALL_MODS = set(_MOD_NAMES.keys())
_MOD_ORDER = ["Cmd", "Ctrl", "Shift", "Alt"]

import sqlite3

def _load_config():
    try:
        with open(CFG_PATH) as f:
            return json.load(f)
    except Exception:
        return {}

def _is_enabled():
    return _load_config().get("tracker_enabled", True)

def _get_conn():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("""CREATE TABLE IF NOT EXISTS keystrokes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        date TEXT NOT NULL
    )""")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_w_date ON keystrokes(date)")
    conn.commit()
    return conn

_conn = None
_pending = []
_FLUSH_EVERY = 20

def _flush():
    global _conn, _pending
    if not _pending:
        return
    try:
        if _conn is None:
            _conn = _get_conn()
        _conn.executemany(
            "INSERT INTO keystrokes (key, timestamp, date) VALUES (?,?,?)",
            _pending,
        )
        _conn.commit()
        _pending.clear()
    except Exception as e:
        log.error("DB flush error: %s", e)
        try:
            _conn.close()
        except Exception:
            pass
        _conn = None

def _key_name(key):
    if hasattr(key, "char") and key.char:
        return key.char.upper()
    return str(key).replace("Key.", "").capitalize()

_held = set()
_last_shortcut = None
_DEDUP_WINDOW = 0.05

def on_press(key):
    global _last_shortcut
    if not _is_enabled():
        return
    now_ts = datetime.now().isoformat(timespec="seconds")
    now_day = date.today().isoformat()
    now_t = time.monotonic()
    if key in _ALL_MODS:
        _held.add(key)
        return
    if _held:
        mods = [m for m in _MOD_ORDER if any(_MOD_NAMES.get(k) == m for k in _held)]
        ks = "+".join(mods + [_key_name(key)])
        if _last_shortcut and _last_shortcut[0] == ks and (now_t - _last_shortcut[1]) < _DEDUP_WINDOW:
            return
        _last_shortcut = (ks, now_t)
        _pending.append((ks, now_ts, now_day))
    else:
        if hasattr(key, "char") and key.char and key.char.isprintable():
            _pending.append((key.char.lower(), now_ts, now_day))
    if len(_pending) >= _FLUSH_EVERY:
        _flush()

def on_release(key):
    _held.discard(key)

def _shutdown(signum, frame):
    log.info("Signal %s - flushing and exiting", signum)
    _flush()
    try:
        os.remove(PID_PATH)
    except FileNotFoundError:
        pass
    sys.exit(0)

signal.signal(signal.SIGTERM, _shutdown)
signal.signal(signal.SIGINT, _shutdown)

def main():
    with open(PID_PATH, "w") as f:
        f.write(str(os.getpid()))
    log.info("TypeStory tracker starting (PID %s)", os.getpid())
    listener = keyboard.Listener(on_press=on_press, on_release=on_release)
    listener.start()
    try:
        while True:
            time.sleep(5)
            _flush()
    except SystemExit:
        pass
    finally:
        listener.stop()
        _flush()
        log.info("Tracker stopped")

if __name__ == "__main__":
    main()
