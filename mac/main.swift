// Tempo — native macOS shell around the web UI.
// Owns: window, menu bar item + popover, notifications, sound + ambience, persistence,
// global hotkey, floating mini timer, App Nap prevention.
import Cocoa
import WebKit
import UserNotifications
import AVFoundation
import Carbon.HIToolbox

struct Segment {
    let startAt: Date
    let endAt: Date
    let title: String
    let isBreak: Bool
    let cue: String
    let nTitle: String
    let nBody: String
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate,
                         UNUserNotificationCenterDelegate, NSWindowDelegate {
    var window: NSWindow!
    var webView: WKWebView!
    var popWeb: WKWebView!
    var popover: NSPopover!
    var statusItem: NSStatusItem!
    var ticker: Timer?
    var activity: NSObjectProtocol?
    var hotKeyRef: EventHotKeyRef?

    // Timer state mirrored from the web UI
    var phase = "idle"
    var title = ""
    var isBreak = false
    var pausedRemaining = 0.0
    var pausedTotal = 1.0
    var timeline: [Segment] = []
    var lastPassed = 0
    var warned = Set<Double>()

    // Settings mirrored from the web UI
    var pack = "bowl"
    var ambience = "off"
    var volume: Float = 0.7
    var warnOn = true
    var barStyle = "clock"
    var barTitle = false

    // Updates (see the Updates extension at the bottom)
    var autoCheck = true
    var updateStatus = "idle"   // idle | checking | current | available | downloading | error
    var updateLatest = ""
    var updateError = ""
    var updateZip: URL?
    var updatePage: URL?
    var updateTimer: Timer?
    var updateMenuItem: NSMenuItem?

    var latestState: String?
    var pipOn = false
    var savedFrame: NSRect?
    // The main window's zoom (View menu). The page keeps it in settings and sends it here; the mini timer stays at 100%.
    var zoomLevel: CGFloat = 1

    // Audio
    var players: [AVAudioPlayer] = []
    var ambPlayer: AVAudioPlayer?
    var ambName = ""
    var ambTarget: Float = 0
    var ambStopWork: DispatchWorkItem?
    var ambPreviewUntil = Date.distantPast

    let bg = NSColor(srgbRed: 14/255, green: 13/255, blue: 12/255, alpha: 1)
    lazy var webDir: URL = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true)
    lazy var stateURL: URL = {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Tempo", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("state.json")
    }()

    // MARK: Launch

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.appearance = NSAppearance(named: .darkAqua)
        latestState = try? String(contentsOf: stateURL, encoding: .utf8)
        buildMainMenu()
        buildWindow()
        buildStatusItem()
        registerHotKey()

        let center = UNUserNotificationCenter.current()
        center.delegate = self
        center.requestAuthorization(options: [.alert, .sound]) { _, _ in }

        ticker = Timer(timeInterval: 0.25, repeats: true) { [weak self] _ in self?.tick() }
        RunLoop.main.add(ticker!, forMode: .common)
        startUpdateChecks()

        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    // Saves in the web views are debounced; write any pending one before quitting.
    var quitReplied = false
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        let views = [webView, popWeb].compactMap { $0 }
        if views.isEmpty { return .terminateNow }
        let group = DispatchGroup()
        for w in views {
            group.enter()
            // flush() hands back the unsaved state (or 0); write it here so it can't race the quit.
            w.evaluateJavaScript("(window.Tempo && window.Tempo.flush && window.Tempo.flush()) || 0") { [weak self] result, _ in
                if let s = result as? String, let self { self.latestState = s; try? s.data(using: .utf8)?.write(to: self.stateURL, options: .atomic) }
                group.leave()
            }
        }
        let reply = { [weak self] in
            guard let self, !self.quitReplied else { return }
            self.quitReplied = true
            NSApp.reply(toApplicationShouldTerminate: true)
        }
        group.notify(queue: .main, execute: reply)
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5, execute: reply)
        return .terminateLater
    }

    func applicationWillTerminate(_ notification: Notification) {
        if pipOn, let f = savedFrame { window.setFrame(f, display: false) }
    }

    func makeWeb(pop: Bool) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "tempo")
        config.mediaTypesRequiringUserActionForPlayback = []
        let w = WKWebView(frame: .zero, configuration: config)
        injectState(w)
        w.navigationDelegate = self
        w.setValue(false, forKey: "drawsBackground")
        if #available(macOS 13.3, *) { w.isInspectable = true }
        let url = URL(string: webDir.appendingPathComponent("index.html").absoluteString + (pop ? "?view=pop" : ""))!
        w.loadFileURL(url, allowingReadAccessTo: webDir)
        return w
    }

    func injectState(_ w: WKWebView) {
        let ucc = w.configuration.userContentController
        ucc.removeAllUserScripts()
        if let json = latestState, let d = json.data(using: .utf8), (try? JSONSerialization.jsonObject(with: d)) != nil {
            ucc.addUserScript(WKUserScript(source: "window.__TEMPO_STATE__ = \(json);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
    }

    func buildWindow() {
        webView = makeWeb(pop: false)
        if #available(macOS 12.0, *) { webView.underPageBackgroundColor = bg }

        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1120, height: 760),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        window.title = "Tempo"
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.backgroundColor = bg
        window.minSize = NSSize(width: 280, height: 260)
        window.isReleasedWhenClosed = false
        window.delegate = self
        window.contentView = webView
        window.center()
        window.setFrameAutosaveName("TempoMainWindow")
    }

    func buildMainMenu() {
        let main = NSMenu()
        func sub(_ title: String, _ items: [NSMenuItem]) {
            let item = NSMenuItem(); let m = NSMenu(title: title)
            items.forEach { m.addItem($0) }; item.submenu = m; main.addItem(item)
        }
        func mi(_ t: String, _ a: Selector?, _ k: String = "", _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
            let i = NSMenuItem(title: t, action: a, keyEquivalent: k); i.keyEquivalentModifierMask = mods; return i
        }
        let upd = mi("Check for Updates…", #selector(menuCheckUpdates))
        updateMenuItem = upd
        sub("Tempo", [
            mi("About Tempo", #selector(NSApplication.orderFrontStandardAboutPanel(_:))),
            upd,
            .separator(),
            mi("Settings…", #selector(openSettings), ","),
            .separator(),
            mi("Hide Tempo", #selector(NSApplication.hide(_:)), "h"),
            mi("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
            .separator(),
            mi("Quit Tempo", #selector(NSApplication.terminate(_:)), "q"),
        ])
        sub("File", [
            mi("New Plan", #selector(menuNewPlan), "n"),
            mi("New Project", #selector(menuNewProject), "n", [.command, .shift]),
        ])
        sub("Edit", [
            mi("Undo", Selector(("undo:")), "z"),
            mi("Redo", Selector(("redo:")), "z", [.command, .shift]),
            .separator(),
            mi("Cut", #selector(NSText.cut(_:)), "x"),
            mi("Copy", #selector(NSText.copy(_:)), "c"),
            mi("Paste", #selector(NSText.paste(_:)), "v"),
            mi("Select All", #selector(NSText.selectAll(_:)), "a"),
        ])
        // ⌘+ / ⌘- / ⌘0. The page sees these keys first and handles them itself; the items are here to be found and clicked.
        sub("View", [
            mi("Zoom In", #selector(menuZoomIn), "="),
            mi("Zoom Out", #selector(menuZoomOut), "-"),
            mi("Actual Size", #selector(menuZoomReset), "0"),
        ])
        sub("Timer", [
            mi("Pause / Resume", #selector(menuToggle), "p"),
            mi("Finish Block", #selector(menuSkip), "]"),
            mi("Show Timer", #selector(menuShow), "t"),
            .separator(),
            mi("Mini Timer", #selector(menuPip), "m", [.command, .shift]),
        ])
        sub("Window", [
            mi("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"),
            mi("Close", #selector(NSWindow.performClose(_:)), "w"),
            mi("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control]),
        ])
        NSApp.mainMenu = main
    }

    func buildStatusItem() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        if let b = statusItem.button {
            b.imagePosition = .imageLeading
            b.target = self
            b.action = #selector(togglePopover)
            b.sendAction(on: [.leftMouseUp, .rightMouseUp])
        }
        popWeb = makeWeb(pop: true)
        if #available(macOS 12.0, *) { popWeb.underPageBackgroundColor = .clear }
        popWeb.frame = NSRect(x: 0, y: 0, width: 360, height: 560)
        let vc = NSViewController()
        vc.view = popWeb
        popover = NSPopover()
        popover.contentViewController = vc
        popover.behavior = .transient
        popover.animates = true
        popover.appearance = NSAppearance(named: .darkAqua)
        popover.contentSize = NSSize(width: 360, height: 560)
        refreshStatus()
    }

    // ⌃⌥Space opens the menu bar panel from anywhere.
    func registerHotKey() {
        var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        InstallEventHandler(GetApplicationEventTarget(), { _, _, userData in
            guard let userData else { return noErr }
            let me = Unmanaged<AppDelegate>.fromOpaque(userData).takeUnretainedValue()
            DispatchQueue.main.async { me.togglePopover() }
            return noErr
        }, 1, &spec, Unmanaged.passUnretained(self).toOpaque(), nil)
        let id = EventHotKeyID(signature: OSType(0x54454D50), id: 1)
        RegisterEventHotKey(UInt32(kVK_Space), UInt32(controlKey | optionKey), id, GetApplicationEventTarget(), 0, &hotKeyRef)
    }

    // MARK: Commands

    func send(_ command: String, to target: WKWebView? = nil) {
        (target ?? webView).evaluateJavaScript("window.Tempo && window.Tempo.command('\(command)')", completionHandler: nil)
    }
    @objc func togglePopover() {
        if popover.isShown { popover.performClose(nil); return }
        guard let b = statusItem.button else { return }
        NSApp.activate(ignoringOtherApps: true)
        popover.show(relativeTo: b.bounds, of: b, preferredEdge: .minY)
        popover.contentViewController?.view.window?.makeKey()
        popWeb.window?.makeFirstResponder(popWeb)
        send("popShown", to: popWeb)
    }
    @objc func menuToggle() { send("toggle") }
    @objc func menuSkip() { send("skip") }
    @objc func menuShow() { showWindow(); send("show") }
    @objc func menuPip() { setPip(!pipOn) }
    @objc func menuZoomIn() { send("zoomIn") }
    @objc func menuZoomOut() { send("zoomOut") }
    @objc func menuZoomReset() { send("zoomReset") }
    func applyZoom() { webView.pageZoom = pipOn ? 1 : zoomLevel }
    @objc func menuNewPlan() { showWindow(); send("newPlan") }
    @objc func menuNewProject() { showWindow(); send("newProject") }
    @objc func openSettings() { showWindow(); send("settings") }
    func showWindow() { window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true) }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showWindow(); return true
    }
    func windowWillClose(_ notification: Notification) { if pipOn { setPip(false) } }

    // Floating mini timer: a small window that stays above everything.
    func setPip(_ on: Bool) {
        guard on != pipOn else { return }
        pipOn = on
        if on {
            savedFrame = window.frame
            let vis = (window.screen ?? NSScreen.main)!.visibleFrame
            let size = NSSize(width: 300, height: 340)
            let frame = NSRect(x: vis.maxX - size.width - 20, y: vis.maxY - size.height - 20, width: size.width, height: size.height)
            window.level = .floating
            showWindow()
            window.setFrame(frame, display: true, animate: true)
        } else {
            window.level = .normal
            if let f = savedFrame { window.setFrame(f, display: true, animate: true) }
        }
        applyZoom()
        webView.evaluateJavaScript("window.Tempo && window.Tempo.pip(\(on))", completionHandler: nil)
    }

    // MARK: Web view plumbing

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { injectState(w); w.reload() }
    func webView(_ w: WKWebView, didFinish navigation: WKNavigation!) { pushUpdate(to: w) }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, url.scheme == "http" || url.scheme == "https" {
            NSWorkspace.shared.open(url); decisionHandler(.cancel); return
        }
        decisionHandler(.allow)
    }

    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        let fromPop = message.webView === popWeb
        switch type {
        case "save":
            guard let s = body["data"] as? String else { return }
            latestState = s
            try? s.data(using: .utf8)?.write(to: stateURL, options: .atomic)
            // Keep the other view in step.
            (fromPop ? webView : popWeb)?.evaluateJavaScript("window.Tempo && window.Tempo.external(\(s))", completionHandler: nil)
        case "state":
            applyState(body)
        case "cue":
            if let c = body["cue"] as? String { playCue(c) }
        case "preview":
            if let f = body["file"] as? String { play(f, volume: volume) }
        case "previewAmb":
            if let n = body["name"] as? String { ambience = n; ambPreviewUntil = Date().addingTimeInterval(6); updateAmbience() }
        case "pip":
            setPip(!pipOn)
        case "openApp":
            popover.performClose(nil); showWindow()
            if body["focus"] as? Bool == true { send("show") }
        case "openSettings":
            popover.performClose(nil); openSettings()
        case "closePop":
            popover.performClose(nil)
        case "size":
            if let h = body["h"] as? Double {
                let H = CGFloat(min(max(h, 160), 700))
                if abs(popover.contentSize.height - H) > 1 { popover.contentSize = NSSize(width: 360, height: H) }
            }
        case "zoom":
            if !fromPop, let z = body["level"] as? Double { zoomLevel = CGFloat(min(max(z, 0.5), 2)); applyZoom() }
        case "openURL":
            if let u = body["url"] as? String, let url = URL(string: u), ["http", "https"].contains(url.scheme ?? "") { NSWorkspace.shared.open(url) }
        case "quit":
            NSApp.terminate(nil)
        case "update":
            if body["action"] as? String == "install" { installUpdate() } else { checkForUpdates(manual: true) }
        default: break
        }
    }

    func applyState(_ body: [String: Any]) {
        phase = body["phase"] as? String ?? "idle"
        title = body["title"] as? String ?? ""
        isBreak = body["isBreak"] as? Bool ?? false
        pausedRemaining = (body["remaining"] as? Double ?? 0) / 1000
        pausedTotal = max(1, (body["total"] as? Double ?? 0) / 1000)
        if let s = body["settings"] as? [String: Any] {
            pack = s["sound"] as? String ?? "bowl"
            ambience = s["ambience"] as? String ?? "off"
            volume = Float((s["volume"] as? Double ?? 70) / 100)
            warnOn = s["warn"] as? Bool ?? true
            barStyle = s["barStyle"] as? String ?? "clock"
            barTitle = s["barTitle"] as? Bool ?? false
            autoCheck = s["autoUpdate"] as? Bool ?? true
        }
        let raw = body["timeline"] as? [[String: Any]] ?? []
        timeline = raw.compactMap { d in
            guard let s = d["startAt"] as? Double, let e = d["endAt"] as? Double else { return nil }
            return Segment(startAt: Date(timeIntervalSince1970: s / 1000), endAt: Date(timeIntervalSince1970: e / 1000),
                           title: d["title"] as? String ?? "", isBreak: d["isBreak"] as? Bool ?? false,
                           cue: d["cue"] as? String ?? "focus",
                           nTitle: d["nTitle"] as? String ?? "Tempo", nBody: d["nBody"] as? String ?? "")
        }
        lastPassed = timeline.filter { $0.endAt <= Date() }.count
        scheduleNotifications()
        updateActivity()
        updateAmbience()
        refreshStatus()
    }

    // MARK: Clock

    // Cues + menu bar run natively so they stay exact even when the window is hidden.
    func tick() {
        let now = Date()
        if phase == "running", !timeline.isEmpty {
            let passed = timeline.filter { $0.endAt <= now }.count
            if passed > lastPassed {
                let seg = timeline[passed - 1]
                lastPassed = passed
                playCue(seg.cue)
                send("tick")
            }
            if warnOn, let cur = timeline.first(where: { $0.endAt > now }) {
                let rem = cur.endAt.timeIntervalSince(now), len = cur.endAt.timeIntervalSince(cur.startAt)
                let key = cur.endAt.timeIntervalSince1970
                if len >= 180, rem <= 60, rem > 50, !warned.contains(key) {
                    warned.insert(key)
                    if pack != "off" { play("\(pack)-warn", volume: volume * 0.8) }
                }
            }
        }
        updateAmbience()
        refreshStatus()
    }

    // MARK: Sound

    func playCue(_ cue: String) { if pack != "off" { play("\(pack)-\(cue)", volume: volume) } }

    func play(_ name: String, volume v: Float) {
        let url = webDir.appendingPathComponent("sounds/\(name).m4a")
        guard let p = try? AVAudioPlayer(contentsOf: url) else { return }
        p.volume = v
        p.prepareToPlay()
        p.play()
        players.removeAll { !$0.isPlaying }
        players.append(p)
    }

    // Ambience breathes with the session: fades in just after a focus block starts,
    // thins out over its last ten seconds, and is silent during breaks and pauses.
    func updateAmbience() {
        let now = Date()
        var target: Float = 0
        if ambience != "off" {
            if phase == "running", let cur = timeline.first(where: { $0.endAt > now }), !cur.isBreak {
                let rem = cur.endAt.timeIntervalSince(now), el = now.timeIntervalSince(cur.startAt)
                target = el < 1.5 ? 0 : volume * 0.5 * Float(min(1, max(0, rem / 10)))
            }
            if now < ambPreviewUntil { target = max(target, volume * 0.5) }
        }
        if target > 0 {
            ambStopWork?.cancel(); ambStopWork = nil
            if ambPlayer == nil || ambName != ambience {
                ambPlayer?.stop()
                let url = webDir.appendingPathComponent("sounds/amb-\(ambience).m4a")
                guard let p = try? AVAudioPlayer(contentsOf: url) else { return }
                p.numberOfLoops = -1; p.volume = 0; p.prepareToPlay(); p.play()
                ambPlayer = p; ambName = ambience; ambTarget = 0
            }
            if abs(target - ambTarget) > 0.004 {
                let fade: TimeInterval = target > ambTarget ? (ambTarget < 0.01 ? 5 : 0.4) : 0.4
                ambPlayer?.setVolume(target, fadeDuration: fade)
                ambTarget = target
            }
        } else if let p = ambPlayer, ambTarget > 0 {
            p.setVolume(0, fadeDuration: 2.5)
            ambTarget = 0
            let work = DispatchWorkItem { [weak self] in
                guard let self, self.ambTarget == 0 else { return }
                self.ambPlayer?.stop(); self.ambPlayer = nil; self.ambName = ""
            }
            ambStopWork = work
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.8, execute: work)
        }
    }

    // MARK: Menu bar item

    func refreshStatus() {
        guard let b = statusItem?.button else { return }
        let now = Date()
        var rem = 0.0, total = 1.0, t = title, brk = isBreak, active = false
        if phase == "running", let cur = timeline.first(where: { $0.endAt > now }) {
            rem = cur.endAt.timeIntervalSince(now); total = max(1, cur.endAt.timeIntervalSince(cur.startAt))
            t = cur.title; brk = cur.isBreak; active = true
        } else if phase == "paused" {
            rem = pausedRemaining; total = pausedTotal; active = true
        }
        if !active {
            b.image = phase == "ready" ? symbol("checkmark.circle") : markImage(0.75, track: false)
            b.attributedTitle = NSAttributedString(string: "")
            b.toolTip = phase == "ready" ? "Ready for the next one" : phase == "done" ? "Plan complete" : "Tempo"
            return
        }
        let f = max(0, min(1, rem / total))
        var img: NSImage? = nil
        var txt = ""
        var font = NSFont.monospacedDigitSystemFont(ofSize: 13, weight: .medium)
        var baseline: CGFloat = 0
        switch barStyle {
        case "minutes": txt = rem < 60 ? "<1m" : "\(Int(ceil(rem / 60)))m"
        case "pie": img = pieImage(f)
        case "bar": img = barImage(f)
        case "dots":
            let n = max(0, min(5, Int(ceil(f * 5))))
            txt = String(repeating: "●", count: n) + String(repeating: "○", count: 5 - n)
            font = NSFont.systemFont(ofSize: 8.5); baseline = 1.5
        case "moon": txt = ["🌑", "🌘", "🌗", "🌖", "🌕"][Int((f * 4).rounded())]
        case "words": txt = words(f, rem); font = NSFont.systemFont(ofSize: 13, weight: .medium)
        case "icon": img = markImage(f, track: true)
        default: txt = clock(rem)
        }
        if phase == "paused" { img = symbol("pause.circle") }
        else if brk && img == nil { img = symbol("cup.and.saucer") }
        var parts: [NSAttributedString] = []
        if !txt.isEmpty { parts.append(NSAttributedString(string: txt, attributes: [.font: font, .baselineOffset: baseline])) }
        if barTitle && !t.isEmpty {
            let short = t.count > 22 ? String(t.prefix(21)) + "…" : t
            parts.append(NSAttributedString(string: (parts.isEmpty ? "" : "  ") + short, attributes: [.font: NSFont.systemFont(ofSize: 13)]))
        }
        let s = NSMutableAttributedString(string: (img != nil && !parts.isEmpty) ? " " : "")
        parts.forEach { s.append($0) }
        b.image = img
        b.attributedTitle = s
        b.toolTip = "\(t) · \(clock(rem)) left"
    }

    func words(_ f: Double, _ rem: Double) -> String {
        if rem <= 60 { return "last minute" }
        if f > 0.85 { return "just started" }
        if f > 0.62 { return "¾ left" }
        if f > 0.38 { return "half left" }
        if f > 0.15 { return "¼ left" }
        return "almost done"
    }

    func clock(_ seconds: Double) -> String {
        let s = max(0, Int(ceil(seconds)))
        let h = s / 3600, m = (s % 3600) / 60, x = s % 60
        return h > 0 ? String(format: "%d:%02d:%02d", h, m, x) : String(format: "%02d:%02d", m, x)
    }

    func symbol(_ name: String) -> NSImage? {
        let img = NSImage(systemSymbolName: name, accessibilityDescription: "Tempo")?
            .withSymbolConfiguration(.init(pointSize: 13, weight: .medium))
        img?.isTemplate = true
        return img
    }

    func template(_ size: NSSize, _ draw: @escaping (NSRect) -> Void) -> NSImage {
        let img = NSImage(size: size, flipped: false) { r in draw(r); return true }
        img.isTemplate = true
        return img
    }

    func pieImage(_ f: Double) -> NSImage {
        template(NSSize(width: 16, height: 16)) { _ in
            let c = NSPoint(x: 8, y: 8)
            NSColor.black.setStroke()
            let ring = NSBezierPath(ovalIn: NSRect(x: 1.6, y: 1.6, width: 12.8, height: 12.8)); ring.lineWidth = 1.3; ring.stroke()
            if f > 0.001 {
                let p = NSBezierPath(); p.move(to: c)
                p.appendArc(withCenter: c, radius: 4.6, startAngle: 90, endAngle: 90 - 360 * CGFloat(f), clockwise: true)
                p.close(); NSColor.black.setFill(); p.fill()
            }
        }
    }

    func barImage(_ f: Double) -> NSImage {
        template(NSSize(width: 28, height: 16)) { _ in
            NSColor.black.setStroke()
            let outer = NSBezierPath(roundedRect: NSRect(x: 1, y: 4, width: 26, height: 8), xRadius: 3, yRadius: 3)
            outer.lineWidth = 1.2; outer.stroke()
            let w = max(0, 22 * CGFloat(f))
            if w > 0.5 { NSColor.black.setFill(); NSBezierPath(roundedRect: NSRect(x: 3, y: 6, width: w, height: 4), xRadius: 1.6, yRadius: 1.6).fill() }
        }
    }

    // Tempo's mark: a ring that empties as the block runs.
    func markImage(_ f: Double, track: Bool) -> NSImage {
        template(NSSize(width: 16, height: 16)) { _ in
            let c = NSPoint(x: 8, y: 8)
            if track {
                NSColor.black.withAlphaComponent(0.28).setStroke()
                let t = NSBezierPath(ovalIn: NSRect(x: 2.2, y: 2.2, width: 11.6, height: 11.6)); t.lineWidth = 2; t.stroke()
            }
            NSColor.black.setStroke()
            let a = NSBezierPath()
            a.appendArc(withCenter: c, radius: 5.8, startAngle: 90, endAngle: 90 - 360 * CGFloat(max(0.02, f)), clockwise: true)
            a.lineWidth = 2; a.lineCapStyle = .round; a.stroke()
        }
    }

    // MARK: Notifications

    func scheduleNotifications() {
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        guard phase == "running" else { return }
        for (i, seg) in timeline.enumerated() where seg.endAt.timeIntervalSinceNow > 0.5 {
            let content = UNMutableNotificationContent()
            content.title = seg.nTitle
            content.body = seg.nBody
            content.interruptionLevel = .timeSensitive
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: seg.endAt.timeIntervalSinceNow, repeats: false)
            center.add(UNNotificationRequest(identifier: "tempo.\(i)", content: content, trigger: trigger))
        }
    }

    func updateActivity() {
        if phase == "running", activity == nil {
            activity = ProcessInfo.processInfo.beginActivity(options: [.userInitiatedAllowingIdleSystemSleep], reason: "Timer running")
        } else if phase != "running", let a = activity {
            ProcessInfo.processInfo.endActivity(a); activity = nil
        }
    }

    // Banners only when Tempo isn't in front; the chime is ours.
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler(window.isKeyWindow ? [] : [.banner, .list])
    }
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        let isUpdate = response.notification.request.identifier == "tempo.update"
        DispatchQueue.main.async { if isUpdate { self.openSettings() } else { self.menuShow() } }
        completionHandler()
    }
}

// MARK: - Updates
// Releases are GitHub releases on manghat/tempo (made by release.sh). Tempo asks for the latest one
// at most once a day; installing is always the user's choice. The check is a plain GET: no identifiers,
// nothing from the user's pages. For testing, launch the binary with TEMPO_UPDATE_FEED=<url> to use another feed.
extension AppDelegate {
    static let releasesAPI = URL(string: "https://api.github.com/repos/manghat/tempo/releases/latest")!
    static let releasesPage = URL(string: "https://github.com/manghat/tempo/releases/latest")!
    static let lastCheckKey = "LastUpdateCheck", notifiedKey = "NotifiedUpdate"

    var currentVersion: String { Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0" }

    static func isNewer(_ a: String, than b: String) -> Bool {
        let x = a.split(separator: ".").map { Int($0) ?? 0 }, y = b.split(separator: ".").map { Int($0) ?? 0 }
        for i in 0..<max(x.count, y.count) {
            let p = i < x.count ? x[i] : 0, q = i < y.count ? y[i] : 0
            if p != q { return p > q }
        }
        return false
    }

    func startUpdateChecks() {
        // The first look waits until the web view has sent its settings (so a switched-off check stays off).
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { [weak self] in self?.checkIfDue() }
        updateTimer = Timer.scheduledTimer(withTimeInterval: 3 * 3600, repeats: true) { [weak self] _ in self?.checkIfDue() }
    }

    func checkIfDue() {
        guard autoCheck, updateStatus != "checking", updateStatus != "downloading", updateStatus != "available" else { return }
        let last = UserDefaults.standard.double(forKey: Self.lastCheckKey)
        // Also re-check while a known update is still waiting, so it shows again after a relaunch.
        let waiting = UserDefaults.standard.string(forKey: Self.notifiedKey).map { Self.isNewer($0, than: currentVersion) } ?? false
        if waiting || Date().timeIntervalSince1970 - last > 20 * 3600 { checkForUpdates(manual: false) }
    }

    @objc func menuCheckUpdates() {
        openSettings()
        if updateStatus != "available" && updateStatus != "downloading" { checkForUpdates(manual: true) }
    }

    func checkForUpdates(manual: Bool) {
        guard updateStatus != "checking", updateStatus != "downloading" else { return }
        let feed = ProcessInfo.processInfo.environment["TEMPO_UPDATE_FEED"].flatMap(URL.init(string:)) ?? Self.releasesAPI
        if manual { setUpdate("checking") }
        var req = URLRequest(url: feed, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        req.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        req.setValue("Tempo/\(currentVersion)", forHTTPHeaderField: "User-Agent")
        URLSession.shared.dataTask(with: req) { [weak self] data, resp, err in
            DispatchQueue.main.async {
                guard let self else { return }
                guard err == nil, (resp as? HTTPURLResponse)?.statusCode == 200, let data,
                      let j = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
                      let tag = j["tag_name"] as? String else {
                    // A quiet background check that fails just tries again later.
                    self.setUpdate(manual ? "error" : "idle", error: manual ? "Couldn't reach GitHub. Try again in a bit." : "")
                    return
                }
                UserDefaults.standard.set(Date().timeIntervalSince1970, forKey: Self.lastCheckKey)
                let v = tag.hasPrefix("v") ? String(tag.dropFirst()) : tag
                let assets = j["assets"] as? [[String: Any]] ?? []
                let zip = (assets.first { $0["name"] as? String == "Tempo.zip" }?["browser_download_url"] as? String).flatMap(URL.init(string:))
                self.updatePage = (j["html_url"] as? String).flatMap(URL.init(string:)) ?? Self.releasesPage
                guard Self.isNewer(v, than: self.currentVersion), let zip, ["https", "http"].contains(zip.scheme ?? "") else {
                    self.setUpdate("current"); return
                }
                self.updateLatest = v; self.updateZip = zip
                self.setUpdate("available")
                self.notifyUpdate(v, banner: !manual)
            }
        }.resume()
    }

    // One banner per new version, so someone who lives in the menu bar still hears about it.
    func notifyUpdate(_ v: String, banner: Bool) {
        guard UserDefaults.standard.string(forKey: Self.notifiedKey) != v else { return }
        UserDefaults.standard.set(v, forKey: Self.notifiedKey)
        guard banner else { return }
        let c = UNMutableNotificationContent()
        c.title = "Tempo \(v) is ready"
        c.body = "Click to update. Your pages and any running timer carry over."
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "tempo.update", content: c, trigger: nil))
    }

    func setUpdate(_ status: String, error: String = "") {
        updateStatus = status; updateError = error
        updateMenuItem?.title = status == "available" ? "Update to Tempo \(updateLatest)…" : "Check for Updates…"
        pushUpdate()
    }

    func pushUpdate(to target: WKWebView? = nil) {
        let info: [String: Any] = ["status": updateStatus, "current": currentVersion, "latest": updateLatest,
                                   "error": updateError, "page": updatePage?.absoluteString ?? Self.releasesPage.absoluteString]
        guard let d = try? JSONSerialization.data(withJSONObject: info), let s = String(data: d, encoding: .utf8) else { return }
        let views = target.map { [$0] } ?? [webView, popWeb].compactMap { $0 }
        for w in views { w.evaluateJavaScript("window.Tempo && window.Tempo.update && window.Tempo.update(\(s))", completionHandler: nil) }
    }

    func installUpdate() {
        guard updateStatus == "available", let zip = updateZip else { return }
        let fm = FileManager.default, dest = Bundle.main.bundleURL
        // Tempo can only swap itself if it may write where it lives. Otherwise (a read-only folder, or macOS
        // running a translocated copy) the release page is the way.
        if dest.path.contains("/AppTranslocation/") || !fm.isWritableFile(atPath: dest.deletingLastPathComponent().path)
            || !fm.isWritableFile(atPath: dest.path) {
            NSWorkspace.shared.open(updatePage ?? Self.releasesPage); return
        }
        let expect = updateLatest
        setUpdate("downloading")
        URLSession.shared.downloadTask(with: zip) { [weak self] tmp, resp, err in
            // `tmp` is deleted when this handler returns, so unpack it here.
            var staged: URL?
            if let self, let tmp, err == nil, (resp as? HTTPURLResponse)?.statusCode == 200 { staged = self.stage(tmp, version: expect) }
            DispatchQueue.main.async {
                guard let self else { return }
                guard let staged else {
                    self.setUpdate("available", error: "The download didn't work. Try again, or get it from the release page.")
                    return
                }
                self.relaunch(into: staged)
            }
        }.resume()
    }

    // Unzips the download and checks it really is a Tempo of the expected version, intact.
    func stage(_ zip: URL, version: String) -> URL? {
        let fm = FileManager.default
        let dir = fm.temporaryDirectory.appendingPathComponent("TempoUpdate-\(UUID().uuidString)", isDirectory: true)
        let z = dir.appendingPathComponent("Tempo.zip"), app = dir.appendingPathComponent("Tempo.app")
        guard (try? fm.createDirectory(at: dir, withIntermediateDirectories: true)) != nil,
              (try? fm.moveItem(at: zip, to: z)) != nil,
              runTool("/usr/bin/ditto", ["-x", "-k", z.path, dir.path]),
              let info = NSDictionary(contentsOf: app.appendingPathComponent("Contents/Info.plist")),
              info["CFBundleIdentifier"] as? String == Bundle.main.bundleIdentifier,
              info["CFBundleShortVersionString"] as? String == version,
              runTool("/usr/bin/codesign", ["--verify", "--deep", "--strict", app.path]) else {
            try? fm.removeItem(at: dir); return nil
        }
        try? fm.removeItem(at: z)
        return app
    }

    func runTool(_ path: String, _ args: [String]) -> Bool {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: path); p.arguments = args
        p.standardOutput = FileHandle.nullDevice; p.standardError = FileHandle.nullDevice
        do { try p.run(); p.waitUntilExit(); return p.terminationStatus == 0 } catch { return false }
    }

    // A small shell helper waits for Tempo to quit (state is saved on the way out), swaps the bundle,
    // and opens the new one. If the swap fails it puts the old app back.
    func relaunch(into app: URL) {
        let script = """
        while /bin/kill -0 "$1" 2>/dev/null; do /bin/sleep 0.2; done
        /bin/rm -rf "$2.old"
        if /bin/mv "$2" "$2.old"; then
          if /bin/mv "$3" "$2"; then /bin/rm -rf "$2.old"; else /bin/mv "$2.old" "$2"; fi
        fi
        /usr/bin/xattr -dr com.apple.quarantine "$2" 2>/dev/null
        /usr/bin/open "$2"
        /bin/rm -rf "$4"
        """
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/bin/bash")
        p.arguments = ["-c", script, "tempo-update", String(getpid()), Bundle.main.bundleURL.path, app.path,
                       app.deletingLastPathComponent().path]
        do { try p.run() } catch {
            setUpdate("available", error: "Tempo couldn't restart itself. Get the update from the release page."); return
        }
        // Not NSApp.terminate directly: we're inside a main-queue block, and the quit waits on main-queue
        // callbacks (the views' flush, the 1.5s fallback) that can't run until this block returns.
        NSApp.perform(#selector(NSApplication.terminate(_:)), with: nil, afterDelay: 0)
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
