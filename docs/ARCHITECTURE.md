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
`scopeRange(L, key)` → `[from, to, root]` for a branch (`from` is `root + 0.5` for a parent, so a plan's unplanned block, at `line + 0.5`, is inside it). `rollup(doc, L)` → a node per task and parent, plus node `-1` for the page: `size` = `max(own number, kids)`, `kids`, `gap` (unplanned) / `over`, `gaps` (open unplanned in the subtree), `counted` / `logged`, `mins` (plan: still to run), `open` (open steps + open gaps; 0 = done), `steps` / `openSteps`, `first`. Built bottom up in one pass. `nodeFor(doc, L, key)` picks a branch's node; `budgetMarks(doc, L)` says which parents' own numbers to draw as estimates.
`planSnapshot(doc, scope)` → the blocks a plan runs in reading order with `path` and `ends` (branches a block finishes), including one `rest: true` block per parent with unplanned time (key `parentKey + ' › …'` (`REST`), `line: parent + 0.5`, placed after the parent's last line; inner parents first). Code that maps blocks to page lines uses `Math.floor(x.line)`. `nextTask(doc, afterKey, scope)`; `projectStats(doc, scope)` (from the roll-up node: `planned`, `counted`, `left`, `gap`); `doneBranches(doc)` (parents whose node has `open === 0`).
`toggleChecks(text, kind, lines)` and `moveBlock(text, kind, line, dir, lo, hi)` are the pure halves of ⌘⇧↵ and ⌥⇧↑↓; `moveBlock` returns `order` (new line → old line) so `carryKeys(doc, old, new, pairs)` can move progress exactly.
`taskMatch()` requires a separator (`- : | = @` with whitespace) or an explicit unit. `hlLine()` produces the syntax-coloured HTML used by every ledger and excerpt.

## Timer engine (`// Timer engine`)
Timestamps, never decrements: `remaining = segMins*60000 + extra − (now − segStart)`. Pausing stores `pausedAt`; resuming shifts `segStart`. `advance()` loops past every elapsed block (safe after sleep or relaunch). A plan block's length is read live from `run.items`, refreshed from the text by `syncRunFromDoc()` (debounced 1.2s via `scheduleRunSync`). If the running step disappears from the snapshot (checked off or deleted), it counts as finished: its real time goes into `run.log`, the run moves to the next surviving step with a fresh `segStart` (or to `done`), and the cue plays. `cmd()` handles toggle/skip/restart/add5/stop. A project run keeps `run.scope` across pomodoros: the ready screen's "Start" passes it to `startPomodoro(…, within)`, so zooming out mid-run doesn't widen the run.

## Rendering
- `renderAll()` re-renders everything; `renderTick()` (every 250ms) only updates elements with `data-live="clock|band|runbar|pnring|track"`.
- **Ledger** (`makeLedger(host, getDoc, {compact})`): a transparent `<textarea>` over a `.lg-mirror` of syntax-coloured lines; answers are absolutely positioned at each mirror line's `offsetTop` (`layoutAnswers`). `ledgerRows(doc)` decides what each line shows (indexed by page line); `answerQ(q, doc, scope)` answers `?` lines for their branch; `lineMarks()` dims done lines and branches.
  - The textarea shows a **view**, not the page: `projectView(doc)` returns the zoomed branch (dedented to the left edge) with folded subtrees hidden; `view.vis[k]` is the page line on view line k. Typing goes through `mapEdit(view, lines)`, which diffs the view and rebuilds the page so hidden lines stay attached to the line above them. While focused the editor keeps its own view (so a just-typed blank line doesn't vanish); it re-projects on blur, on fold/zoom (`viewChanged`) and when the page changed elsewhere (`ed.lastFull`).
  - Structural keys (Tab/⇧Tab, Enter, ⌥⇧↑↓, ⌘⇧↵, ⌘./⌘⇧.) compute a new page in `indentOp/moveOp/checkOp` (the last two call `moveBlock` / `toggleChecks`), then `applyFull()` replaces only the changed span through `execCommand('insertText')` so ⌘Z works. `applyFull` passes `sel.pairs` (known line moves) to `carryKeys`.
  - `.lg-gut` holds bullets (parents only) and indent guides, positioned by measured monospace column width. `.lg-zoom` (inserted before the host) holds breadcrumbs and the zoomed branch's name + total. Used in `#ledger` (main), `#drawerEditor` (timer drawer), `#popEditor` (menu bar). Note the host element itself gets the `.ledger` class.
- **Dock** (`dockHTML(doc, withChip)`): run chip + summary + primary action. Reused under the drawer and in the popover.
- **Focus view**: `renderFocus()`, `focusTick()`; `renderNotes()` shows the running task's notes; `renderPeek()` shows a 3-line excerpt of the page (last done, now, next); `readyHTML()` / `renderDone()` for between-blocks screens.
- **Popover**: `renderPop()` + `popNowHTML()`; a ResizeObserver reports height to native (`size`).
- Clicks go through one delegated handler (`ACTS` map keyed by `data-act`). Two-step confirm for destructive actions: `arm(btn, label, fn)`.

Clicking `split` (`splitTask`) inserts an indented line under a big step and puts the caret there; a parent's `N unplanned` (`data-end`) inserts one at the end of its branch, indented like its children. `hlLine(raw, kind, bud)` draws a parent's own number as an estimate (`.hl-est`, `.over`). The timer view shows the step's path in `#fPath`; the popover in `.pn-path`.

## Native bridge messages (web → Swift, `webkit.messageHandlers.tempo`)
`save`, `state`, `cue`, `preview`, `previewAmb`, `pip`, `openApp`, `openSettings`, `closePop`, `size`, `openURL`, `quit`, `update` (`action: 'check' | 'install'`).
`state` carries a `timeline` of upcoming segment ends (with notification text and which cue to play) so Swift can fire sounds, banners and the menu bar countdown exactly, even with the window hidden. When the native tick sees a segment end it plays the cue and calls `Tempo.command('tick')`.
Swift → web: `Tempo.command(...)` (`toggle`, `skip`, `show`, `tick`, `settings`, `newPlan`, `newProject`, `popShown`), `Tempo.external(state)`, `Tempo.pip(bool)`, `Tempo.flush()` (on quit; returns the unsaved state JSON or null). `Tempo.update({ status, current, latest, error, page })` (after every page load and whenever the update status changes).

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

## Tests
`tests/outline.html` loads the app in a hidden frame with `?test` (which exposes `window.TempoTest`: the parser, roll-up, rows, answers, dock, `toggleChecks`, `moveBlock`, `carryKeys`) and checks every case in `docs/OUTLINE.md` "Roll-up, case by case". Serve the repo root (`python3 -m http.server 4301 -d .`) and open `/tests/outline.html`; it shows each case passing or failing and leaves the results in `window.__results` for a headless runner.

## Launch page (`site/`)
Static and dependency-free: `index.html`, `site.css` (tokens copied from `web/styles.css`), `demo.js`, `icon.png`/`favicon.png` (resized from `.build/icon-1024.png`) and `sounds/` (copies of the `*-focus` and `*-break` cues). `demo.js` reimplements a subset of the app on purpose, so the page never depends on app internals: the parser regexes, `hlLine`-style colouring (estimates included), plan schedule and questions, project dots and questions, the branch roll-up (`rollup()` and `planSteps()`, the same `max(own, children)` rule with unplanned blocks), and Tab/Enter/⌘⇧↵/⌘↵. It doesn't fold, zoom or persist anything. If the syntax rules change in `web/app.js`, update `site/demo.js` to match.
