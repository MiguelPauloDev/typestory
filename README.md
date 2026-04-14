# TypeStory

A lightweight local keystroke and word tracker for macOS. Runs quietly in the background and shows your typing patterns — words, keys, and daily activity — in a clean dark-mode dashboard. **All data stays on your machine.**

---

<!-- Replace with a real screenshot after first run -->
![TypeStory dashboard screenshot](https://placehold.co/900x500/0f1117/5b8dee?text=TypeStory+Dashboard)

---

## Installation

**1 — Clone and install Python dependencies**

```bash
git clone https://github.com/YOUR_USERNAME/typestory.git
cd typestory
pip3 install -r requirements.txt
```

> On first run `pyspellchecker` downloads its word lists (~5 MB) — requires internet access once.

**2 — Build the frontend**

```bash
cd frontend
npm install
npm run build
cd ..
```

> Requires [Node.js 18+](https://nodejs.org). Only needs to be done once (or after updates).

**3 — Grant Accessibility permission** *(required for key capture)*

> System Settings → Privacy & Security → Accessibility → click **+** → add **Terminal** (or your terminal app) → enable the toggle.

See the [Accessibility section](#accessibility-permission-macos) below for a step-by-step guide.

**4 — Start TypeStory**

```bash
bash start.sh
```

The dashboard opens automatically at **http://localhost:7777**.

---

## Usage

```bash
bash start.sh           # start tracker + dashboard (default)
bash start.sh stop      # stop both processes
bash start.sh restart   # restart both
bash start.sh status    # check if they're running
```

The port can be changed with an environment variable:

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

**Passwords are not captured.** macOS prevents `pynput` from reading keystrokes in password fields system-wide.

**Pasted text is not tracked.** Text inserted via Cmd+V is not captured — only keys physically typed on the keyboard are recorded.

---

## Dashboard

| Panel | Description |
|-------|-------------|
| Words typed | Total words for the selected day |
| Keystrokes | Total key presses |
| Unique words | Distinct words (after stop-word filtering) |
| Peak hour | Hour with most activity |
| Activity by hour | Bar chart across all 24 hours |
| Top 20 words | Most-used words (articles and prepositions excluded) |
| Top 10 keys | Most-pressed keys with counts |

Use the **date selector** in the header to browse any past day.
The dashboard **auto-refreshes every 10 seconds** while viewing today.

---

## Accessibility permission (macOS)

Keystroke capture requires Accessibility access. Without it the tracker starts but records nothing.

1. Open **System Settings** (macOS 13+) or **System Preferences** (macOS 12)
2. Go to **Privacy & Security → Accessibility**
3. Click the **lock icon** and authenticate
4. Click **+** and add your terminal app:
   - **Terminal.app** → `/Applications/Utilities/Terminal.app`
   - **iTerm2** → `/Applications/iTerm.app`
   - **VS Code** → `/Applications/Visual Studio Code.app`
5. Make sure the toggle next to the app is **enabled**
6. Restart the tracker: `bash start.sh restart`

> If you're running TypeStory from a virtual environment or a custom Python install, you may need to add that Python binary instead.

---

## Project structure

```
typestory/
├── tracker.py        # background key listener (pynput)
├── dashboard.py      # Flask web server (localhost:7777)
├── database.py       # SQLite read/write logic
├── start.sh          # start | stop | restart | status
├── requirements.txt
└── templates/
    └── index.html    # single-page dashboard (no external CSS)
```

Data is stored in `~/.typestory/data.db` (SQLite). You can open it with any SQLite browser.

---

## Auto-start on login (optional)

To have TypeStory start automatically every time you log into your Mac:

```bash
# 1. Edit the plist — replace TYPESTORY_DIR with your actual path
#    e.g. /Users/yourname/typestory
sed -i '' "s|TYPESTORY_DIR|$(pwd)|g; s|TYPESTORY_DATADIR|$HOME/.typestory|g" \
    com.typestory.app.plist

# 2. Install the launch agent
cp com.typestory.app.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.typestory.app.plist
```

To remove auto-start:

```bash
launchctl unload ~/Library/LaunchAgents/com.typestory.app.plist
rm ~/Library/LaunchAgents/com.typestory.app.plist
```

---

## Privacy

- **100% local** — no data ever leaves your machine.
- No network calls, no analytics, no telemetry.
- Delete `~/.typestory/` at any time to remove all data.

---

## Requirements

- macOS 12 Monterey or later
- Python 3.10+
- `pynput`, `flask` (installed via `requirements.txt`)

---

## License

MIT
