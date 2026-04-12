#!/usr/bin/env python3.11
"""TypeStory — keyboard tracker for macOS."""

import os
import sys
import time
import logging
import threading
import unicodedata
from pathlib import Path
from datetime import datetime

LOG_DIR = Path.home() / ".typestory"
LOG_DIR.mkdir(exist_ok=True)

logging.basicConfig(
    filename=LOG_DIR / "tracker.log",
    level=logging.INFO,
    format="%(asctime)s %(message)s"
)
log = logging.getLogger(__name__)

sys.path.insert(0, str(Path(__file__).parent))
from database import Database

db = Database()
_current_word = []
_stop_commit = threading.Event()

def _check_accessibility() -> bool:
    try:
        import ctypes
        lib = ctypes.cdll.LoadLibrary(
            "/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices"
        )
        return bool(lib.AXIsProcessTrusted())
    except Exception:
        return True

def _commit_loop():
    while not _stop_commit.wait(5):
        try:
            db.conn.commit()
        except Exception as e:
            log.error("commit loop error: %s", e)

def _is_word_char(char: str) -> bool:
    cat = unicodedata.category(char)
    return cat.startswith('L') or cat.startswith('N')

def _flush_word():
    global _current_word
    if _current_word:
        word = "".join(_current_word).lower()
        if sum(c.isalpha() for c in word) >= 3:
            db.save_word(word)
    _current_word = []

def on_press(key):
    try:
        from pynput.keyboard import Key
        db.save_keystroke(str(key))

        if hasattr(key, "char") and key.char:
            if _is_word_char(key.char):
                _current_word.append(key.char)
            else:
                _flush_word()
        elif key in (Key.space, Key.enter, Key.tab):
            _flush_word()
        elif key == Key.backspace:
            if _current_word:
                _current_word.pop()
    except Exception as e:
        log.error("on_press error: %s", e)

def main():
    from pynput import keyboard
    if not _check_accessibility():
        msg = ("AVISO: Python não tem permissão de Acessibilidade.\n"
               "Abre Definições > Privacidade e Segurança > Acessibilidade "
               "e adiciona o Terminal (ou Python).")
        print(msg)
        log.warning(msg)
    pid_file = LOG_DIR / "tracker.pid"
    pid_file.write_text(str(os.getpid()))
    log.info("TypeStory tracker started.")
    print("TypeStory a correr... Prime Ctrl+C para parar.")
    t = threading.Thread(target=_commit_loop, daemon=True)
    t.start()
    with keyboard.Listener(on_press=on_press) as listener:
        log.info("Keyboard listener active.")
        try:
            listener.join()
        except Exception as exc:
            log.exception("Listener error: %s", exc)
        finally:
            _stop_commit.set()
            _flush_word()
            db.conn.commit()
            pid_file.unlink(missing_ok=True)
            log.info("Listener stopped.")

if __name__ == "__main__":
    main()
