import re
import sqlite3
import threading
import unicodedata
from datetime import datetime
from pathlib import Path

try:
    from spellchecker import SpellChecker as _SC
    _spell_pt = _SC(language='pt')
    _spell_en = _SC(language='en')
    _SPELL_OK = True
except Exception:
    _SPELL_OK = False

# Palavras técnicas/próprias que o spell checker desconhece mas são válidas
TECH_WHITELIST: set[str] = {
    "claude","code","flask","python","sql","sqlite","css","html","js","api",
    "tracker","typestory","app","widget","bug","debug","server","backend",
    "frontend","database","github","git","npm","node","react","vue","swift",
    "mac","ios","xcode","figma","slack","notion","excel","word","pdf","json",
    "http","url","ui","ux","ok","sim","nao","nada","pra","pro","ta","tao",
    "tb","vc","vcs","wpm","backspace","enter","shift","ctrl","cmd","tab",
}

DB_DIR = Path.home() / ".typestory"
DB_PATH = DB_DIR / "data.db"
_DATE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')

STOP_WORDS = {
    # Portuguese — apenas palavras funcionais puras
    "o","a","os","as","um","uma","uns","umas",
    "de","do","da","dos","das","dum","duma",
    "em","no","na","nos","nas","num","numa",
    "por","para","com","sem","ao","aos",
    "e","ou","mas","se","que",
    "eu","tu","ele","ela","vos","eles","elas",
    "me","te","lhe","lhes",
    "meu","minha","teu","tua","seu","sua",
    "este","esta","esse","essa","isto","isso",
    # English — only pure function words
    "the","a","an","and","or","but","if","in","on","at","to","for","of",
    "with","by","from","is","are","was","were","be","been","have","has",
    "had","do","does","did","it","its","this","that","these","those",
    "i","you","he","she","we","they","me","him","her","us","them",
    "my","your","his","our","their",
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

def _is_valid_word(word: str) -> bool:
    """True se a palavra está no dicionário PT ou EN, ou na whitelist técnica."""
    if not _SPELL_OK:
        return True
    w = _strip_accents(word.lower())
    if w in TECH_WHITELIST:
        return True
    # pyspellchecker: unknown() devolve conjunto vazio se a palavra é conhecida
    known_pt = not _spell_pt.unknown([word])
    known_en = not _spell_en.unknown([word])
    return known_pt or known_en


class Database:
    """
    Thread-safe SQLite wrapper com conexões thread-local.
    Cada thread tem a sua própria conexão, eliminando contenção de lock em
    operações concorrentes (pynput callbacks + Flask requests).
    """
    def __init__(self):
        DB_DIR.mkdir(parents=True, exist_ok=True)
        self._local = threading.local()  # conexões thread-local
        self._lock = threading.Lock()    # apenas para operações que precisam serialização
        self._ks_buffer = 0
        self._init_tables()

    def _conn(self) -> sqlite3.Connection:
        """Devolve a conexão SQLite do thread actual, criando-a se necessário."""
        if not hasattr(self._local, "conn") or self._local.conn is None:
            self._local.conn = sqlite3.connect(str(DB_PATH), check_same_thread=True)
            self._local.conn.execute("PRAGMA journal_mode=WAL")
            self._local.conn.execute("PRAGMA synchronous=NORMAL")
        return self._local.conn

    def _init_tables(self):
        conn = self._conn()
        conn.executescript("""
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
            CREATE INDEX IF NOT EXISTS idx_ks_ts      ON keystrokes(timestamp);
            CREATE INDEX IF NOT EXISTS idx_ks_key     ON keystrokes(key);
            CREATE INDEX IF NOT EXISTS idx_w_ts       ON words(timestamp);
            CREATE INDEX IF NOT EXISTS idx_w_word     ON words(word);
            CREATE INDEX IF NOT EXISTS idx_w_date_word ON words(DATE(timestamp), word);
        """)

    def flush(self):
        conn = self._conn()
        conn.commit()

    def save_keystroke(self, key: str):
        ts = datetime.now().isoformat()
        with self._lock:
            conn = self._conn()
            conn.execute(
                "INSERT INTO keystrokes (key, timestamp) VALUES (?, ?)", (key, ts)
            )
            self._ks_buffer += 1
            if self._ks_buffer >= 50:
                conn.commit()
                self._ks_buffer = 0

    def save_word(self, word: str):
        """Guarda toda palavra com vogal e ≥ 2 chars. Stop words filtram-se só na exibição."""
        w = word.lower()
        if w and _has_vowel(w) and len(w) >= 2:
            ts = datetime.now().isoformat()
            conn = self._conn()
            conn.execute("INSERT INTO words (word, timestamp) VALUES (?, ?)", (w, ts))
            conn.commit()

    def delete_word(self, word: str):
        conn = self._conn()
        conn.execute("DELETE FROM words WHERE word = ?", (word,))
        conn.commit()

    def top_words(self, date_str=None, limit=20, offset=0):
        """
        Devolve as palavras mais usadas, excluindo stop words e palavras inválidas.
        Faz fetch em batches para compensar a filtragem em Python, garantindo
        que devolve `limit` resultados mesmo com muitas stop words na base de dados.
        """
        BATCH = 200
        MAX_BATCHES = 50  # segurança: evita loop infinito com BD muito grande e tudo filtrado
        collected: list = []
        sql_offset = 0

        for _ in range(MAX_BATCHES):
            if len(collected) >= offset + limit:
                break
            with self._lock:
                if date_str and _valid_date(date_str):
                    rows = self._conn().execute(
                        "SELECT word, COUNT(*) as n FROM words "
                        "WHERE timestamp LIKE ? GROUP BY word ORDER BY n DESC "
                        "LIMIT ? OFFSET ?",
                        (f"{date_str}%", BATCH, sql_offset)
                    ).fetchall()
                else:
                    rows = self._conn().execute(
                        "SELECT word, COUNT(*) as n FROM words "
                        "GROUP BY word ORDER BY n DESC "
                        "LIMIT ? OFFSET ?",
                        (BATCH, sql_offset)
                    ).fetchall()

            if not rows:
                break  # sem mais resultados na DB

            for w, n in rows:
                if _strip_accents(w) not in STOP_WORDS and _is_valid_word(w):
                    collected.append((w, n))
                    if len(collected) >= offset + limit:
                        break

            sql_offset += BATCH

        return collected[offset : offset + limit]

    def top_keys(self, date_str=None, limit=10):
        with self._lock:
            if date_str and _valid_date(date_str):
                return self._conn().execute(
                    "SELECT key, COUNT(*) as n FROM keystrokes "
                    "WHERE timestamp LIKE ? AND key NOT LIKE '%+%' "
                    "GROUP BY key ORDER BY n DESC LIMIT ?",
                    (f"{date_str}%", limit)
                ).fetchall()
            return self._conn().execute(
                "SELECT key, COUNT(*) as n FROM keystrokes "
                "WHERE key NOT LIKE '%+%' "
                "GROUP BY key ORDER BY n DESC LIMIT ?", (limit,)
            ).fetchall()

    def top_shortcuts(self, date_str=None, limit=10):
        with self._lock:
            if date_str and _valid_date(date_str):
                return self._conn().execute(
                    "SELECT key, COUNT(*) as n FROM keystrokes "
                    "WHERE timestamp LIKE ? AND key LIKE '%+%' "
                    "GROUP BY key ORDER BY n DESC LIMIT ?",
                    (f"{date_str}%", limit)
                ).fetchall()
            return self._conn().execute(
                "SELECT key, COUNT(*) as n FROM keystrokes "
                "WHERE key LIKE '%+%' "
                "GROUP BY key ORDER BY n DESC LIMIT ?", (limit,)
            ).fetchall()

    def words_per_day(self, limit=30):
        with self._lock:
            return self._conn().execute(
                "SELECT DATE(timestamp) as day, COUNT(*) as n "
                "FROM words GROUP BY day ORDER BY day DESC LIMIT ?", (limit,)
            ).fetchall()

    def streak(self):
        from datetime import date, timedelta
        with self._lock:
            rows = self._conn().execute(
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
                rows = self._conn().execute(
                    "SELECT strftime('%H', timestamp) as h, COUNT(*) as n "
                    "FROM keystrokes WHERE timestamp LIKE ? GROUP BY h",
                    (f"{date_str}%",)
                ).fetchall()
            else:
                rows = self._conn().execute(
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
            row = self._conn().execute(
                # Exclude pure modifier keys (Key.cmd, Key.shift, etc.) and
                # shortcut combos (Cmd+C) — count only actual character keystrokes
                "SELECT COUNT(*) as total_keys, "
                "COUNT(DISTINCT strftime('%Y-%m-%d %H:%M', timestamp)) as active_mins "
                "FROM keystrokes WHERE timestamp LIKE ? "
                "AND key NOT LIKE 'Key.%' AND key NOT LIKE '%+%'",
                (f"{date_str}%",)
            ).fetchone()
        if not row or not row[1]:
            return 0
        total_keys, active_mins = row
        return round((total_keys / 5) / active_mins)

    def heatmap_data(self):
        from datetime import date, timedelta
        today = date.today()
        year  = today.year
        # Full calendar year: Monday of week containing Jan 1 → Sunday of week containing Dec 31
        start = date(year, 1, 1) - timedelta(days=date(year, 1, 1).weekday())
        end   = date(year, 12, 31)
        end  += timedelta(days=(6 - end.weekday()) % 7)
        with self._lock:
            rows = self._conn().execute(
                "SELECT DATE(timestamp) as day, COUNT(*) as n FROM words "
                "WHERE DATE(timestamp) >= ? AND DATE(timestamp) <= ? GROUP BY day",
                (start.strftime("%Y-%m-%d"), today.strftime("%Y-%m-%d"))
            ).fetchall()
        data = {row[0]: row[1] for row in rows}
        today_str = today.strftime("%Y-%m-%d")
        result, d = [], start
        while d <= end:
            s = d.strftime("%Y-%m-%d")
            # Future dates encoded as -1
            result.append((s, data.get(s, 0) if s <= today_str else -1))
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
            row = self._conn().execute(
                "SELECT COUNT(*) FROM words WHERE DATE(timestamp) BETWEEN ? AND ?",
                (week_start.strftime("%Y-%m-%d"), week_end.strftime("%Y-%m-%d"))
            ).fetchone()
        return row[0] if row else 0

    def backspace_ratio(self, date_str: str) -> int:
        if not _valid_date(date_str):
            return 0
        with self._lock:
            total = self._conn().execute(
                "SELECT COUNT(*) FROM keystrokes WHERE timestamp LIKE ?",
                (f"{date_str}%",)
            ).fetchone()[0]
            backs = self._conn().execute(
                "SELECT COUNT(*) FROM keystrokes "
                "WHERE key = 'Key.backspace' AND timestamp LIKE ?",
                (f"{date_str}%",)
            ).fetchone()[0]
        return round(backs / total * 100) if total else 0

    def personal_records(self) -> dict:
        from datetime import date, timedelta
        with self._lock:
            best_day_words = self._conn().execute(
                "SELECT DATE(timestamp) as day, COUNT(*) as n FROM words "
                "GROUP BY day ORDER BY n DESC LIMIT 1"
            ).fetchone()
            best_day_keys = self._conn().execute(
                "SELECT DATE(timestamp) as day, COUNT(*) as n FROM keystrokes "
                "GROUP BY day ORDER BY n DESC LIMIT 1"
            ).fetchone()
            days = self._conn().execute(
                "SELECT DISTINCT DATE(timestamp) as day FROM words ORDER BY day"
            ).fetchall()
        best_streak, current, prev = 0, 0, None
        for (day_str,) in days:
            d = date.fromisoformat(day_str)
            current = current + 1 if prev and (d - prev).days == 1 else 1
            best_streak = max(best_streak, current)
            prev = d
        return {
            "best_day_count":      best_day_words[1] if best_day_words else 0,
            "best_day_date":       best_day_words[0] if best_day_words else "—",
            "best_day_keystrokes": best_day_keys[1]  if best_day_keys  else 0,
            "best_streak":         best_streak,
        }

    def total_today(self):
        return self.total(datetime.now().strftime("%Y-%m-%d"))

    def total(self, date_str: str) -> int:
        if not _valid_date(date_str):
            return 0
        with self._lock:
            row = self._conn().execute(
                "SELECT COUNT(*) FROM words WHERE timestamp LIKE ?",
                (f"{date_str}%",)
            ).fetchone()
        return row[0] if row else 0

    def word_diversity(self, date_str: str) -> dict:
        """
        Riqueza de vocabulário do dia: palavras únicas / total de palavras.
        Também devolve a média histórica dos outros dias.
        """
        if not _valid_date(date_str):
            return {"unique": 0, "total": 0, "pct": 0, "avg_pct": 0}
        with self._lock:
            row = self._conn().execute(
                "SELECT COUNT(DISTINCT word), COUNT(*) FROM words WHERE timestamp LIKE ?",
                (f"{date_str}%",)
            ).fetchone()
            hist = self._conn().execute(
                """
                SELECT AVG(ratio) FROM (
                    SELECT COUNT(DISTINCT word) * 1.0 / COUNT(*) as ratio
                    FROM words
                    WHERE DATE(timestamp) < ?
                    GROUP BY DATE(timestamp)
                )
                """,
                (date_str,)
            ).fetchone()
        unique, total = (row[0], row[1]) if row else (0, 0)
        pct     = round(unique / total * 100) if total else 0
        # None quando não há histórico (primeiro dia), para o frontend omitir a média
        avg_pct = round(hist[0] * 100) if hist and hist[0] is not None else None
        return {"unique": unique, "total": total, "pct": pct, "avg_pct": avg_pct}

    def new_words(self, date_str: str, limit: int = 20) -> list:
        """Palavras digitadas em date_str que nunca tinham aparecido antes."""
        if not _valid_date(date_str):
            return []
        with self._lock:
            rows = self._conn().execute(
                """
                SELECT DISTINCT word FROM words
                WHERE DATE(timestamp) = ?
                  AND word NOT IN (
                      SELECT DISTINCT word FROM words
                      WHERE DATE(timestamp) < ?
                  )
                ORDER BY word
                """,
                (date_str, date_str),
            ).fetchall()
        result = [
            w for (w,) in rows
            if _strip_accents(w) not in STOP_WORDS and _has_vowel(w)
        ]
        return result[:limit]

    def diversity_history(self, date_str: str, days: int = 14) -> list:
        """Diversity % for the last `days` days ending on date_str. None for days without data."""
        from datetime import date, timedelta
        if not _valid_date(date_str):
            date_str = datetime.now().strftime("%Y-%m-%d")
        end   = date.fromisoformat(date_str)
        start = end - timedelta(days=days - 1)
        with self._lock:
            rows = self._conn().execute(
                "SELECT DATE(timestamp) as day, "
                "ROUND(COUNT(DISTINCT word) * 100.0 / COUNT(*)) as pct "
                "FROM words WHERE DATE(timestamp) BETWEEN ? AND ? "
                "GROUP BY day ORDER BY day ASC",
                (start.strftime("%Y-%m-%d"), end.strftime("%Y-%m-%d"))
            ).fetchall()
        lookup = {row[0]: int(row[1]) for row in rows}
        result, d = [], start
        while d <= end:
            s = d.strftime("%Y-%m-%d")
            result.append([s, lookup.get(s)])  # None for days without activity
            d += timedelta(days=1)
        return result

    def reset_day(self, date_str: str):
        if not _valid_date(date_str):
            return
        with self._lock:
            self._conn().execute("DELETE FROM keystrokes WHERE timestamp LIKE ?", (f"{date_str}%",))
            self._conn().execute("DELETE FROM words WHERE timestamp LIKE ?", (f"{date_str}%",))
            self._conn().commit()

    def reset_all(self):
        with self._lock:
            self._conn().execute("DELETE FROM keystrokes")
            self._conn().execute("DELETE FROM words")
            self._conn().commit()

    def highlight_words(self, date_str: str, limit: int = 10) -> list:
        """
        Palavras cuja frequência hoje é anormalmente alta vs. média histórica.
        Devolve lista de (word, count_today, ratio).
        """
        if not _valid_date(date_str):
            return []
        with self._lock:
            rows = self._conn().execute(
                """
                WITH today AS (
                    SELECT word, COUNT(*) as cnt_today
                    FROM words
                    WHERE DATE(timestamp) = ?
                    GROUP BY word
                ),
                history AS (
                    SELECT word,
                           COUNT(*) as cnt_total,
                           COUNT(DISTINCT DATE(timestamp)) as days_seen
                    FROM words
                    WHERE DATE(timestamp) < ?
                    GROUP BY word
                )
                SELECT t.word,
                       t.cnt_today,
                       COALESCE(h.cnt_total, 0)  as cnt_total,
                       COALESCE(h.days_seen, 0)  as days_seen
                FROM today t
                LEFT JOIN history h ON t.word = h.word
                WHERE t.cnt_today >= 2
                ORDER BY t.cnt_today * 1.0 / COALESCE(h.days_seen + 0.5, 0.5) DESC
                LIMIT 100
                """,
                (date_str, date_str),
            ).fetchall()
        result = []
        for word, cnt_today, cnt_total, days_seen in rows:
            if _strip_accents(word) in STOP_WORDS:
                continue
            avg = cnt_total / days_seen if days_seen > 0 else 0
            ratio = round(cnt_today / avg, 1) if avg > 0 else float(cnt_today)
            result.append((word, cnt_today, ratio))
            if len(result) >= limit:
                break
        return result
