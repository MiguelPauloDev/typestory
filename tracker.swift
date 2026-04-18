// tracker.swift — TypeStory keyboard tracker (Swift / CGEventTap)
// Compatible: macOS 12, 13, 14, 15
// Build: swiftc -O tracker.swift -o tracker -framework Cocoa -framework IOKit
// Writes to ~/.typestory/data.db — schema identical to database.py

import Cocoa
import Carbon.HIToolbox
import IOKit.hid
import SQLite3

// ─── Paths ───────────────────────────────────────────────────────────────────
let kHome    = FileManager.default.homeDirectoryForCurrentUser.path
let kDataDir = kHome + "/.typestory"
let kDBPath  = kDataDir + "/data.db"
let kPIDPath = kDataDir + "/tracker.pid"

// ─── SQLite helper ───────────────────────────────────────────────────────────
let kTransient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)

// ─── Global tracker (required for CGEventTap C callback) ────────────────────
var gTracker: Tracker!

// ─── CGEventTap callback — must be a free (C-compatible) function ────────────
func tapCallback(
    _ proxy: CGEventTapProxy,
    _ type:  CGEventType,
    _ event: CGEvent,
    _ ref:   UnsafeMutableRawPointer?
) -> Unmanaged<CGEvent>? {
    gTracker.handleEvent(type: type, event: event)
    return Unmanaged.passRetained(event)
}

// ─── Utilities ───────────────────────────────────────────────────────────────
func isoNow() -> String {
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return f.string(from: Date())
}

func log(_ msg: String) { print("[\(isoNow())] \(msg)"); fflush(stdout) }
func die(_ msg: String) -> Never { fputs("ERROR: \(msg)\n", stderr); exit(1) }

/// Base (unshifted) character for a keycode — used to build "Cmd+V" labels.
func baseChar(for keyCode: CGKeyCode) -> String? {
    guard
        let src = TISCopyCurrentKeyboardLayoutInputSource()?.takeRetainedValue(),
        let raw = TISGetInputSourceProperty(src, kTISPropertyUnicodeKeyLayoutData)
    else { return nil }

    let data   = unsafeBitCast(raw, to: CFData.self)
    let layout = unsafeBitCast(CFDataGetBytePtr(data),
                               to: UnsafePointer<UCKeyboardLayout>.self)
    var dead: UInt32 = 0
    var buf = [UniChar](repeating: 0, count: 4)
    var len = 0

    guard UCKeyTranslate(
        layout, keyCode,
        UInt16(kUCKeyActionDown), 0,
        UInt32(LMGetKbdType()),
        UInt32(kUCKeyTranslateNoDeadKeysBit),
        &dead, 4, &len, &buf) == noErr, len > 0
    else { return nil }

    let s = String(utf16CodeUnits: Array(buf.prefix(len)), count: len)
    guard let v = s.unicodeScalars.first?.value, v >= 0x20 else { return nil }
    return s
}

// ─── Database ────────────────────────────────────────────────────────────────
final class Database {
    private var db:   OpaquePointer?
    private let lock = NSLock()

    init() {
        try? FileManager.default.createDirectory(
            atPath: kDataDir, withIntermediateDirectories: true)

        guard sqlite3_open(kDBPath, &db) == SQLITE_OK else {
            die("Cannot open SQLite database at \(kDBPath)")
        }
        exec("PRAGMA journal_mode=WAL;")
        exec("PRAGMA synchronous=NORMAL;")

        // Schema — matches database.py exactly (same tables, same 5 indexes)
        exec("""
            CREATE TABLE IF NOT EXISTS keystrokes (
                key TEXT NOT NULL, timestamp TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS words (
                word TEXT NOT NULL, timestamp TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS idx_ks_ts
                ON keystrokes(timestamp);
            CREATE INDEX IF NOT EXISTS idx_ks_key
                ON keystrokes(key);
            CREATE INDEX IF NOT EXISTS idx_w_ts
                ON words(timestamp);
            CREATE INDEX IF NOT EXISTS idx_w_word
                ON words(word);
            CREATE INDEX IF NOT EXISTS idx_w_date_word
                ON words(DATE(timestamp), word);
        """)
    }

    private func exec(_ sql: String) { sqlite3_exec(db, sql, nil, nil, nil) }

    private func insertRows(_ sql: String, _ rows: [(String, String)]) {
        guard !rows.isEmpty else { return }
        var stmt: OpaquePointer?
        sqlite3_prepare_v2(db, sql, -1, &stmt, nil)
        for (a, b) in rows {
            sqlite3_bind_text(stmt, 1, a, -1, kTransient)
            sqlite3_bind_text(stmt, 2, b, -1, kTransient)
            sqlite3_step(stmt)
            sqlite3_reset(stmt)
        }
        sqlite3_finalize(stmt)
    }

    func flush(keystrokes: [(String, String)], words: [(String, String)]) {
        guard !keystrokes.isEmpty || !words.isEmpty else { return }
        lock.lock(); defer { lock.unlock() }
        exec("BEGIN;")
        insertRows("INSERT INTO keystrokes (key,timestamp) VALUES(?,?);", keystrokes)
        insertRows("INSERT INTO words (word,timestamp) VALUES(?,?);", words)
        exec("COMMIT;")
    }

    deinit { sqlite3_close(db) }
}

// ─── Tracker ─────────────────────────────────────────────────────────────────
final class Tracker {
    private let db   = Database()
    private let lock = NSLock()

    // Pending write buffers (lock-protected: written on main, read on bg)
    private var ksPending: [(String, String)] = []
    private var wdPending: [(String, String)] = []

    // Word-building state (main thread only — no lock needed)
    private var wordBuf   = ""
    private var wordStart = ""

    // Tap references
    private var tap:    CFMachPort?
    private var tapSrc: CFRunLoopSource?

    // Kept alive
    private var sigSrcs:    [DispatchSourceSignal] = []
    private var flushTimer: DispatchSourceTimer?

    // ── Bootstrap ──────────────────────────────────────────────────────────
    func start() {
        writePID()
        setupSignals()
        setupTap()
        setupFlushTimer()
        log("TypeStory tracker started (pid \(ProcessInfo.processInfo.processIdentifier))")
        RunLoop.main.run()
    }

    private func writePID() {
        try? "\(ProcessInfo.processInfo.processIdentifier)\n"
            .write(toFile: kPIDPath, atomically: true, encoding: .utf8)
    }

    private func setupSignals() {
        for sig in [SIGTERM, SIGINT] {
            signal(sig, SIG_IGN)
            let src = DispatchSource.makeSignalSource(signal: sig, queue: .main)
            src.setEventHandler { [weak self] in self?.shutdown() }
            src.resume()
            sigSrcs.append(src)
        }
    }

    private func setupFlushTimer() {
        let t = DispatchSource.makeTimerSource(queue: .global(qos: .background))
        t.schedule(deadline: .now() + 5, repeating: 5)
        t.setEventHandler { [weak self] in self?.flushNow() }
        t.resume()
        flushTimer = t
    }

    // ── Event Tap ──────────────────────────────────────────────────────────
    private func setupTap() {
        // Input Monitoring check (IOKit) — NOT Accessibility (AXIsProcessTrusted)
        let access = IOHIDCheckAccess(kIOHIDRequestTypeListenEvent)
        if access != kIOHIDAccessTypeGranted {
            // First run (Unknown): IOHIDRequestAccess shows the system prompt.
            // Already denied: returns false silently; we show the error below.
            IOHIDRequestAccess(kIOHIDRequestTypeListenEvent)
            fputs("""

            +--------------------------------------------------------------+
            |  TypeStory needs the Input Monitoring permission.           |
            |                                                              |
            |  System Settings > Privacy & Security > Input Monitoring    |
            |  Enable this terminal / tracker binary, then re-run.       |
            +--------------------------------------------------------------+

            """, stderr)
            exit(1)
        }

        let mask: CGEventMask = 1 << CGEventType.keyDown.rawValue

        guard let port = CGEvent.tapCreate(
            tap:              .cgSessionEventTap,
            place:            .headInsertEventTap,
            options:          .listenOnly,
            eventsOfInterest: mask,
            callback:         tapCallback,
            userInfo:         nil)
        else {
            die("Could not create CGEventTap. Ensure Input Monitoring is granted.")
        }

        tap    = port
        tapSrc = CFMachPortCreateRunLoopSource(kCFAllocatorDefault, port, 0)
        CFRunLoopAddSource(CFRunLoopGetMain(), tapSrc, .commonModes)
        CGEvent.tapEnable(tap: port, enable: true)
    }

    // ── Event Dispatch ─────────────────────────────────────────────────────
    func handleEvent(type: CGEventType, event: CGEvent) {
        switch type {
        case .tapDisabledByTimeout:
            if let t = tap { CGEvent.tapEnable(tap: t, enable: true) }
            log("Event tap re-enabled after timeout")
        case .tapDisabledByUserInput:
            log("Event tap disabled — attempting re-enable")
            if let t = tap {
                CGEvent.tapEnable(tap: t, enable: true)
                if CGEvent.tapIsEnabled(tap: t) {
                    log("Event tap re-enabled successfully")
                } else {
                    fputs("ERROR: Input Monitoring revoked. Restart after granting permission.\n", stderr)
                    shutdown()
                }
            } else {
                shutdown()
            }
        case .keyDown:
            processKeyDown(event)
        default:
            break
        }
    }

    private func processKeyDown(_ event: CGEvent) {
        let kc    = CGKeyCode(event.getIntegerValueField(.keyboardEventKeycode))
        let flags = event.flags
        let ts    = isoNow()

        if flags.contains(.maskCommand)  ||
           flags.contains(.maskControl)  ||
           flags.contains(.maskAlternate) {
            recordShortcut(kc, flags: flags, ts: ts)
        } else {
            recordRegular(kc, event: event, ts: ts)
        }
    }

    // ── Shortcuts (Cmd+V, Ctrl+C, Opt+Shift+K ...) ────────────────────────
    private func recordShortcut(_ kc: CGKeyCode, flags: CGEventFlags, ts: String) {
        var parts = [String]()
        if flags.contains(.maskCommand)   { parts.append("Cmd") }
        if flags.contains(.maskControl)   { parts.append("Ctrl") }
        if flags.contains(.maskAlternate) { parts.append("Opt") }
        if flags.contains(.maskShift)     { parts.append("Shift") }

        guard let base = baseChar(for: kc) else { return }
        let label = base.uppercased()
        guard !label.isEmpty else { return }

        parts.append(label)
        commitWord(ts: ts)           // shortcut always interrupts current word
        enqueue(keystroke: parts.joined(separator: "+"), ts: ts)
    }

    // ── Regular Keys ───────────────────────────────────────────────────────
    private func recordRegular(_ kc: CGKeyCode, event: CGEvent, ts: String) {
        switch kc {
        case 51:        // Backspace
            enqueue(keystroke: "Key.backspace", ts: ts)
            if !wordBuf.isEmpty { wordBuf.removeLast() }
        case 36, 76:    // Return / Numpad Enter
            commitWord(ts: ts); enqueue(keystroke: "Key.enter", ts: ts)
        case 49:        // Space
            commitWord(ts: ts); enqueue(keystroke: "Key.space", ts: ts)
        case 48:        // Tab
            commitWord(ts: ts); enqueue(keystroke: "Key.tab", ts: ts)
        case 53:        // Escape
            commitWord(ts: ts); enqueue(keystroke: "Key.esc", ts: ts)
        case 123:       commitWord(ts: ts); enqueue(keystroke: "Key.left",  ts: ts)
        case 124:       commitWord(ts: ts); enqueue(keystroke: "Key.right", ts: ts)
        case 125:       commitWord(ts: ts); enqueue(keystroke: "Key.down",  ts: ts)
        case 126:       commitWord(ts: ts); enqueue(keystroke: "Key.up",    ts: ts)
        default:
            // Full Unicode via NSEvent — handles dead keys (a~, c,, o~, e', a` ...)
            guard
                let ns    = NSEvent(cgEvent: event),
                let chars = ns.characters, !chars.isEmpty,
                let first = chars.unicodeScalars.first, first.value >= 0x20
            else { return }

            let lower = chars.lowercased()
            enqueue(keystroke: lower, ts: ts)

            // Only Unicode letters build the word buffer (a~, c,, etc. are .letters)
            if chars.unicodeScalars.allSatisfy({ CharacterSet.letters.contains($0) }) {
                if wordBuf.isEmpty { wordStart = ts }
                wordBuf += lower
            } else {
                commitWord(ts: ts)   // digit / symbol / punctuation interrupts word
            }
        }
    }

    // ── Word Buffer ────────────────────────────────────────────────────────
    private func commitWord(ts: String) {
        let w  = wordBuf
        let wt = wordStart
        wordBuf = ""; wordStart = ""
        guard w.count >= 2 else { return }
        enqueue(word: w, ts: wt.isEmpty ? ts : wt)
    }

    // ── Enqueue (thread-safe) ──────────────────────────────────────────────
    private func enqueue(keystroke k: String, ts: String) {
        lock.lock(); ksPending.append((k, ts)); lock.unlock()
    }
    private func enqueue(word w: String, ts: String) {
        lock.lock(); wdPending.append((w, ts)); lock.unlock()
    }

    // ── Flush ──────────────────────────────────────────────────────────────
    func flushNow() {
        lock.lock()
        let ks = ksPending; ksPending.removeAll(keepingCapacity: true)
        let wd = wdPending; wdPending.removeAll(keepingCapacity: true)
        lock.unlock()
        db.flush(keystrokes: ks, words: wd)
    }

    // ── Shutdown ───────────────────────────────────────────────────────────
    func shutdown() {
        flushNow()
        try? FileManager.default.removeItem(atPath: kPIDPath)
        log("TypeStory tracker stopped")
        exit(0)
    }
}

// ─── Entry Point ─────────────────────────────────────────────────────────────
_ = NSApplication.shared    // init AppKit so NSEvent(cgEvent:) works
gTracker = Tracker()
gTracker.start()
