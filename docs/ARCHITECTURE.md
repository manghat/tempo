# Tempo — architecture

```
web/ (UI, runs in WKWebView or any browser)        mac/main.swift (native shell)
  app.js ── state S ── save() ──────────────── "save" ──▶ writes state.json, mirrors to the other view
          ── syncNative() ──────────────────── "state" ─▶ timeline → notifications, cues, menu bar, ambience
          ◀── window.Tempo.command('tick' …) ─────────── natural block ends, menu items, hotkey
          ◀── window.Tempo.external(state) ───────────── edits made in the other view
```

Two web views load the same `index.html`:
- **Main window**: `index.html` (`body.v-main`). This is `PRIMARY`: it owns the clock and advances blocks.
- **Menu bar popover**: `index.html?view=pop` (`body.v-pop`). Displays and edits; never advances the clock on its own.
In a plain browser both work (two tabs sync via the `storage` event); sound and notifications fall back to Web Audio / Notification API.

## State (`S`, persisted as `tempo.v2`; shape version `v: 3`)
```js
{ v: 3, current: docId,
  docs: [{ id, kind: 'plan'|'project', name, text, progress: { [taskKey]: pomodorosDone },
           folded: { [lineKey]: true }, zoom: lineKey | null, created, updated }],
  settings: { pomo, short, long, longEvery, autoBreak, sound, ambience, volume, warn, barStyle, barTitle, guide },
  pomoStreak,            // focus sessions done, drives long breaks
  run: null | { docId, kind, phase: 'running'|'paused'|'ready'|'done', segStart, pausedAt, extra, startedAt,
                scope,     // lineKey of the branch being run (zoomed when started), or null for the whole page
                // plan:    items (snapshot of steps, each with path + ends), index, curKey, finishedAt, log: [{ key, mins, planned }]
                // project: isBreak, long, taskKey, lastKey, title, note, pending, branchDone (title of a branch just finished) } }
```
- `migrate()` upgrades older shapes (v1 had one plan + one project; v2 lacked `folded`/`zoom`). Add to it whenever the shape changes. Anything with a `docs` array is treated as v2 or later (a newer `v` is kept as is), so a state file written by a later build is never mistaken for v1 and replaced with samples.
- `save()` is debounced (150ms). `writeNow()` writes immediately; the Mac app calls it as `Tempo.flush()` from `applicationShouldTerminate` and writes the returned state itself, so ⌘Q right after typing loses nothing.
- Native injects saved state as `window.__TEMPO_STATE__` before load; the browser uses localStorage.
- `lineKey` / `taskKey` = the line's name lowercased (before the number), prefixed by its parents' names joined with ` › ` (`build › auth`). Top-level keys are just the name, so pre-outline progress still matches. `carryKeys()` moves progress, folds, zoom and run keys when lines are renamed or re-parented (lines are matched by position around the edit; a key that still exists elsewhere is never moved; nothing is deleted from `progress`).

## Parser (`// Parser`, `// Outline`)
`parseLines(text, kind)` (memoised) → one entry per line: `task | group | note | q | comment | blank`, each with `ind`, `parent`, `end` (last line of its subtree), `depth`, `kids`, `key`, `path` (ancestor titles), `own`/`done` (✓, inherited). A *group* is any line with a task under it (`budget` = its own number). `parse()` = steps (leaf tasks) only.
`scopeRange(L, key)` → `[from, to, root]` for a branch. `rollup(doc, L)` → per-parent totals. `planSnapshot(doc, scope)` → runnable steps in reading order with `path` and `ends` (branches a step finishes). `nextTask(doc, afterKey, scope)`, `projectStats(doc, scope)`, `doneBranches(doc)`.
`taskMatch()` requires a separator (`- : | = @` with whitespace) or an explicit unit. `hlLine()` produces the syntax-coloured HTML used by every ledger and excerpt.

## Timer engine (`// Timer engine`)
Timestamps, never decrements: `remaining = segMins*60000 + extra − (now − segStart)`. Pausing stores `pausedAt`; resuming shifts `segStart`. `advance()` loops past every elapsed block (safe after sleep or relaunch). A plan block's length is read live from `run.items`, refreshed from the text by `syncRunFromDoc()` (debounced 1.2s via `scheduleRunSync`). If the running step disappears from the snapshot (checked off or deleted), it counts as finished: its real time goes into `run.log`, the run moves to the next surviving step with a fresh `segStart` (or to `done`), and the cue plays. `cmd()` handles toggle/skip/restart/add5/stop. A project run keeps `run.scope` across pomodoros: the ready screen's "Start" passes it to `startPomodoro(…, within)`, so zooming out mid-run doesn't widen the run.

## Rendering
- `renderAll()` re-renders everything; `renderTick()` (every 250ms) only updates elements with `data-live="clock|band|runbar|pnring|track"`.
- **Ledger** (`makeLedger(host, getDoc, {compact})`): a transparent `<textarea>` over a `.lg-mirror` of syntax-coloured lines; answers are absolutely positioned at each mirror line's `offsetTop` (`layoutAnswers`). `ledgerRows(doc)` decides what each line shows (indexed by page line); `answerQ(q, doc, scope)` answers `?` lines for their branch; `lineMarks()` dims done lines and branches.
  - The textarea shows a **view**, not the page: `projectView(doc)` returns the zoomed branch (dedented to the left edge) with folded subtrees hidden; `view.vis[k]` is the page line on view line k. Typing goes through `mapEdit(view, lines)`, which diffs the view and rebuilds the page so hidden lines stay attached to the line above them. While focused the editor keeps its own view (so a just-typed blank line doesn't vanish); it re-projects on blur, on fold/zoom (`viewChanged`) and when the page changed elsewhere (`ed.lastFull`).
  - Structural keys (Tab/⇧Tab, Enter, ⌥⇧↑↓, ⌘⇧↵, ⌘./⌘⇧.) compute a new page in `indentOp/moveOp/checkOp`, then `applyFull()` replaces only the changed span through `execCommand('insertText')` so ⌘Z works.
  - **Indentation in the view is tabs.** `toView()` shows each leading space of a line as one `\t` (a page tab counts 2), and CSS `tab-size` gives a tab a fixed width (0.8 × font size), so a level is the same width in any font. `fromView()` turns each leading character back into a space; `p2v`/`v2p` map caret offsets between page and view. Copy/cut put spaces on the clipboard; pasted indentation becomes tabs. Only leading whitespace differs between a view line and its page line.
  - **Everything is measured from the mirror**, not from a character width: `charBox(lineEl, offset, origin)` uses a Range on the mirror's text. The mirror and textarea must lay text out identically, so kerning and ligatures are off and comments are italic only in the mono font.
  - **The caret is drawn** (`.lg-caret`, `drawCaret()`): `caret-color: transparent` on the textarea; the bar is placed from `charBox` at the caret offset, 84% of the glyph box tall, snapped to device pixels, redrawn on selectionchange/input/paint/resize, solid for 550ms after any key then blinking. Hidden when there's a selection or the window isn't focused; the native caret is used while composing (`.composing`).
  - `.lg-gut` holds bullets (nested lines and parents; top-level leaves and top-level `?` lines stay bare; `.outlined` on the host makes room), fold chevrons (`.lg-fold`, parents, shown on hover via `hov`) and indent guides, all at the x of the line's first non-indent character. Clicking a bullet calls `openLine()` (zoom); the chevron or ⌥-click folds. Answer-column buttons `preventDefault` on mousedown while the textarea has focus (a blur re-rendered the column and swallowed the click). `.lg-zoom` (inserted before the host) holds breadcrumbs, a back button and the zoomed line as a `contenteditable` heading (`.zc-title`): typing rewrites that page line (and keeps `doc.zoom` on it); Enter/↓/Esc go to the page. `setZoom()` plays `.z-in`/`.z-out` on each editor of the page. Used in `#ledger` (main), `#drawerEditor` (timer drawer), `#popEditor` (menu bar). Note the host element itself gets the `.ledger` class.
- **Dock** (`dockHTML(doc, withChip)`): run chip + summary + primary action. Reused under the drawer and in the popover.
- **Focus view**: `renderFocus()`, `focusTick()`; `renderNotes()` shows the running task's notes; `renderPeek()` shows a 3-line excerpt of the page (last done, now, next); `readyHTML()` / `renderDone()` for between-blocks screens.
- **Popover**: `renderPop()` + `popNowHTML()`; a ResizeObserver reports height to native (`size`).
- Clicks go through one delegated handler (`ACTS` map keyed by `data-act`). Two-step confirm for destructive actions: `arm(btn, label, fn)`.

Clicking `split` (`splitTask`) inserts an indented line under a big step and puts the caret there. The timer view shows the step's path in `#fPath`; the popover in `.pn-path`.

## Type & zoom (`// Type & zoom`)
`settings.font` (`mono`/`allo`/`system`), `textSize` (%), `edWeight`, `alloRound`, `zoom` (defaults in `DEFAULT_SETTINGS`, so no migration). `applyType()` (called from `renderAll`/`setSetting`) sets `--ed-font`, `--ts`, `--ed-wght`, `--ed-rond` on `:root` and re-lays out every editor; it also re-runs when fonts finish loading. Fonts are `@font-face`s in `styles.css` over `web/fonts/` (JetBrains Mono latin + latin-ext, Allo variable). `pageZoom(step)` (main window only) steps through `ZOOMS`, saves, shows a small % pill and sends `zoom` to native, which sets `WKWebView.pageZoom` (forced to 1 while the mini timer is on). The page handles ⌘= / ⌘- / ⌘0 itself in the app; View menu items send `zoomIn`/`zoomOut`/`zoomReset`.

## Native bridge messages (web → Swift, `webkit.messageHandlers.tempo`)
`save`, `state`, `zoom`, `cue`, `preview`, `previewAmb`, `pip`, `openApp`, `openSettings`, `closePop`, `size`, `openURL`, `quit`, `update` (`action: 'check' | 'install'`).
`state` carries a `timeline` of upcoming segment ends (with notification text and which cue to play) so Swift can fire sounds, banners and the menu bar countdown exactly, even with the window hidden. When the native tick sees a segment end it plays the cue and calls `Tempo.command('tick')`.
Swift → web: `Tempo.command(...)` (`toggle`, `skip`, `show`, `tick`, `settings`, `newPlan`, `newProject`, `popShown`, `zoomIn`, `zoomOut`, `zoomReset`), `Tempo.external(state)`, `Tempo.pip(bool)`, `Tempo.flush()` (on quit; returns the unsaved state JSON or null). `Tempo.update({ status, current, latest, error, page })` (after every page load and whenever the update status changes).

## Updates (`// MARK: - Updates` in `main.swift`)
The feed is GitHub's `releases/latest` for `manghat/tempo` (the releases `release.sh` makes). Native owns the whole flow; the web view just shows it (`renderUpdate()` in Settings → Updates, `.side-update` in the sidebar) and sends `update` messages.
- **Check**: 20s after launch, then every 3h, but a request only goes out if the last one was more than 20h ago, or if a version seen before is still newer than this one. `settings.autoUpdate` (mirrored through `state`) turns the automatic check off. Tempo → Check for Updates… opens Settings and checks right away. A failed background check stays silent.
- **Notify**: one notification per new version (`NotifiedUpdate` in UserDefaults). Clicking it opens Settings.
- **Install** (only when the user clicks): download `Tempo.zip`, `ditto` it into a temp folder, then check that the bundle id is the same, the version is the one advertised, and `codesign --verify --deep --strict` passes. A detached `bash` helper waits for Tempo's pid to exit, moves the old bundle to `Tempo.app.old`, moves the new one in (and puts the old one back if that fails), clears quarantine, `open`s it, and removes the temp folder. Tempo quits through the normal `applicationShouldTerminate` path, so the pending state is flushed first. It's triggered with `perform(_:afterDelay:)`: calling `terminate` inside a main-queue block deadlocks the flush. If the app's folder isn't writable, or macOS is running a translocated copy, Update opens the release page instead.
- **Testing**: launch the binary with `TEMPO_UPDATE_FEED=<url>` to point at a local `latest.json` and zip. Also set `CFFIXED_USER_HOME` so the test copy gets its own Application Support. Preferences still go to the real `app.tempo.timer` domain, so delete `LastUpdateCheck` and `NotifiedUpdate` afterwards.
- **Homebrew**: the cask has `auto_updates true`, so `brew upgrade` leaves a self-updated copy alone (`brew upgrade --greedy` still works).

## Sounds
`node mac/make-sounds.mjs web/sounds` regenerates `{bowl,kalimba,glass,tide}-{focus,break,done,warn}.m4a` and `amb-{brown,rain,waves}.m4a` (AAC via `afconvert`). Native plays them with AVAudioPlayer; ambience uses `setVolume(_:fadeDuration:)`.

## Styles
`styles.css` is ordered: tokens, buttons, shell/sidebar, syntax colours, dots, focus view, drawer, popover, settings, motion, guide, ledger, compact ledger, timer notes/peek, popover fold. Main-window ledger sizing uses container queries on `.doc`; compact ledgers set their own `--fs/--lh/--ans-w`.

## Launch page (`site/`)
Static and dependency-free: `index.html`, `site.css` (tokens copied from `web/styles.css`), `demo.js`, `icon.png`/`favicon.png` (resized from `.build/icon-1024.png`) and `sounds/` (copies of the `*-focus` and `*-break` cues). `demo.js` reimplements a subset of the app on purpose, so the page never depends on app internals: the parser regexes, `hlLine`-style colouring, plan schedule and questions, project dots and questions, branch rollups/budgets, and Tab/Enter/⌘⇧↵/⌘↵. It doesn't fold, zoom or persist anything. If the syntax rules change in `web/app.js`, update `site/demo.js` to match.
