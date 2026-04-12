import re
import sqlite3
import threading
import unicodedata
from datetime import datetime
from pathlib import Path

DB_DIR = Path.home() / ".typestory"
DB_PATH = DB_DIR / "data.db"
_DATE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')

STOP_WORDS = {
    # Portuguese — artigos, preposições, pronomes, conjunções
    "o","a","os","as","um","uma","uns","umas",
    "de","do","da","dos","das","dum","duma",
    "em","no","na","nos","nas","num","numa",
    "por","para","com","sem","sob","sobre","entre","ate",
    "ao","aos","ao","aos",
    "e","ou","mas","se","que","porque","como","quando",
    "eu","tu","ele","ela","nos","vos","eles","elas",
    "me","te","se","lhe","lhes",
    "meu","minha","teu","tua","seu","sua",
    "este","esta","esse","essa","isto","isso","aqui","ali",
    "ja","nao","sao","sim","mais","menos","muito","pouco","tambem",
    "so","ao","pro","pra","foi","era","vai","tem","ver","ser",
    "todo","toda","todos","todas","cada","qual","quais","outro","outra",
    # English
    "the","a","an","and","or","but","if","in","on","at","to","for","of",
    "with","by","from","is","are","was","were","be","been","have","has",
    "had","do","does","did","will","would","could","should","may","i",
    "you","he","she","we","they","me","him","her","us","them","my","your",
    "its","it","this","that","these","those","not","no","yes","so","just",
}

VOWELS = set("aeiouàáâãèéêìíîòóôõùúûü")

def _has_vowel(s: str) -> bool:
    return any(c in VOWELS for c in s.lower())

def _strip_accents(s: str) -> str:
    return "".join(
        c for c in unicodedata.normalize("NFD", s)
        if unicodedata.category(c) != "Mn"
    )

def _valid_date(s: str) -> bool:
    return bool(_DATE_RE.match(s))


class Database:
    def __init__(self):
        DB_DIR.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
        self._lock = threading.Lock()
        self._ks_buffer = 0
        self._init_tables()

    def _init_tables(self):
        try:
            self.conn.execute("PRAGMA journal_mode=WAL")
        except Exception:
            pass  # persiste de sessões anteriores; falha se DB está bloqueada
        with self._lock:
            self.conn.executescript("""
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

    def flush(self):
        with self._lock:
            self.conn.commit()

    def save_keystroke(self, key: str):
        ts = datetime.now().isoformat()
        with self._lock:
            self.conn.execute(
                "INSERT INTO keystrokes (key, timestamp) VALUES (?, ?)", (key, ts)
            )
            self._ks_buffer += 1
            if self._ks_buffer >= 50:
                self.conn.commit()
                self._ks_buffer = 0

    def save_word(self, word: str):
        if (word
                and _has_vowel(word)
                and _strip_accents(word) not in STOP_WORDS
                and len(word) >= 3):
            ts = datetime.now().isoformat()
            with self._lock:
                self.conn.execute(
                    "INSERT INTO words (word, timestamp) VALUES (?, ?)", (word, ts)
                )
                self.conn.commit()

    def delete_word(self, word: str):
        with self._lock:
            self.conn.execute("DELETE FROM words WHERE word = ?", (word,))
            self.conn.commit()

    def top_words(self, date_str=None, limit=20):
        with self._lock:
            if date_str and _valid_date(date_str):
                return self.conn.execute(
                    "SELECT word, COUNT(*) as n FROM words "
                    "WHERE timestamp LIKE ? GROUP BY word ORDER BY n DESC LIMIT ?",
                    (f"{date_str}%", limit)
                ).fetchall()
            return self.conn.execute(
                "SELECT word, COUNT(*) as n FROM words "
                "GROUP BY word ORDER BY n DESC LIMIT ?", (limit,)
            ).fetchall()

    def top_keys(self, date_str=None, limit=10):
        with self._lock:
            if date_str and _valid_date(date_str):
                return self.conn.execute(
                    "SELECT key, COUNT(*) as n FROM keystrokes "
                    "WHERE timestamp LIKE ? GROUP BY key ORDER BY n DESC LIMIT ?",
                    (f"{date_str}%", limit)
                ).fetchall()
            return self.conn.execute(
                "SELECT key, COUNT(*) as n FROM keystrokes "
                "GROUP BY key ORDER BY n DESC LIMIT ?", (limit,)
            ).fetchall()

    def words_per_day(self, limit=30):
        with self._lock:
            return self.conn.execute(
                "SELECT DATE(timestamp) as day, COUNT(*) as n "
                "FROM words GROUP BY day ORDER BY day DESC LIMIT ?", (limit,)
            ).fetchall()

    def streak(self):
        from datetime import date, timedelta
        with self._lock:
            rows = self.conn.execute(
                "SELECT DISTINCT DATE(timestamp) as day FROM words ORDER BY day DESC"
            ).fetchall()
        if not rows:
            return 0
        today = date.today()
        latest = date.fromisoformat(rows[0][0])
        if latest < today - timedelta(days=1):
            return 0
        count = 0
        for (day_str,) in rows:
            if day_str == (latest - timedelta(days=count)).strftime("%Y-%m-%d"):
                count += 1
            else:
                break
        return count

    def activity_by_hour(self, date_str=None):
        with self._lock:
            if date_str and _valid_date(date_str):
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

    def wpm_estimate(self, date_str: str) -> int:
        if not _valid_date(date_str):
            return 0
        with self._lock:
            row = self.conn.execute(
                "SELECT COUNT(*) as total_keys, "
                "COUNT(DISTINCT strftime('%Y-%m-%d %H:%M', timestamp)) as active_mins "
                "FROM keystrokes WHERE timestamp LIKE ?",
                (f"{date_str}%",)
            ).fetchone()
        if not row or not row[1]:
            return 0
        total_keys, active_mins = row
        return round((total_keys / 5) / active_mins)

    def heatmap_data(self, weeks=16):
        from datetime import date, timedelta
        today = date.today()
        start = today - timedelta(weeks=weeks)
        start -= timedelta(days=start.weekday())
        with self._lock:
            rows = self.conn.execute(
                "SELECT DATE(timestamp) as day, COUNT(*) as n FROM words "
                "WHERE DATE(timestamp) >= ? GROUP BY day",
                (start.strftime("%Y-%m-%d"),)
            ).fetchall()
        data = {row[0]: row[1] for row in rows}
        result, d = [], start
        while d <= today:
            s = d.strftime("%Y-%m-%d")
            result.append((s, data.get(s, 0)))
            d += timedelta(days=1)
        return result

    def total_week(self, date_str: str) -> int:
        if not _valid_date(date_str):
            return 0
        from datetime import date, timedelta
        d = date.fromisoformat(date_str)
        week_start = d - timedelta(days=d.weekday())
        week_end   = week_start + timedelta(days=6)
        with self._lock:
            row = self.conn.execute(
                "SELECT COUNT(*) FROM words WHERE DATE(timestamp) BETWEEN ? AND ?",
                (week_start.strftime("%Y-%m-%d"), week_end.strftime("%Y-%m-%d"))
            ).fetchone()
        return row[0] if row else 0

    def backspace_ratio(self, date_str: str) -> int:
        if not _valid_date(date_str):
            return 0
        with self._lock:
            total = self.conn.execute(
                "SELECT COUNT(*) FROM keystrokes WHERE timestamp LIKE ?",
                (f"{date_str}%",)
            ).fetchone()[0]
            backs = self.conn.execute(
                "SELECT COUNT(*) FROM keystrokes "
                "WHERE key = 'Key.backspace' AND timestamp LIKE ?",
                (f"{date_str}%",)
            ).fetchone()[0]
        return round(backs / total * 100) if total else 0

    def personal_records(self) -> dict:
        from datetime import date, timedelta
        with self._lock:
            best_day = self.conn.execute(
                "SELECT DATE(timestamp) as day, COUNT(*) as n FROM words "
                "GROUP BY day ORDER BY n DESC LIMIT 1"
            ).fetchone()
            days = self.conn.execute(
                "SELECT DISTINCT DATE(timestamp) as day FROM words ORDER BY day"
            ).fetchall()
        best_streak, current, prev = 0, 0, None
        for (day_str,) in days:
            d = date.fromisoformat(day_str)
            current = current + 1 if prev and (d - prev).days == 1 else 1
            best_streak = max(best_streak, current)
            prev = d
        return {
            "best_day_count": best_day[1] if best_day else 0,
            "best_day_date":  best_day[0] if best_day else "—",
            "best_streak":    best_streak,
        }

    def total_today(self):
        return self.total(datetime.now().strftime("%Y-%m-%d"))

    def total(self, date_str: str) -> int:
        if not _valid_date(date_str):
            return 0
        with self._lock:
            row = self.conn.execute(
                "SELECT COUNT(*) FROM words WHERE timestamp LIKE ?",
                (f"{date_str}%",)
            ).fetchone()
        return row[0] if row else 0
