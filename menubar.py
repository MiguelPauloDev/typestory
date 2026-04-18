#!/usr/bin/env python3.11
import os
os.environ['LSUIElement'] = '1'

import signal
import sqlite3
import subprocess
from datetime import datetime
from pathlib import Path

import rumps

SCRIPT_DIR  = Path(__file__).parent
DATA_DIR    = Path.home() / ".typestory"
DB_PATH     = DATA_DIR / "data.db"
PID_FILE    = DATA_DIR / "menubar.pid"
TRACKER_PID = DATA_DIR / "tracker.pid"
PORT        = int(os.environ.get("TYPESTORY_PORT", 7777))

STOP_WORDS = {
    "o","a","os","as","um","uma","uns","umas",
    "de","do","da","dos","das","em","no","na","nos","nas",
    "por","para","com","sem","ao","aos",
    "e","ou","mas","se","que",
    "eu","tu","ele","ela","me","te","lhe",
    "meu","minha","seu","sua","este","esta","esse","essa",
    "the","an","and","or","but","if","in","on","at","to",
    "for","of","with","by","is","are","was","it","i","you",
    "he","she","we","they","my","your","his","our","them",
}

_MOD_SYMBOLS = {"Cmd": "⌘", "Ctrl": "⌃", "Opt": "⌥", "Shift": "⇧"}

_SHORTCUT_LABELS = {
    "Cmd+C": "Copiar",       "Cmd+V": "Colar",
    "Cmd+Z": "Desfazer",     "Cmd+S": "Guardar",
    "Cmd+X": "Cortar",       "Cmd+A": "Selec. tudo",
    "Cmd+Shift+Z": "Refazer","Cmd+W": "Fechar",
    "Cmd+Q": "Sair app",     "Cmd+N": "Novo",
    "Cmd+T": "Nova aba",     "Cmd+F": "Procurar",
}

def _pretty_shortcut(key: str) -> str:
    parts = key.split("+")
    mods  = "".join(_MOD_SYMBOLS.get(p, p) for p in parts[:-1])
    return mods + parts[-1]

def _shortcut_line(key: str, n: int) -> str:
    symbol = _pretty_shortcut(key)
    label  = _SHORTCUT_LABELS.get(key, "")
    if label:
        return f"{symbol}  {label}  × {n}"
    return f"{symbol}  × {n}"

def _query(sql, params=()):
    if not DB_PATH.exists():
        return []
    try:
        conn = sqlite3.connect(str(DB_PATH), timeout=2)
        conn.execute("PRAGMA journal_mode=WAL")
        rows = conn.execute(sql, params).fetchall()
        conn.close()
        return rows
    except Exception:
        return []

def _today():
    return datetime.now().strftime("%Y-%m-%d")

def _total_today() -> int:
    rows = _query("SELECT COUNT(*) FROM words WHERE timestamp LIKE ?", (f"{_today()}%",))
    return rows[0][0] if rows else 0

def _top_word_today():
    rows = _query(
        "SELECT word, COUNT(*) as n FROM words WHERE timestamp LIKE ? "
        "GROUP BY word ORDER BY n DESC LIMIT 30",
        (f"{_today()}%",),
    )
    for word, count in rows:
        if word not in STOP_WORDS and len(word) >= 2:
            return word, count
    return None, 0

def _top_shortcuts_today(limit=3):
    return _query(
        "SELECT key, COUNT(*) as n FROM keystrokes "
        "WHERE timestamp LIKE ? AND key LIKE '%+%' "
        "GROUP BY key ORDER BY n DESC LIMIT ?",
        (f"{_today()}%", limit),
    )

def _tracker_running() -> bool:
    if not TRACKER_PID.exists():
        return False
    try:
        pid = int(TRACKER_PID.read_text().strip())
        result = subprocess.run(
            ["ps", "-p", str(pid), "-o", "command="],
            capture_output=True, text=True, timeout=1,
        )
        return "tracker" in result.stdout
    except Exception:
        return False


class TypeStoryApp(rumps.App):
    def __init__(self):
        super().__init__("⌨️ —", quit_button=None)

        self._item_status    = rumps.MenuItem("○ Tracker parado", callback=None)
        self._item_total     = rumps.MenuItem("—", callback=None)
        self._item_word      = rumps.MenuItem("—", callback=None)
        self._item_sh_header = rumps.MenuItem("Atalhos", callback=None)
        self._item_sh        = [rumps.MenuItem("—", callback=None) for _ in range(3)]
        self._item_dashboard = rumps.MenuItem("Abrir dashboard", callback=self.open_dashboard)
        self._item_toggle    = rumps.MenuItem("Iniciar tracker", callback=self.toggle_tracker)
        self._item_quit      = rumps.MenuItem("Sair", callback=self.quit_app)

        self.menu = [
            self._item_status,
            None,
            self._item_total,
            None,
            self._item_word,
            None,
            self._item_sh_header,
            self._item_sh[0],
            self._item_sh[1],
            self._item_sh[2],
            None,
            self._item_dashboard,
            self._item_toggle,
            None,
            self._item_quit,
        ]

        self._refresh()

    @rumps.timer(30)
    def _tick(self, _):
        self._refresh()

    def _refresh(self):
        total = _total_today()
        self.title = f"⌨️ {total:,}"

        self._item_total.title = f"📝  {total:,} palavras hoje"

        word, count = _top_word_today()
        self._item_word.title = (
            f"💬  \"{word}\" × {count}" if word else "💬  sem dados ainda"
        )

        running = _tracker_running()
        self._item_status.title = "● A registar" if running else "○ Tracker parado"
        self._item_toggle.title = "Parar tracker" if running else "Iniciar tracker"

        shortcuts = _top_shortcuts_today()
        for i, item in enumerate(self._item_sh):
            if i < len(shortcuts):
                key, n = shortcuts[i]
                item.title = _shortcut_line(key, n)
            else:
                item.title = "—"

    def open_dashboard(self, _):
        subprocess.run(["open", f"http://localhost:{PORT}"])

    def toggle_tracker(self, sender):
        if _tracker_running():
            try:
                pid = int(TRACKER_PID.read_text().strip())
                os.kill(pid, signal.SIGTERM)
            except Exception:
                pass
            sender.title = "Iniciar tracker"
        else:
            log = open(DATA_DIR / "tracker.log", "a")
            subprocess.Popen([str(SCRIPT_DIR / "tracker")], stdout=log, stderr=log)
            sender.title = "Parar tracker"

    def quit_app(self, _):
        PID_FILE.unlink(missing_ok=True)
        rumps.quit_application()


if __name__ == "__main__":
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    PID_FILE.write_text(str(os.getpid()))

    def _cleanup(signum, frame):
        PID_FILE.unlink(missing_ok=True)
        raise SystemExit(0)

    signal.signal(signal.SIGTERM, _cleanup)

    TypeStoryApp().run()
