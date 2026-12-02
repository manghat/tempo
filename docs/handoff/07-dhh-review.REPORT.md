# Session 7: DHH-style review (report)

The review took **four rounds**. Rounds 1–3 each found things to fix. Round 4, another fresh read of everything, found nothing. The round-by-round reasoning is in `07-dhh-review.NOTES.md`.

Commits (on `main`, not pushed):

| Commit | What |
|---|---|
| 9426afd | Typing stays under a frame on long pages (plus Settings → Size removed) |
| a4e9aed | Pages on disk: one name for what's on disk, less code around it |
| c4393e0 | Native: the menu bar panel starts from current state; launch reads pages once |
| 0e80394 | Docs for round 1 |
| 80abcaf | Round 2: smaller and truer |
| 7eb486a | Round 3: dead CSS and an unstyled class |
| ec9e05b | Round 4: nothing left to change |

## Line counts

| File | Before (5ed12d6) | After |
|---|---|---|
| `web/app.js` | 2821 | 2822 |
| `mac/main.swift` | 1205 | 1207 |
| `web/styles.css` | 884 | 882 |

Across `web` and `mac`, 171 lines were added and 171 removed. The totals barely moved because the deletions (ZIP writer, FNV ids, text size, unused stats, YAML flow lists, dead guards and CSS) were mostly spent on making typing fast:
- line-level mirror patching;
- the roll-up memo;
- bullets measured once per indent depth;
- building the panel's state from `known`.

The code is now the same size and does less work per keystroke.

## Bugs fixed

- **The menu bar panel booted with launch-time state.** `injectState` ran when its web view was created, not when it loaded (~0.6s later). On migration day the panel could start with `onDisk: false`, and its first edit would push that back to the main window. The main window would then stop writing files and re-migrate on the next launch. State is now injected at load time.
- **The `onDocText` comment described behaviour from before session 06** ("waits until you pause"). It now says what the code does: it forks into "(edited elsewhere)".

## Deleted

- **Settings → Type → Size:** `textSize`, `TEXT_SIZES`, `--ts`, `#setSize` and the `.seg` CSS. It was a second knob for ⌘+/−. Font, weight and Allo's roundness stay.
- **`zipFiles()`:** a hand-written ZIP and CRC32 for "Export all" in a plain browser. The browser now downloads each file, 250ms apart. The Mac app still writes a folder, unchanged.
- **`fileId()`:** an FNV hash used as the id for files that had none. Such files are matched by file name and get a `uid()` on first save.
- **`projectStats().tasks` and `.overTasks`:** computed, never read.
- **`readFront`'s YAML flow-list parsing for `folded:`:** Tempo never writes one, and folds are view state.
- **Leftovers:**
  - null checks in `renderPages` for elements that are always present;
  - `patchMirror`'s guards against outside writers (there are none);
  - the unstyled `ln-glow` class;
  - the `#popEditor` max-height rule;
  - the textarea `height: auto` / `scrollHeight` dance;
  - the `lastAns = innerHTML` / `lastGut = innerHTML` read-backs.

## Simplified

- **Ledger:**
  - The mirror sits in the normal layout flow, and the textarea is laid over it with `inset: 0`, so CSS sizes it.
  - `paint()` reads everything, then writes once.
  - The caret is drawn on the next animation frame.
  - `patchMirror` rewrites only the lines that changed.
- **Roll-up and schedule:**
  - `rollup` is memoised on the parsed lines plus progress.
  - A plan's schedule is computed once per paint and passed to each `?` line.
  - One `blankNode()`.
- **Helpers:**
  - One `Intl.DateTimeFormat`, with `timeParts` cached per minute.
  - `setHTML` remembers what it wrote.
  - `renderSide` and `renderTitle` only write when something changed.
- **Menu bar panel:**
  - It renders only its own picker rows.
  - The Settings pickers render when Settings opens.
- **Sync:**
  - `sent`, `sigOf`, `primeSent` and `primeOne` became `written` and `markWritten`.
  - `tidyKeys` runs at boot only, not on every outside edit.
  - `applyDisk` has one `Object.assign` with an optional overlay for the carried keys.
- **Native:**
  - `__TEMPO_DISK__` is built from `known` plus `pendingFiles`, so launch lists and reads the folder once instead of three times.
  - `didFinish` is back on one line.

## Renamed

| Before | After |
|---|---|
| `sent` | `written` |
| `eqFile` | `sameFile` |
| `yq` | `yamlStr` |
| `p2v` / `v2p` | `toViewCol` / `toPageCol` |
| `hov` | `hoverLine` |
| `bud` (in `hlLine`) | `estimate` |

## Speed

**Typing.** Measured in headless Chromium on the owner-shaped long page: 339 lines, four levels, 14 `?` lines, plus 12 small pages.

| | Before | After |
|---|---|---|
| Script per keystroke, project | ~14ms | ~5ms |
| Script per keystroke, plan | ~21ms | ~5.6ms |
| Script per keystroke, menu bar panel | — | ~6.7ms |
| Forced layouts per keystroke | 3 | 1 |
| Keydown to next frame | ~27ms, peaks ~50ms | ~15–20ms (one vsync frame) |

**Launch, browser.** JS boot ~5ms. First frame after fonts ~92ms on the sample pages and ~133ms on the long page.

**Launch, native.** Measured from process start until the main window is fully visible (it fades in when the page says `ready`). The test used a scratch home with three pages and a release build of each version, one warm-up launch, then 6 timed runs each:

| | Runs (ms) | Median |
|---|---|---|
| Before (5ed12d6) | 793 (outlier), 297, 281, 266, 295, 273 | ~280ms |
| After | 291, 282, 265, 265, 303, 252 | ~273ms |

With three pages the difference is within noise. The change removes two extra reads of the whole folder, which matters with many pages, not a few.

**Markdown save path.** 0.47ms per save across 14 pages. Left alone.

## What was tested (on the final HEAD)

- `node --check web/app.js site/demo.js`: OK.
- `node tests/markdown.test.mjs`: all 517 checks pass.
- `tests/outline.html`: 34/34.
- `./build.sh`: builds.
- **Browser smoke test, `/web/` at 1240px and `/web/?view=pop` at 360px:**
  - typing a new line;
  - Tab inserting ` - `;
  - Tab and ⇧Tab indenting and outdenting;
  - clicking a bullet zooms in;
  - a project pomodoro starts on the right task;
  - a plan run (⌘↩) gives the right blocks;
  - the mirror and textarea line up exactly (dTop 0, line counts equal);
  - the caret is drawn;
  - no console errors.
- **Bullet alignment** in mono, Allo and the system font: every bullet is within 0.41px of its line's text.
- **Sync, against an in-memory stand-in for the Swift side:**
  - v3 → v4 migration writes one file per page with `unsynced: []`;
  - typing writes only that page;
  - an outside edit to another page is applied and not written back;
  - an outside edit to the page being typed in forks into "(edited elsewhere)";
  - a foreign file gets front matter and an id;
  - a file removed outside removes its page;
  - `flush` returns the pending save once;
  - a rename moves the file;
  - a delete sends the file to the trash list;
  - renaming a line outside carries its logged pomodoro to the new key.
- **Native, in a scratch `CFFIXED_USER_HOME`, on a copy of a pre-Markdown backup:**
  - the migration wrote 3 files and the backup stayed byte-identical (`v:4 onDisk:true unsynced:[]`);
  - an outside edit to `Today.md` was picked up within 2.5s and not rewritten (mtime unchanged);
  - the scratch copies were quit.

The owner's real `state.json` and `~/Documents/Tempo/` were never touched. I did not run `./build.sh --install`.

## Not tested

- **Typing speed in WebKit.** The numbers above are from Chromium. The Playwright WebKit build didn't match and hung. The work removed is engine-independent (layouts, DOM writes, formatter construction), so WebKit should improve by a similar factor, but I haven't measured it.
- **Native launch with a large folder.** I only timed the three-page scratch home.

## Wanted to cut, kept

- **The `+ ` escape in Markdown:** one line that makes the round trip exact by construction.
- **`unsynced`:** the only thing between a failed write and a lost page on the next launch.
- **The "(edited elsewhere)" fork:** five lines that keep "nothing is overwritten" true.
- **`originals/`:** converting someone's own Markdown without keeping a copy would be the unforgivable bug.
- **`diskNames`:** tells a Finder rename from a Finder copy, in two lines.
- **The plan's unplanned rest blocks:** an owner decision (PRODUCT, Roll-up).
- **`guessKind`:** it decides whether a foreign file is a plan or a project. Without it, every imported plan opens as a project.
- **Font weight and Allo's roundness sliders:** the owner asked for them.
- **`rawLine` re-splitting the page, `writePages` reading a file twice before overwriting, and the O(branches × blocks) loops in `ledgerRows`:** all measured as cheap (≤0.1ms), and the double read is a safety check.

## Open questions for the owner

1. **Is it OK that Settings → Size is gone?** Your settings had it at 100%, so nothing changes visually. ⌘+/− (and View → Zoom) do the same job.
2. **"Export all" in a plain browser now downloads one `.md` per page** instead of a `.zip`. The Mac app is unchanged: it writes a folder. Fine for a test harness?
3. **Outside edit while typing:** the page still forks into "(edited elsewhere)" rather than merging. Merging line by line would be nicer but riskier. I kept the fork.
4. **WebKit typing numbers:** worth a quick feel-check on the installed app with your long page after the lead installs this build.
