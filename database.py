import sqlite3
from datetime import datetime
from pathlib import Path

DB_DIR = Path.home() / ".typestory"
DB_PATH = DB_DIR / "data.db"

STOP_WORDS = {
    "o","a","os","as","um","uma","uns","umas","de","do","da","dos","das",
    "em","no","na","nos","nas","por","para","com","sem","sob","sobre",
    "entre","ate","e","ou","mas","se","que","porque","como","quando",
    "eu","tu","ele","ela","nos","vos","eles","elas","me","te","se","lhe",
    "meu","minha","teu","tua","seu","sua","este","esta","esse","essa",
    "isto","isso","ja","nao","sim","mais","menos","muito","pouco","tambem",
    "the","a","an","and","or","but","if","in","on","at","to","for","of",
    "with","by","from","is","are","was","were","be","been","have","has",
    "had","do","does","did","will","would","could","should","may","i",
    "you","he","she","we","they","me","him","her","us","them","my","your",
}

class Database:
    def __init__(self):
        DB_DIR.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
        self._ks_buffer = 0
        self._init_tables()

    def _init_tables(self):
        c = self.conn.cursor()
        c.executescript("""
            CREATE TABLE IF NOT EXISTS keystrokes (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                key       TEXT NOT NULL,
                timestamp TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS words (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                word      TEXT NOT NULL,
                timestamp TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_ks_ts ON keystrokes(timestamp);
            CREATE INDEX IF NOT EXISTS idx_w_ts  ON words(timestamp);
        """)
        self.conn.commit()

    def save_keystroke(self, key: str):
        ts = datetime.now().isoformat()
        self.conn.execute("INSERT INTO keystrokes (key, timestamp) VALUES (?, ?)", (key, ts))
        self._ks_buffer += 1
        if self._ks_buffer >= 50:
            self.conn.commit()
            self._ks_buffer = 0

    def save_word(self, word: str):
        if word and word not in STOP_WORDS and len(word) >= 2:
            ts = datetime.now().isoformat()
            self.conn.execute("INSERT INTO words (word, timestamp) VALUES (?, ?)", (word, ts))
            self.conn.commit()

    def top_words(self, date_str=None, limit=20):
        if date_str:
            rows = self.conn.execute(
                "SELECT word, COUNT(*) as n FROM words WHERE timestamp LIKE ? GROUP BY word ORDER BY n DESC LIMIT ?",
                (f"{date_str}%", limit)
            ).fetchall()
        else:
            rows = self.conn.execute(
                "SELECT word, COUNT(*) as n FROM words GROUP BY word ORDER BY n DESC LIMIT ?",
                (limit,)
            ).fetchall()
        return rows

    def top_keys(self, date_str=None, limit=10):
        if date_str:
            rows = self.conn.execute(
                "SELECT key, COUNT(*) as n FROM keystrokes WHERE timestamp LIKE ? GROUP BY key ORDER BY n DESC LIMIT ?",
                (f"{date_str}%", limit)
            ).fetchall()
        else:
            rows = self.conn.execute(
                "SELECT key, COUNT(*) as n FROM keystrokes GROUP BY key ORDER BY n DESC LIMIT ?",
                (limit,)
            ).fetchall()
        return rows

    def words_per_day(self, limit=30):
        rows = self.conn.execute(
            "SELECT DATE(timestamp) as day, COUNT(*) as n FROM words GROUP BY day ORDER BY day DESC LIMIT ?",
            (limit,)
        ).fetchall()
        return rows

    def streak(self):
        from datetime import date, timedelta
        rows = self.conn.execute(
            "SELECT DISTINCT DATE(timestamp) as day FROM words ORDER BY day DESC"
        ).fetchall()
        if not rows:
            return 0
        count = 0
        today = date.today()
        for (day_str,) in rows:
            if day_str == (today - timedelta(days=count)).strftime("%Y-%m-%d"):
                count += 1
            else:
                break
        return count

    def activity_by_hour(self, date_str=None):
        if date_str:
            rows = self.conn.execute(
                "SELECT strftime('%H', timestamp) as h, COUNT(*) as n "
                "FROM keystrokes WHERE timestamp LIKE ? GROUP BY h",
                (f"{date_str}%",)
            ).fetchall()
        else:
            rows = self.conn.execute(
                "SELECT strftime('%H', timestamp) as h, COUNT(*) as n "
                "FROM keystrokes GROUP BY h"
            ).fetchall()
        data = {str(h).zfill(2): 0 for h in range(24)}
        for hour, count in rows:
            data[hour] = count
        return [(h, data[h]) for h in sorted(data)]

    def total_today(self):
        return self.total(datetime.now().strftime("%Y-%m-%d"))

    def total(self, date_str: str):
        row = self.conn.execute(
            "SELECT COUNT(*) FROM words WHERE timestamp LIKE ?", (f"{date_str}%",)
        ).fetchone()
        return row[0] if row else 0
