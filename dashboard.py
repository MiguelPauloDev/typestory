"""
TypeStory – local Flask dashboard.
Serves the web UI on http://localhost:7777
"""

import os
import sys
import logging
from pathlib import Path
from datetime import date

from flask import Flask, render_template, request, jsonify
from database import (
    init_db,
    get_word_count_today,
    get_top_words,
    get_top_keys,
    get_hourly_activity,
    get_available_dates,
)

LOG_DIR = Path.home() / ".typestory"
LOG_DIR.mkdir(parents=True, exist_ok=True)

logging.basicConfig(
    filename=LOG_DIR / "dashboard.log",
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)
log = logging.getLogger(__name__)

app = Flask(__name__, template_folder="templates")


@app.route("/")
def index():
    today = date.today().isoformat()
    dates = get_available_dates()
    # Make sure today is always in the list even if there's no data yet.
    if today not in dates:
        dates = [today] + dates
    return render_template("index.html", today=today, dates=dates)


@app.route("/api/data")
def api_data():
    day = request.args.get("date", date.today().isoformat())
    # Basic validation — expect YYYY-MM-DD.
    if len(day) != 10 or day[4] != "-" or day[7] != "-":
        return jsonify({"error": "invalid date"}), 400

    word_count = get_word_count_today() if day == date.today().isoformat() else _word_count_for(day)
    top_words   = get_top_words(day)
    top_keys    = get_top_keys(day)
    hourly      = get_hourly_activity(day)

    return jsonify({
        "date":       day,
        "word_count": word_count,
        "top_words":  top_words,
        "top_keys":   top_keys,
        "hourly":     hourly,
    })


def _word_count_for(day: str) -> int:
    from database import get_conn
    conn = get_conn()
    row = conn.execute(
        "SELECT COUNT(*) FROM words WHERE timestamp LIKE ?", (f"{day}%",)
    ).fetchone()
    conn.close()
    return row[0] if row else 0


def main():
    init_db()
    port = int(os.environ.get("TYPESTORY_PORT", 7777))
    log.info("TypeStory dashboard starting on http://localhost:%d", port)
    # Write PID so start.sh can manage the process.
    (LOG_DIR / "dashboard.pid").write_text(str(os.getpid()))
    app.run(host="127.0.0.1", port=port, debug=False)


if __name__ == "__main__":
    main()
