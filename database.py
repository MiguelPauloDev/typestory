import sqlite3
import os
from datetime import datetime, date
from pathlib import Path

DB_DIR = Path.home() / ".typestory"
DB_PATH = DB_DIR / "data.db"

# Words to exclude from top words (Portuguese + English common words)
STOP_WORDS = {
    # Portuguese
    "o", "a", "os", "as", "um", "uma", "uns", "umas",
    "de", "do", "da", "dos", "das", "em", "no", "na", "nos", "nas",
    "por", "para", "com", "sem", "sob", "sobre", "entre", "até",
    "e", "ou", "mas", "se", "que", "porque", "como", "quando",
    "eu", "tu", "ele", "ela", "nós", "vós", "eles", "elas",
    "me", "te", "se", "lhe", "nos", "vos", "lhes",
    "meu", "minha", "teu", "tua", "seu", "sua",
    "este", "esta", "esse", "essa", "aquele", "aquela",
    "isto", "isso", "aquilo", "ao", "à", "aos", "às",
    "já", "não", "sim", "mais", "menos", "muito", "pouco",
    "também", "ainda", "só", "bem", "mal", "aqui", "ali",
    # English
    "the", "a", "an", "and", "or", "but", "if", "in", "on",
    "at", "to", "for", "of", "with", "by", "from", "is", "are",
    "was", "were", "be", "been", "have", "has", "had", "do",
    "does", "did", "will", "would", "could", "should", "may",
    "might", "shall", "can", "it", "its", "this", "that",
    "i", "you", "he", "she", "we", "they", "me", "him", "her",
    "us", "them", "my", "your", "his", "our", "their",
}


def init_db():
    DB_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.executescript("""
        CREATE TABLE IF NOT EXISTS keystrokes (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            key       TEXT    NOT NULL,
            timestamp TEXT    NOT NULL
        );

        CREATE TABLE IF NOT EXISTS words (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            word      TEXT    NOT NULL,
            timestamp TEXT    NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_keystrokes_ts ON keystrokes(timestamp);
        CREATE INDEX IF NOT EXISTS idx_words_ts      ON words(timestamp);
        CREATE INDEX IF NOT EXISTS idx_words_word    ON words(word);
    """)
    conn.commit()
    conn.close()


def get_conn():
    return sqlite3.connect(DB_PATH)


def save_keystroke(key: str):
    ts = datetime.now().isoformat()
    conn = get_conn()
    conn.execute("INSERT INTO keystrokes (key, timestamp) VALUES (?, ?)", (key, ts))
    conn.commit()
    conn.close()


def save_word(word: str):
    if len(word) < 2:
        return
    ts = datetime.now().isoformat()
    conn = get_conn()
    conn.execute("INSERT INTO words (word, timestamp) VALUES (?, ?)", (word.lower(), ts))
    conn.commit()
    conn.close()


# ---------- Dashboard queries ----------

def get_word_count_today() -> int:
    today = date.today().isoformat()
    conn = get_conn()
    row = conn.execute(
        "SELECT COUNT(*) FROM words WHERE timestamp LIKE ?", (f"{today}%",)
    ).fetchone()
    conn.close()
    return row[0] if row else 0


def get_top_words(day: str = None, limit: int = 20) -> list[tuple[str, int]]:
    if day is None:
        day = date.today().isoformat()
    conn = get_conn()
    rows = conn.execute(
        "SELECT word, COUNT(*) as cnt FROM words "
        "WHERE timestamp LIKE ? "
        "GROUP BY word ORDER BY cnt DESC LIMIT 200",
        (f"{day}%",),
    ).fetchall()
    conn.close()
    filtered = [(w, c) for w, c in rows if w not in STOP_WORDS]
    return filtered[:limit]


def get_top_keys(day: str = None, limit: int = 10) -> list[tuple[str, int]]:
    if day is None:
        day = date.today().isoformat()
    conn = get_conn()
    rows = conn.execute(
        "SELECT key, COUNT(*) as cnt FROM keystrokes "
        "WHERE timestamp LIKE ? "
        "GROUP BY key ORDER BY cnt DESC LIMIT ?",
        (f"{day}%", limit),
    ).fetchall()
    conn.close()
    return rows


def get_hourly_activity(day: str = None) -> list[tuple[int, int]]:
    """Returns list of (hour, keystroke_count) for all 24 hours."""
    if day is None:
        day = date.today().isoformat()
    conn = get_conn()
    rows = conn.execute(
        "SELECT CAST(strftime('%H', timestamp) AS INTEGER) as hr, COUNT(*) as cnt "
        "FROM keystrokes WHERE timestamp LIKE ? "
        "GROUP BY hr",
        (f"{day}%",),
    ).fetchall()
    conn.close()
    hour_map = {h: c for h, c in rows}
    return [(h, hour_map.get(h, 0)) for h in range(24)]


def get_available_dates() -> list[str]:
    """Returns distinct dates that have data, newest first."""
    conn = get_conn()
    rows = conn.execute(
        "SELECT DISTINCT substr(timestamp, 1, 10) as day "
        "FROM keystrokes ORDER BY day DESC LIMIT 90"
    ).fetchall()
    conn.close()
    return [r[0] for r in rows]
