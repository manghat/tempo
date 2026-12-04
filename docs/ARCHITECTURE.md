# Tempo — architecture

```
web/ (UI, runs in WKWebView or any browser)        mac/main.swift (native shell)
  app.js ── state S ── save() ──────────────── "save" ──▶ writes changed page .md files + state.json, mirrors to the other view
          ── syncNative() ──────────────────── "state" ─▶ timeline → notifications, cues, menu bar, ambience
          ◀── window.Tempo.command('tick' …) ─────────── natural block ends, menu items, hotkey
          ◀── window.Tempo.external(state) ───────────── edits made in the other view
```

Two web views load the same `index.html`:
- **Main window**: `index.html` (`body.v-main`). This is `PRIMARY`: it owns the clock and advances blocks.
- **Menu bar popover**: `index.html?view=pop` (`body.v-pop`). Displays and edits; never advances the clock on its own.
In a plain browser both work (two tabs sync via the `storage` event); sound and notifications fall back to Web Audio / Notification API.

## State (`S`, persisted as `tempo.v2`; shape version `v: 4`)
```js
{ v: 4, current: docId,
  docs: [{ id, kind: 'plan'|'project', name, text, progress: { [taskKey]: pomodorosDone },
           folded: { [lineKey]: true }, zoom: lineKey | null, created, updated,
           file,      // its Markdown file in the pages folder (Mac app), or null
           meta }],   // front matter lines Tempo doesn't know, written back unchanged
  onDisk,                // true once every page has been written as a file and read back (see "Pages on disk")
  folder,                // the pages folder if chosen in Settings, else null (the default: see Pages on disk)
  unsynced: [docId],     // pages sent to native whose write isn't confirmed yet
  settings: { pomo, short, long, longEvery, autoBreak, sound, ambience, volume, warn, barStyle, barTitle, guide },
  pomoStreak,            // focus sessions done, drives long breaks
  run: null | { docId, kind, phase: 'running'|'paused'|'ready'|'done', segStart, pausedAt, extra, startedAt,
                scope,     // lineKey of the branch being run (zoomed when started), or null for the whole page
                // plan:    items (snapshot of steps, each with path + ends), index, curKey, finishedAt, log: [{ key, mins, planned }]
                // project: isBreak, long, taskKey, lastKey, title, note, pending, branchDone (title of a branch just finished) } }
```
- `migrate()` upgrades older shapes (v1 had one plan + one project; v2 lacked `folded`/`zoom`). Add to it whenever the shape changes. Anything with a `docs` array is treated as v2 or later (a newer `v` is kept as is), so a state file written by a later build is never mistaken for v1 and replaced with samples.
- `save()` is debounced (150ms). `writeNow()` writes immediately; the Mac app calls it as `Tempo.flush()` from `applicationShouldTerminate` and writes the returned state itself, so ⌘Q right after typing loses nothing.
- Native injects saved state as `window.__TEMPO_STATE__` and the pages folder as `window.__TEMPO_DISK__` as each view loads (not when it's made: the menu bar panel loads after the main window has settled and must start from that); the browser uses localStorage. With `onDisk`, the pages in `state.json` are a safety copy: the files win.
- `lineKey` / `taskKey` = the line's name lowercased (before the number), prefixed by its parents' names joined with ` › ` (`build › auth`). Top-level keys are just the name, so pre-outline progress still matches. `carryKeys()` moves progress, folds, zoom and run keys when lines are renamed or re-parented (lines are matched by position around the edit; a key that still exists elsewhere is never moved; nothing is deleted from `progress`).

## Pages on disk (`// Markdown`, `// State`, `// MARK: - Pages on disk`)
In the Mac app every page is a Markdown file in one folder, by default iCloud Drive's `Tempo` folder (`~/Library/Mobile Documents/com~apple~CloudDocs/Tempo`), or `~/Documents/Tempo/` when iCloud Drive is off (Settings → Pages can pick another). With no folder chosen, launch first moves `.md` files from `~/Documents/Tempo` into the iCloud folder if that has no pages yet (`moveLocalPagesToDefault`: renames, never overwrites). **The files are the source of truth for pages.** `state.json` keeps settings, `current`, `pomoStreak`, the running timer `run` (which points at a page by `id`), the folder, and a copy of every page as a safety net. When the copy and a file disagree, the file wins; the copy is only used when the folder can't be read at all, or for a page whose last write hasn't been confirmed (`S.unsynced`). In a plain browser nothing changes: pages live in localStorage, and import/export use a file picker and downloads.

### A page file
```markdown
---
tempo: 1
id: k3j2h1ab
kind: project
created: 2026-11-30T10:12:03.120Z
progress:
  competitive research: 2
  build › auth: 1
folded:
  - marketing plan
---
# Research first
- [ ] Competitive research - 3
  - pricing pages, app store reviews
- [x] One page pitch - 2
- Build
  - [ ] auth - 2

- ? left
```
- **File name = page name**, made safe for the file system (`/` and `:` become `-`, no leading dot, at most 80 characters) and unique in the folder (`Name 2.md`, case-insensitively). An unnamed page is `Untitled plan.md` / `Untitled project.md`. Renaming the page renames the file. Renaming the file in Finder renames the page.
- **Front matter** holds what isn't text. `tempo: 1` marks a file Tempo wrote (it decides how the body is read, below). `id` and `kind` are always there; `created` when known; `progress`, `folded` and `zoom` only when not empty; `name` only when the file name can't hold the page name exactly (a `/` in it, an empty name, a ` 2` suffix). Keys are quoted (JSON style) only when YAML needs it. Front matter keys Tempo doesn't know (an editor's `tags:`, say) are kept as they are and written back unchanged.
- Hand-edited front matter is read forgivingly: a value that doesn't parse is ignored, never fatal. A file with no front matter becomes a new page (a plan if it looks like one: a plan-ish name or minute-sized numbers; otherwise a project) and gets `id` and front matter the first time Tempo writes it. Before Tempo first rewrites a file it didn't write, the original is copied to `~/Library/Application Support/Tempo/originals/`.

### The body: Markdown that reads well and round-trips exactly
Page text is indented lines. Written as-is it renders as one run-on paragraph, so each line is written as a list item, and reading strips exactly what writing added. Per line (indentation, tabs or spaces, is always kept verbatim in front of the marker):

| Page line | In the file | Read back |
|---|---|---|
| blank (even with spaces) | unchanged | unchanged |
| `# comment` at the left edge | unchanged (a Markdown heading) | unchanged |
| `✓ Outline - 20` (checked) | `- [x] Outline - 20` | `✓ ` + rest |
| `Outline - 20` (an open task, as the parser sees it) | `- [ ] Outline - 20` | rest |
| `1. Step - 2`, `1) …`, `• …` (already a list) | unchanged | unchanged |
| anything else (notes, `?`, `(notes)`, links, `- already a bullet`, indented `#`) | `- ` + line | line without `- ` |
| a line the rules above wouldn't read back exactly (`[x] Task`, `[ ] note`, …) | `+ ` + line | line without `+ `, nothing else touched |

Reading a Tempo file, per line after the indentation: `- [x] ` or `* [x] ` (any case) → `✓ `; `- [ ] ` / `* [ ] ` → removed; `- ` / `* ` → removed; `+ ` → removed (the escape); anything else is kept as it is. The writer checks every line by reading it back and falls back to `+ ` when the plain rule wouldn't survive, so the round trip is exact by construction. The body always ends with one newline, and reading drops exactly one trailing newline (so an editor adding a final newline changes nothing). `\r\n` is read as `\n`.

Comments vs headings: in a file Tempo wrote (`tempo:` in its front matter) a line starting with `#` is a comment, exactly as in Tempo, so `# Morning` stays a comment and shows as a heading in other apps. In any other Markdown file (no `tempo:` key) headings become parents: `# Launch` / `## Copy` turn into top-level and nested lines, and everything under a heading is indented beneath it (two spaces per level). List markers (`-`, `*`, `+`, `- [ ]`) are stripped, `- [x]` becomes `✓ `, numbered items keep their numbers, everything else stays a note. Code fences are kept verbatim. So a foreign file is converted once, on import or when it first appears in the folder; from then on it carries `tempo: 1` and round-trips exactly.

Checking a box in another app (`- [ ]` → `- [x]`) checks the line off in Tempo, and the other way round.

### Storage flow (`// State` in `app.js`, `// MARK: - Pages on disk` in `main.swift`)
- Native owns the folder and the bytes; `app.js` owns the format (`toMarkdown`, `fromMarkdown`), names and merging. Native never parses Markdown except to read `id:` from front matter (to know which file belongs to which page).
- At launch native reads `state.json`, lists the folder once (`*.md`, `*.markdown`, not hidden; the bytes go in `known`) and injects `window.__TEMPO_DISK__ = { ok, folder, error, files: [{ file, md }], names }` next to `__TEMPO_STATE__`, built from `known` (never by reading the folder again). iCloud placeholders (`.Name.md.icloud`) are asked to download and listed as `{ file, pending: true }`; their page is kept from the copy until the real file arrives.
- `load()` → `migrate()` → if the pages are on disk (`S.onDisk`) and the folder is readable, `mergeDisk()` builds `S.docs` from the files: a file whose `id` matches a page replaces that page; an unknown file becomes a new page; a page whose file is gone is dropped, unless its last write wasn't confirmed (`S.unsynced`) or every page vanished at once (a sync hiccup, not a decision). The order of pages comes from the copy; new ones go at the end.
- `save()` (debounced 150ms) → `writeNow()` posts `{ type: 'save', data: <state JSON>, pages: [{ id, file, prev, md }], removed: [{ id, file }] }`. Only pages whose content changed since the last write are sent (`sent` holds each page's last file name + Markdown). Native writes each file atomically (temp + rename), renames `prev` → `file` when the page was renamed, moves files of deleted pages to the Trash, writes `state.json`, then answers `Tempo.disk({ wrote: [{ id, file }], failed: [id], ok, error })`. A page stays in `S.unsynced` until a write of it is confirmed.
- Native never overwrites a file that belongs to another page (its `id` differs): it picks the next free name (`Name 2.md`) and reports the name it used in `wrote`.
- ⌘Q: `Tempo.flush()` returns the same payload (or null); native writes it before quitting.

### Edits made outside Tempo
Native watches the folder with FSEvents (plus a rescan when Tempo becomes active). After 0.3s of quiet it rescans and compares each file with the bytes it last wrote or read, so its own writes never echo. Changes go to the main window as `Tempo.disk({ changed: [{ file, md }], removed: [file] })`; the main window merges them and saves, which mirrors them to the menu bar panel through the usual `external(state)` path.
- A changed file replaces its page's text, progress, folds and zoom (when only the text changed, pomodoros and folds follow renamed lines through `carryKeys`). If you typed in that page in the last 2s, both versions are new: yours stays in the editor and is written to the file, and theirs becomes a separate page, "Name (edited elsewhere)". Nothing is lost and nothing moves under the caret.
- A new file becomes a page. A file gone for two scans in a row (about a second, so editors that save by delete-and-recreate don't flicker) removes its page. If the running timer was on that page, the timer ends, the same as deleting the page in Tempo.
- A page's Markdown is only rewritten when Tempo changes the page, so a file edited elsewhere keeps its formatting until then.

### Migration (shape `v: 4`)
`migrate()` adds `onDisk: false`, `folder: null`, `unsynced: []` and per-page `file`/`meta`. Native backs up `state.json` as `state.backup-<date>-pre-markdown.json` the first time it sees a shape below 4. Then the main window (`migrateToDisk()`) writes every page, after checking in JS that each one's Markdown reads back to the identical page (text, kind, name, created, progress, folds, zoom); native writes each file, reads it back and compares the bytes. Only when every page passes does `S.onDisk` become true. If anything fails, nothing switches, the reason shows in Settings → Pages, and it tries again next launch. The old data is never deleted (the copy in `state.json` and the backup both stay).

### Import and export
- File → Import Markdown… (⌘O), Settings → Pages → Import, or dropping `.md`/`.markdown`/`.txt` files on the window: each file becomes a new page (a fresh `id` if one with that id exists; front matter kept, so a Tempo export comes back with its progress).
- File → Export Page as Markdown… (⇧⌘E) saves the page's file (front matter included) wherever you like. Export All Pages… writes every page into a new `Tempo pages <date>` folder. In a browser, Export downloads the `.md` and Export All downloads each page's `.md` in turn.
- File → Show Pages in Finder reveals the current page's file.

## Parser (`// Parser`, `// Outline`)
`parseLines(text, kind)` (memoised) → one entry per line: `task | group | note | q | comment | blank`, each with `ind`, `parent`, `end` (last line of its subtree), `depth`, `kids`, `key`, `path` (ancestor titles), `own`/`done` (✓, inherited). A *group* is any line with a task under it (`budget` = its own number). `parse()` = steps (leaf tasks) only.
`scopeRange(L, key)` → `[from, to, root]` for a branch (`from` is the line after a parent's own line). `rollup(doc, L)` → a node per task and parent, plus node `-1` for the page: `size` = `max(own number, kids)` in a project, `kids` in a plan, `kids`, `gap` (spare) / `over`, `gaps` (open spare in the subtree), `counted` / `logged`, `mins` (plan: still to run), `open` (open steps, plus open gaps in a project; 0 = done), `steps` / `openSteps`, `first`. Built bottom up in one pass. `nodeFor(doc, L, key)` picks a branch's node; `budgetMarks(doc, L)` says which parents' own numbers to draw as estimates.
`planSnapshot(doc, scope)` → the blocks a plan runs in reading order with `path` and `ends` (branches a block finishes): its open steps only; spare time is never run. `nextTask(doc, afterKey, scope)`; `projectStats(doc, scope)` (from the roll-up node: `planned`, `counted`, `left`, `gap`); `doneBranches(doc)` (parents whose node has `open === 0`).
`toggleChecks(text, kind, lines)` and `moveBlock(text, kind, line, dir, lo, hi)` are the pure halves of ⌘⇧↵ and ⌥⇧↑↓; `moveBlock` returns `order` (new line → old line) so `carryKeys(doc, old, new, pairs)` can move progress exactly.
`taskMatch()` requires a separator (`- : | = @` with whitespace) or an explicit unit. `hlLine()` produces the syntax-coloured HTML used by every ledger and excerpt; `decorate()` colours links, addresses and tags in it and wraps a link's markup in `.hl-mk` (hidden until the caret is in the link).
Every line has `tags` (`tagsOf`, lowercased, `TAG_RE`: `#` + a letter, nested with `/`). `isComment` is `#` *not* followed by a letter, or `//`. `plainText()` turns `[[A › B]]` into `B` and `[x](url)` into `x` for titles; task titles also drop tags. Keys still come from the raw name, so adding a tag to a line is a rename (`carryKeys` keeps its progress). **Use `matchAll` with the shared global regexes** (`WIKI_RE`, `TAG_RE`, `MDLINK_RE`): `plainText` calls `.replace` on them, which resets `lastIndex`, so an `exec` loop that resolves links inside it never ends.

## Links and tags (`// Links and tags`)
`resolveLink(text, from)` → `{ doc, line }` | `{ url }` | null: page by name (`norm` ignores case, tags, spacing), then a `›` path walked down from the top (`findLine`, falling back to the last segment anywhere in the page), then `[[Line]]` on `from`, then on any page. `openLink()` opens it (zooming into a line) or makes the missing page; `jumpTo(doc, line)` shows a line in context (zooms out if it's outside the zoom, opens folded parents) and `flash`es it. `linkTextFor(doc, line, from)` is the shortest text that finds a line. `tagIndex()` (every tag + ancestors, with line counts), `tagged(tag)`, `litLines(L, tag)` (filter), `backlinks(doc)`. View state, not saved: `tagFilter` `{ docId, tag }` (editors add `.ln-dim` to unlit mirror lines and show `.lg-filter`), `tagView` (the main window's `#tagView` list; `.doc.tagmode` hides the page). In `makeLedger`: `tokenAt(text, pos)` finds the link/tag under the caret for ⌘-click and the `.lg-chip`; `[[`/`#` suggestions (`.lg-ac`) open only on input and take ↑↓/Enter/Tab/Esc before the editor's own keys.

## Timer engine (`// Timer engine`)
Timestamps, never decrements: `remaining = segMins*60000 + extra − (now − segStart)`. Pausing stores `pausedAt`; resuming shifts `segStart`. `advance()` loops past every elapsed block (safe after sleep or relaunch). A plan block's length is read live from `run.items`, refreshed from the text by `syncRunFromDoc()` (debounced 1.2s via `scheduleRunSync`). If the running step disappears from the snapshot (checked off or deleted), it counts as finished: its real time goes into `run.log`, the run moves to the next surviving step with a fresh `segStart` (or to `done`), and the cue plays. `cmd()` handles toggle/skip/restart/add5/stop. A project run keeps `run.scope` across pomodoros: the ready screen's "Start" passes it to `startPomodoro(…, within)`, so zooming out mid-run doesn't widen the run.

## Rendering
- `renderAll()` re-renders everything; `renderTick()` (every 250ms) only updates elements with `data-live="clock|band|runbar|pnring|track"`.
- **Ledger** (`makeLedger(host, getDoc, {compact})`): the page is one `contenteditable` (`.lg-mirror`, still the name of the element) holding one `div.ln` per view line of syntax-coloured HTML. The text and selection live in a model inside the ledger (`val`, `s0`/`s1`/`back`); the DOM is a picture of it. Answers are absolutely positioned at each line's `offsetTop` (`layoutAnswers`). `ledgerRows(doc)` decides what each line shows (indexed by page line); `answerQ(q, doc, scope, P)` answers `?` lines for their branch (`ledgerRows` passes the plan's schedule so every `?` line shares one); `lineMarks()` dims done lines and branches.
  - **Every edit is Tempo's.** `beforeinput` is cancelled and applied to the model: typing and deletions (the browser's target range is used, so ⌥⌫ / ⌘⌫ / spellcheck replacements delete what the browser meant), Enter, paste (plain text only), undo/redo from the Edit menu. `replace(a, b, text, kind)` changes view text and calls `commit()`, which maps the view onto the page (`mapEdit`) and calls `onDocText`; structural edits build a whole new page and call `applyFull()` → `setPage()`. The browser still moves the caret and selection (↑/↓ by visual row, ⌥←, ⇧-selection, clicks); `selectionchange` reads it back (`readSel`, through `modelPoint`). After a re-render the selection is written back (`writeSel`, through `domPoint`). Until a paint catches up with the model (`domVal !== val`) the DOM is never read.
  - **Composition** (IME, dictation) is the one time the browser edits the DOM: on `compositionstart` the ledger stops painting the text; `compositionend` reads the composed line back into the model (one undo step) and redraws it. Only the native caret shows meanwhile (`.composing`).
  - **Undo is Tempo's** (`undoS`/`redoS`, each entry the whole page text plus the selection in page terms): a run of typing or deleting at one spot is one step (until a 1.5s pause or a move), each structural edit is one step. ⌘Z / ⌘⇧Z are handled in keydown, `historyUndo`/`historyRedo` cover the Edit menu. A page change made in this window by something else (split, +) is pushed as a step; one from outside (`external()`, `applyDisk`, both bump `outsideEdits`) clears the history.
  - **A keystroke costs one layout.** `paint()` builds each line's `[class, html, indent]` and `patchMirror()` rewrites only the lines that changed (lines added or removed: only the middle between the unchanged lines above and below), then puts the selection back if a line it touched was rewritten. `layoutAnswers` reads every position first, then writes the answer column, bands and gutter (each only when its HTML changed). The caret is drawn on the next animation frame. `parseLines` and `rollup` are memoised. Measured on a generated 340-line, four-level page: Chromium ~7ms script per keystroke (project) / ~6ms (plan), the same as the textarea build it replaced (8 / 6); WebKit, keydown to handlers done, 17ms / 11ms (was 18 / 15).
  - The editor shows a **view**, not the page: `projectView(doc)` returns the zoomed branch (dedented to the left edge) with folded subtrees hidden; `view.vis[k]` is the page line on view line k. `mapEdit(view, lines)` diffs the view and rebuilds the page so hidden lines stay attached to the line above them. While focused the editor keeps its own view (so a just-typed blank line doesn't vanish); it re-projects on blur, on fold/zoom (`viewChanged`) and when the page changed elsewhere (`ed.lastFull`).
  - **Indentation is padding.** In the view a line's leading whitespace is one `\t` per page column (`toView`/`fromView`, `toViewCol`/`toPageCol`). The DOM line doesn't hold those characters: its `--n` (the count) becomes `padding-left: n × 0.8em`, so a level is the same width in every font and a wrapped line hangs under its own text. The caret can't sit inside indentation (`clampLead`). Copy/cut put the page's spaces on the clipboard; pasted indentation becomes tabs.
  - **Keys** (keydown): Tab/⇧Tab/⌥Tab, Enter, ⌥⇧↑↓, ⌘⇧↵, ⌘./⌘⇧./⌘[ as before (`indentOp`/`moveOp`/`checkOp`, `tabKey`, `enterKey`); Backspace at a line's text start (`backspaceKey`: empty line goes, indented line outdents, else joins); Delete at the end (`deleteKey`); ⌘←/Home and ⌘→/End (`lineBoundary`: to the words, after `✓ `, then before it; on later rows of a wrapped line, `Selection.modify('lineboundary')`); ↑ on the first row of a zoomed page goes into the heading.
  - **Links show as their label.** `decorate()` wraps a link's markup (`[[`, `]]`, a web link's `[`, `](address)`) in `.hl-mk`, hidden by CSS. `reveal()` adds `.open` to the link the caret is in (a class change only, so text nodes and the caret stay), which shows the markup. A plain mousedown on a closed link opens it (`tokenAt` at the pointer); ⌘-click opens anything; the chip under the caret works as before. The file still stores `[[…]]`.
  - **Everything is measured from the page:** `charBox(lineEl, offset, origin)` uses a Range on the line's text (offsets count the line's own text; hidden markup is skipped to the next visible character). Bullets and guides need no measuring: a line's text starts at its padding. Kerning and ligatures are off so a line's width doesn't jump as its colours change.
  - **The caret is drawn** (`.lg-caret`, `drawCaret()`): `caret-color: transparent` on the page; it's placed from `charBox` in the style `settings.caret` picks (`CARETS`: block (default; shows the character under it in `--bg`), hollow, underline, or a bar 84% of the glyph box tall), snapped to device pixels, redrawn on selectionchange/paint/resize, solid for 550ms after any key then blinking. Hidden when there's a selection or the window isn't focused; the native caret is used while composing.
  - `.lg-gut` holds bullets (nested lines and parents; top-level leaves and top-level `?` lines stay bare; `.outlined` on the host makes room), fold chevrons (`.lg-fold`, parents, shown on hover via `hoverLine`) and indent guides, all at the x where the line's text starts. Clicking a bullet calls `openLine()` (zoom); the chevron or ⌥-click folds. Answer-column buttons `preventDefault` on mousedown while the page has focus (a blur re-rendered the column and swallowed the click). `.lg-zoom` (inserted before the host) holds breadcrumbs, a back button and the zoomed line as a `contenteditable` heading (`.zc-title`): typing rewrites that page line (and keeps `doc.zoom` on it); Enter/↓/Esc go to the page. `setZoom()` plays `.z-in`/`.z-out` on each editor of the page. Used in `#ledger` (main), `#drawerEditor` (timer drawer), `#popEditor` (menu bar). `ed.ta` is the editable element (kept under that name for the callers outside); `ed.model()` / `ed.select()` are for `tests/editor.html`.
- **Dock** (`dockHTML(doc, withChip)`): run chip + summary + primary action. Reused under the drawer and in the popover.
- **Focus view**: `renderFocus()`, `focusTick()`; `renderNotes()` shows the running task's notes; `renderPeek()` shows a 3-line excerpt of the page (last done, now, next); `readyHTML()` / `renderDone()` for between-blocks screens.
- **Popover**: `renderPop()` + `popNowHTML()`; a ResizeObserver reports height to native (`size`).
- Clicks go through one delegated handler (`ACTS` map keyed by `data-act`). Two-step confirm for destructive actions: `arm(btn, label, fn)`.

Clicking `split` (`splitTask`) inserts an indented line under a big step and puts the caret there; a parent's `N spare` (`data-end`) inserts one at the end of its branch, indented like its children. `hlLine(raw, kind, estimate)` draws a parent's own number as an estimate (`.hl-est`, `.over`). The timer view shows the step's path in `#fPath`; the popover in `.pn-path`.

## Type & zoom (`// Type & zoom`)
`settings.font` (`mono`/`allo`/`system`), `edWeight`, `alloRound`, `edSpacing` (`compact`/`regular`/`airy`), `edTrack` (hundredths of an em), `theme` (`system`/`light`/`dark`), `zoom` (defaults in `DEFAULT_SETTINGS`, so no migration). `applyTheme()` resolves the theme (system via `prefers-color-scheme`, re-run on change) into `<html data-theme="light|dark">` and posts `theme` to native, which sets `NSApp.appearance` (nil for system), the popover's, and a dynamic window background. Light tokens live in `:root[data-theme="light"]` in `styles.css`. `applyType()` (called from `renderAll`/`setSetting`) sets `--ed-font`, `--ed-wght`, `--ed-rond`, `--ed-lhk` (line height factor; every ledger's `--lh` is `calc(Npx * var(--ed-lhk))`) and `--ed-track` on `:root` and re-lays out every editor; it also re-runs when fonts finish loading. Fonts are `@font-face`s in `styles.css` over `web/fonts/` (JetBrains Mono latin + latin-ext, Allo variable). `pageZoom(step)` (main window only) steps through `ZOOMS`, saves, shows a small % pill and sends `zoom` to native, which sets `WKWebView.pageZoom` (forced to 1 while the mini timer is on). The page handles ⌘= / ⌘- / ⌘0 itself in the app; View menu items send `zoomIn`/`zoomOut`/`zoomReset`.

## Launch
The main window is put on screen at alpha 0 (WebKit doesn't render into a hidden window) and faded in when the page posts `ready`: after boot's first render, once `document.fonts.ready` and a frame have passed. So it never shows an empty frame; a slow load still shows it after 1.5s. The menu bar panel's web view loads only after that, so it doesn't compete with the main window. Measured on an M-series Mac with real data: visible with content at ~0.6s warm (before: an empty window at 0.3s, content at ~0.75s).

## Native bridge messages (web → Swift, `webkit.messageHandlers.tempo`)
`save` (state, plus `pages`/`removed` when pages changed), `migrate`, `ready`, `zoom`, `import`, `export`, `exportAll`, `reveal`, `chooseFolder`, `theme`, `state`, `cue`, `preview`, `previewAmb`, `pip`, `openApp`, `openSettings`, `closePop`, `size`, `openURL`, `quit`, `update` (`action: 'check' | 'install'`).
`state` carries a `timeline` of upcoming segment ends (with notification text and which cue to play) so Swift can fire sounds, banners and the menu bar countdown exactly, even with the window hidden. When the native tick sees a segment end it plays the cue and calls `Tempo.command('tick')`.
Swift → web: `Tempo.command(...)` (`toggle`, `skip`, `show`, `tick`, `settings`, `newPlan`, `newProject`, `popShown`, `exportPage`, `exportAll`, `reveal`, `zoomIn`, `zoomOut`, `zoomReset`), `Tempo.external(state)`, `Tempo.pip(bool)`, `Tempo.flush()` (on quit; returns the unsent save message as JSON, or null), `Tempo.disk({...})` (write results, folder status, outside edits), `Tempo.importFiles([{ name, text }])`. `Tempo.update({ status, current, latest, error, page })` (after every page load and whenever the update status changes).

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
`tests/editor.html` does the same for the editor: it writes a page with `|` for the caret, sends keys through the editor's own handlers (keydown, then `beforeinput` as the browser would) and compares the page text and caret. Visual-row movement (↑/↓, ⌘← on a wrapped row) is the browser's and was checked with real key presses in Playwright WebKit and Chromium (see `docs/handoff/08-editor.REPORT.md`).

## Launch page (`site/`)
Static and dependency-free: `index.html`, `site.css` (tokens copied from `web/styles.css`), `demo.js`, `icon.png`/`favicon.png` (resized from `.build/icon-1024.png`) and `sounds/` (copies of the `*-focus` and `*-break` cues). `demo.js` reimplements a subset of the app on purpose, so the page never depends on app internals: the parser regexes, `hlLine`-style colouring (estimates included), plan schedule and questions, project dots and questions, the branch roll-up (`rollup()` and `planSteps()`, the same `max(own, children)` rule with spare blocks), and Tab/Enter/⌘⇧↵/⌘↵. It doesn't fold, zoom or persist anything. If the syntax rules change in `web/app.js`, update `site/demo.js` to match.
