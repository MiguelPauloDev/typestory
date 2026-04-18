# TypeStory

A lightweight local keystroke and word tracker for macOS. Runs quietly in the
background and shows your typing patterns — words, keys, and daily activity —
in a clean dashboard. **All data stays on your machine.**

---

## Installation

**1 — Clone and install Python dependencies**

```bash
git clone https://github.com/YOUR_USERNAME/typestory.git
cd typestory
pip3 install flask flask-cors
```

**2 — Build the tracker**

```bash
bash build_tracker.sh
```

> Requires Xcode Command Line Tools (`xcode-select --install`). Only needed once.

**3 — Grant Input Monitoring permission** *(required for key capture)*

> System Settings → Privacy & Security → Input Monitoring → click **+** → add your terminal app → enable the toggle.

Then start TypeStory:

```bash
bash start.sh
```

The dashboard opens automatically at **http://localhost:7777**.

---

## Usage

```bash
bash start.sh           # start tracker + dashboard
bash start.sh stop      # stop both
bash start.sh restart   # restart both
bash start.sh status    # check if running
```

Change the port:

```bash
TYPESTORY_PORT=8888 bash start.sh
```

---

## What gets tracked

| Data | Where |
|------|-------|
| Every key pressed (with timestamp) | `~/.typestory/data.db` |
| Reconstructed words | `~/.typestory/data.db` |
| Process logs | `~/.typestory/tracker.log` / `dashboard.log` |

**Passwords are not captured.** macOS prevents key capture in secure input fields system-wide.  
**Pasted text is not tracked.** Only keys physically typed on the keyboard are recorded.

---

## Dashboard

| Card | Description |
|------|-------------|
| Words today | Total words for the selected day |
| Streak | Consecutive days with activity |
| WPM | Estimated typing speed (alphanumeric keys only) |
| Corrections | Backspace percentage |
| Top words | Most-used words for the day (stop words excluded) |
| Top keys / shortcuts | Most-pressed keys and combos (⌘⇧⌥) |
| Activity by hour | Bar chart across all 24 hours |
| All-time words | Top words across all history |
| Vocabulary | % unique words vs repeated, with historical average |
| New words | Words typed for the first time today |

Use the arrows in the header to browse past days. The dashboard auto-refreshes every 10 seconds.

---

## Input Monitoring permission (macOS)

Key capture requires Input Monitoring access.

1. Open **System Settings**
2. Go to **Privacy & Security → Input Monitoring**
3. Click **+** and add your terminal app (Terminal.app, iTerm2, VS Code, etc.)
4. Enable the toggle next to it
5. Restart the tracker: `bash start.sh restart`

---

## Auto-start on login (optional)

```bash
sed -i '' "s|TYPESTORY_DIR|$(pwd)|g; s|TYPESTORY_DATADIR|$HOME/.typestory|g" \
    com.typestory.app.plist
cp com.typestory.app.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.typestory.app.plist
```

To remove:

```bash
launchctl unload ~/Library/LaunchAgents/com.typestory.app.plist
rm ~/Library/LaunchAgents/com.typestory.app.plist
```

---

## Project structure

```
typestory/
├── tracker.swift     # keyboard listener (CGEventTap, Input Monitoring)
├── tracker           # compiled Swift binary (built by build_tracker.sh)
├── dashboard.py      # Flask web server (localhost:7777)
├── database.py       # SQLite read/write logic
├── start.sh          # start | stop | restart | status
└── build_tracker.sh  # compiles tracker.swift → tracker
```

Data is stored in `~/.typestory/data.db` (SQLite).

---

## Privacy

- **100% local** — no data ever leaves your machine.
- No network calls, no analytics, no telemetry.
- Delete `~/.typestory/` to remove all data.

---

## Requirements

- macOS 12 Monterey or later
- Python 3.10+ with `flask` and `flask-cors`
- Xcode Command Line Tools (for building the tracker)

---

## License

MIT
