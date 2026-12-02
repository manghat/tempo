# Session 7: review notes

Written as a blunt review of `git diff cda06d4..HEAD -- web mac site tests`, read code-first. Each round is a fresh read.

## Round 1

Measured first (headless Chromium, the owner-shaped long page: 339 lines, four levels, 14 `?` lines, plus 12 small pages):
- **Typing: 14ms of script per keystroke on a project and 21ms on a plan, 27ms from keydown to the next frame, peaks of ~50ms.** That's two to three dropped frames on every key, on a page that's only 339 lines.
- Launch: ~5ms of JS at boot. The JS isn't what makes launch slow. Native reads every page file three times during launch.
- Markdown write path: 0.5ms per save for all 14 pages. Fine. Leave it.

### Slow (fix first, it's what the owner feels)
1. **`timeParts` (Helpers) builds a new `Intl.DateTimeFormat` on every call.** `ledgerRows` calls it once per plan step, so it's 6ms of every keystroke on a plan. Make one formatter.
2. **`paint()` (Ledger) forces three full layouts per keystroke:**
   - it writes the mirror, sets the textarea to `height: auto` and reads `scrollHeight` (layout 1);
   - it writes the height and reads every line's `offsetTop` (layout 2);
   - then the input handler calls `drawCaret()` synchronously after `renderAll()` has dirtied the sidebar, title and dock (layout 3).

   Fix:
   - Let CSS size the textarea: the mirror goes in flow, the textarea is laid over it, and `min-height` moves to `.lg-text`.
   - Read everything, then write.
   - Draw the caret on the next animation frame, not synchronously.
3. **`paint()` rebuilds all 339 mirror lines on every key** (`mirror.innerHTML = html`). Patch only the lines that changed. With the same line count, that's usually one.
4. **The roll-up is recomputed 4–6 times per paint** (`lineMarks → doneBranches`, `budgetMarks`, `ledgerRows`, `projectStats`, `renderCrumbs`, the dock), and **every `?` line on a plan runs its own `planSchedule`** (`answerQ`). Memoise `rollup` on the parsed lines plus progress (as `parseLines` already is), and hand the schedule from `ledgerRows` to `answerQ`.
5. **`renderSide()` and `renderTitle()` rewrite the DOM on every keystroke** even when nothing changed. Compare before writing, as the dock already does.
6. **The menu bar panel runs `renderPickers()` on every render**, rebuilding Settings' font, sound and bar pickers inside a panel that never shows that dialog. It also pulls the 738 KB Allo font into the panel for a sample nobody sees. Render the Settings pickers when Settings opens. The panel renders only its own two rows.

### Delete
7. **`zipFiles()` (Import and export): 22 lines of hand-written ZIP and CRC32 for "Export all" in a plain browser.** The browser is the test harness; the Mac app writes a folder. In a browser, download each file instead.
8. **`fileId()` (Markdown), an FNV hash so a file without an id gets the same id in both views.** Files without an id are already matched by file name (`mergeDisk`, `applyDisk`), and the main window writes the id on its first save at boot. Use `uid()`.
9. **Settings → Type → Size (`textSize`, `TEXT_SIZES`, `#setSize`, `--ts`).** It's a second knob for what ⌘+ / ⌘− already does. Keep font, weight and Allo's roundness; the owner asked for those.
10. **`projectStats().tasks` and `.overTasks`** are computed and never read.

### Simplify and rename (Pages on disk)
11. **`sent` / `sigOf` / `primeSent(ids)` / `primeOne(d)` are one idea under four names:** "what's on disk for this page, as far as we know".
    - Rename to `written` (id → file + Markdown) and `markWritten(d)`.
    - `primeSent(ids)` becomes a loop over `markWritten`.
    - `primeOne` merges into `markWritten`: it already checks the planned file name.
12. **`eqFile` → `sameFile`, `yq` → `yamlStr`, `p2v`/`v2p` → `toViewCol`/`toPageCol`, `hov` → `hoverLine`, `bud` → `est`.** Names that say what they hold.

### Native (`main.swift`)
13. **Correctness: the menu bar panel gets the state captured when its web view was created at launch, not when it loads (~0.6s later).** `injectState` runs in `makeWeb`. On migration day the panel boots with the pre-migration state (`onDisk: false`). One edit there sends that back through `external()` to the main window, which stops writing files and re-runs the migration on the next launch. Inject when loading, not when creating.
14. **Launch reads every page file three times:**
    - `setupPages → rescanAll` reads them once;
    - `diskInfo(full: true)` reads them again for the main window's `__TEMPO_DISK__`;
    - and again for the panel's.

    `known` already holds the bytes. Build `__TEMPO_DISK__` from `known` and the pending list.

### Keep (looked hard, they earn their place)
- **The `+ ` escape**: one line that makes the round trip exact by construction.
- **`unsynced`**: the only thing standing between a failed write and a lost page on the next launch.
- **The "(edited elsewhere)" fork**: five lines that make "nothing is overwritten" true.
- **`originals/`**: eight lines of Swift. Converting someone's own Markdown without a copy would be the one unforgivable bug.
- **`diskNames`**: tells a Finder rename from a Finder copy. Two lines.
- **The plan's unplanned rest blocks**: the owner decided them (PRODUCT, Roll-up).

## Round 2 (a fresh read of `cda06d4..HEAD`, not of round 1's notes)

Round 1 landed: typing on the long page went from 14–21ms of script and three forced layouts to ~6ms and one; launch reads the folder once; the sync has one name per idea. What a fresh read still found:

1. **`onDocText`'s comment says an outside edit "waits until you pause".** It doesn't, and hasn't since session 06 changed its mind: it forks into "(edited elsewhere)". A comment that lies is worse than none. Fix it.
2. **`tidyKeys` is a one-off migration living in the hot path.** `settleDocs` runs it over every page on every outside edit, and boot runs it twice (via `mergeDisk`, then directly). Boot only.
3. **`patchMirror` guards against a mirror someone else wrote.** Nobody else writes it. Drop the guards.
4. **`applyDisk` has two `Object.assign`s for "keep the carried keys or not".** Make it one, with the carried fields as an optional overlay.
5. **The empty roll-up node is spelled out twice** (`rollup`'s `node()` and `nodeFor`'s fallback). One `blankNode()`.
6. **`readFront` parses a YAML flow list for `folded:`.** Tempo never writes one, and folds are view state, so a hand-written one being ignored costs nothing. Delete it.
7. **`renderPages` null-checks elements that are always in `index.html`.** Delete the checks.
8. **The zoom heading's total is compared by reading `innerHTML` back on every paint** (the one place round 1 missed). Remember what was written.
9. **Every bullet's x comes from its own Range measurement: ~320 per keystroke on the long page.** Lines indented the same start at the same x (leading tabs have a fixed width), so measure each depth once per paint. Checked in all three fonts: every bullet is within 0.41px (rounding) of its line's own measured text start.

Left alone on purpose:
- `rawLine` splitting the page per call (structural keys only, a few times per key press, not per keystroke);
- `writePages` reading a file twice (a safety check before overwriting, on files of a few hundred bytes);
- the O(branches × blocks) loops in `ledgerRows`/`lineMarks` (~0.1ms on the long page).

## Round 3 (fresh read of the CSS, the Swift side, and the ledger again)

1. **`.seg` in `styles.css`** only styled Settings → Size, which round 1 deleted. Dead. Delete it.
2. **`ln-glow` is added to mirror lines and styled nowhere.** The glow you see is `.band.glow` in the bands layer. Delete the class (and the variable that fed it).
3. **`webView(_:didFinish:)` was reformatted into three lines around one call.** Back to one.

Nothing else. The Swift additions (`Pages on disk`, View menu, launch fade) read straight, and each guard protects a real case: another page's file, a non-Tempo file, a translocated app.

## Round 4 (fresh read of everything again)

Nothing worth changing. Every function and constant is used, there are no debug leftovers, and no comment contradicts its code. The remaining long functions (`ledgerRows`, `paint`, `applyDisk`) are long because they do one real job, not because they're wrapped in extra machinery. The review stops here: four rounds.
