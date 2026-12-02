# Session 7: the DHH review

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/OUTLINE.md` and the `docs/handoff/0[4-6]-*.REPORT.md` reports first.

You work **directly on `main`** in this checkout; nobody else is editing. Commit as you go (small commits, the attribution trailer from your system reminder). Don't push. **Don't run `./build.sh --install`** (the lead installs after you). `./build.sh` is fine. Never touch `~/Library/Application Support/Tempo/state.json` or `~/Documents/Tempo/`; for native tests use a scratch `CFFIXED_USER_HOME` (ARCHITECTURE, "Updates → Testing") and quit that copy.

## The owner's request
"Do one final review with the goal of running it like DHH would review it, and keep iterating until DHH would be happy with the final code. Stuff like start time should be super quick."

## What to review
Everything sessions 04–06 and the lead added overnight: `git diff cda06d4..HEAD -- web mac site tests` (about 1,400 lines in `web/app.js` and `mac/main.swift`; the biggest piece is the Markdown sync, `// Markdown` and `// Pages on disk` in app.js, `// MARK: - Pages on disk` in main.swift). Read the code before the summaries.

Review it as DHH would. In practice:
- **Conceptual compression and less code.** Is each mechanism earning its weight? Look hard at the Markdown sync (signatures, `unsynced`, `primeSent`, the `+ ` escape, foreign-file conversion, the `originals/` copy, the "(edited elsewhere)" fork, the hand-written zip writer for the browser), the plan "unplanned" rest blocks, the settings surface (fonts, size, weight, roundness, zoom). Delete what a person using Tempo would never miss; simplify what stays. Push back on the earlier sessions where they over-built, but don't remove a behaviour the owner asked for (Markdown files as the source of truth, import/export, live outside edits, fonts incl. Allo, ⌘+/−, click-to-focus, the roll-up model) and never weaken a data-safety guarantee (no page or logged pomodoro is ever silently lost).
- **Clarity.** Names that say what they mean (`p2v`, `yq`, `sigOf`…), functions short enough to read, comments that explain why, no dead code, no duplicate paths doing the same thing, consistent with the file's existing style (one IIFE, banner sections, dense but readable).
- **Speed.** Launch and typing must feel instant. Launch was just fixed (ARCHITECTURE, "Launch": ~0.6s warm to a painted window); keep it there or better. Profile typing on a long page (300+ lines, nested) and the per-keystroke cost of `parseLines`/`rollup`/`ledgerRows`/mirror/caret/measurement and the Markdown write path. Fix what's slow.
- **Correctness you trip over on the way.** Fix it, add a check.

## How
1. Write the review first, as DHH would: `docs/handoff/07-dhh-review.NOTES.md`, a short, blunt, prioritised list (what to delete, what to simplify, what to rename, what's slow), each with the file/function.
2. Fix them, one commit per theme.
3. Then **review again from scratch** (re-read the diff, not your notes) and add a round 2 to the NOTES. Repeat until a round finds nothing worth changing. Say how many rounds it took.
4. Keep everything working. After every round: `node --check web/app.js site/demo.js`, `node tests/markdown.test.mjs` (all pass), `tests/outline.html` in a browser (`python3 -m http.server 4307 -d .`, all pass), `./build.sh` compiles, and a browser smoke test of the owner's page (`/web/` at 1240px and `/web/?view=pop` at 360px: typing, Tab, click a bullet to focus, a project pomodoro, a plan run). If you change the sync, re-run a native scratch-home test of migration + an outside edit. If the parser or roll-up changes, keep `site/demo.js` in step.
5. Update docs where the code changed (ARCHITECTURE, PRODUCT decisions if a behaviour was cut, README).

## When done
Write `docs/handoff/07-dhh-review.REPORT.md`: rounds, what you deleted/simplified/renamed (with line counts before → after for `web/app.js` and `mac/main.swift`), speed numbers before → after, what you tested, anything you wanted to cut but kept (and why), open questions for the owner. Commit it. Writing it is the signal you're finished, so write it last.
