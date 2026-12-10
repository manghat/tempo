# Session 13 report: one language for plans and projects (step 1 of docs/MODES.md)

Branch `ux/units` (worktree `../timer-ux/units`), based on `main` at `3f8edbe`. Not pushed or merged, and not installed (`./build.sh` builds cleanly).

## What I built
1. **Units are per line.** `m`, `h` and `p` mean the same on every page. A bare number takes the page's default (plan: minutes, project: pomodoros), so no existing line changes what it says. The one intended change: in a plan, `p` now means real pomodoros (below).
2. **`p` in a plan runs real pomodoros.** `Proposal - 2p` is one block of focus, short break, focus (55 min on the schedule). Long breaks come every `longEvery` pomodoros, counted across the plan's run (`A - 3p`, `B - 2p`: the break inside B is long). The line shows dots for this run (filled as it goes, not saved). The break inside is part of the line: a break band and break colours on the line, "Short break · 1 of 2 done" in the dock, and a notification at each part. At the end it asks "done?" as any plan block does. Start times after it include its break. `? focus` counts only its focus, and `? breaks` includes its inner break.
3. **A minute line in a project** (`Reply to Sam - 15m`) runs as one 15 min block: not rounded up to a pomodoro, no break after, no pomodoro counted. Then it asks "done?" on its line ("time's up": ✓ done / +10 min / later). "+10 min" raises the number in the text (`15m` → `25m`), leaving ten minutes to run. Finished early, it just ends (no won time). It has no dots: a play button and its minutes (`15m`, or `15m/25m` once it has run some).
4. **Faint unit.** After a bare number, every editor (main window, menu bar panel, `?` guide rows, the site demo) shows `min` (plan) or `pomo` (project) in faint text. CSS draws it from an empty `<span class="hl-u" data-u>`, so it isn't in the text: offsets, the caret, copying and line widths while typing are unaffected (checked: the caret sits right after the digit, and typing `p` removes the ghost). The "numbers are minutes / pomodoros" label is gone (the kind word stays: "Day plan" / "Project"). The `?` guide and the empty-page placeholders now teach the units (`Standup - 15m`, `Write proposal - 2p`, `Reply to Sam - 15m`).
5. **Lines keep their meaning when they move.** Copy or cut records which kind of page the text came from (a private clipboard type, plus this window's memory of it). Pasting into a page with a different default writes the unit into bare task numbers (`- 2` → `- 2p`, `- 20` → `- 20m`). Notes, questions, comments and numbers that already have a unit are left alone. It's one undo step.
6. **Say when time includes breaks.** Project `? left` → `6 pomodoros · 3h 25m with breaks`, `? finish` → `6:40 pm, with breaks, if nonstop`, `? total` → `… of focus` (was "focus"), and `? focus` already said "of focus". The full sentence is in the hover title of `? left`, `? finish`, `? total`, `? focus` and a plan's `? breaks` (`qRow` now passes `title` through). The project guide says it too.
7. **`site/demo.js`** follows the parser: units per line, the faint unit, minute lines in a project as plain timed lines, and the breaks wording. Simplification: the demo runs a plan's `2p` as one 55 min stretch without showing the inner break (the app runs the parts).

## The internal shape
Every task has `mins` (how long it takes on the clock, breaks inside it included), `focus` (minutes of focus) and `unit`. **A line in pomodoros also has `count`; `count != null` is the one test for "pomodoros"**, on either kind of page. I chose this over "pomodoro lines carry count, minute lines carry mins" because every plan-side reader (schedule, rows, roll-up, log) already uses `mins` as the block's length, so a `2p` line works there unchanged with `mins = 55`. Only the readers that mean focus needed `focus`.
- Plan roll-up stays in minutes. `planSnapshot` adds `segs` (the parts) via `planPomos`, with long breaks counted across the run. So in the schedule a pomodoro line can be 10 min longer than its own `mins` when a long break lands inside it. The column shows the schedule's figure; a parent's spare/over uses the line's own (a 10 min disagreement only in that case).
- Project roll-up keeps **two ledgers**. Pomodoros are the existing fields, unchanged. Minute lines count on `msize` / `mcounted` / `mgaps`, with `mins` = minutes still to run. A parent written in minutes (`Admin - 1h`) is compared with the minutes under it; one in pomodoros only with the pomodoros under it. A minute line's `doc.progress` value is minutes run. No state shape change and no migration: progress is still `key → number`.

Details are in `docs/ARCHITECTURE.md` (Parser → Units; Timer engine → Pomodoros inside a plan block, Minute blocks in a project).

## How minute lines count in project totals
Minutes stay minutes, next to the pomodoros, never converted: `6 pomodoros + 1h 45m`. Where they show up:
- Dock: `1 / 7` / `pomodoros + 1h 45m · 4h 15m of focus left`.
- Sidebar: `1 of 7 pomodoros + 1h 45m`.
- `? left`: `6 pomodoros + 1h 45m (2 + 25m spare) · 4h 50m with breaks`. Breaks come only between pomodoros; minute blocks add their minutes.
- `? done`: `1 of 7 · 15m of 1h 45m`.
- A branch row: `0/4 +30m`. A branch with only minutes reads in minutes: `0m/1h`, `25m spare`.

A branch like `Launch - 4` with `copy - 2` and `email - 30m` counts 4 pomodoros (2 spare) plus 30m: the 30m doesn't use up the pomodoro estimate. That keeps the two units honest but may read oddly; see the questions below.

## Existing functions changed (for the merge)
`parseLines` (the unit lines now call `measure`; groups get `bmins`; memo key includes the break settings), `rollup` and `blankNode` (minute ledger fields; two branches call new helpers), `isOpen`, `bumpEstimate`, `projectStats` (new fields only, old ones unchanged), `carryKeys` (one line: `subKey`), `planSnapshot` (passes `count`/`focus`, calls `planPomos`), `segMins`, `segInfo`, `startPomodoro` (one field), `advance` (one early branch for parts, one for minute blocks, log gets `breaks`), `projectEarly` (one early return), `startBreakNow` (one field), `syncRunFromDoc` (spent/left include the other parts), `moreTime` (one field), `timeline` (parts loop for plans, a minute-block branch for projects), `planSchedule`, `stepEnd`, `answerQ` (plan focus/breaks; project answers rewritten), `winsAnswer`, `projDoneTail`, `askPill`, `notesHTML`, `betweenInfo`, `ledgerRows` (qRow title; plan dots; project group xm; minute rows), `zoomSummary`, `sizeNote`, `focusMins`, `runEyebrow`, `popNowHTML` (eyebrow, next line), `dockHTML`, `renderSide`, `hlLine` (return line only; `decorate` untouched), `guideHTML`, `renderHome` (the kind label), `makeLedger` (the copy/cut/paste listeners call `clipFrom` / `clipInto`), `COPY` placeholders, and the `TempoTest` export list.
New helpers: `defaultUnit`, `unitOf`, `pomoSegs`, `measure`, `pomoMins`, `rollMinutes`, `rollMinuteBudget`, `planPomos`, `writeUnits`, `clipFrom`, `clipInto`, `GHOST`, `numHTML`, `stepLeft`, `subOf`, `subSpent`, `planSeg`, `segTail`, `nextSub`, `choreMins`, `endChore`, `choreReady`, `planDots`, `g0`, `minuteGroupRow`, `choreRow`, `leftSentence`, `projectSum`.
CSS: one new block appended at the end of `web/styles.css` (`.hl-u`, `.dot.pl`, `.a-xm`); `site/site.css` gets the `.hl-u` rule.

## What I tested
- `tests/outline.html`: **54 of 54** (42 before, plus 12 new). The new cases: a plan mixing `15m` / `2p` / `lunch - 45` / bare numbers (totals, focus, breaks, the start time after `2p`); long breaks counted across the run; dots on a plan `2p` line; a project mixing bare / `15m` / `1h` (sizes and every answer's wording, hover title); a minute line open until run, then asking with "+10 min"; nested project branches with mixed units; a project parent in minutes; a plan branch with mixed units and spare; `writeUnits` both ways; the faint unit adds no text; a `2p` plan line driven through focus → inner break → focus → next block, with the ask and the log (55m, 5m of it break); a project minute block ending with no break, minutes logged, asking.
- `tests/editor.html`: 38 of 39. The failure ("Enter mid-line splits and keeps the depth") **also fails on `main` at `3f8edbe`** in the same headless Chromium. I checked that in a temporary worktree, so it isn't from this branch.
- `node tests/markdown.test.mjs`: all 525 pass. `node --check` on `web/app.js` and `site/demo.js`.
- In the browser (Chromium via Playwright), main window at 1240px and the panel at 360px:
  - Mixed plan and project pages.
  - A `2p` line running through its inner break (dock, band, dots, start times, native timeline entries).
  - A project minute block running and then asking.
  - "+10 min" rewriting `15m` → `25m`.
  - Copy from a project, paste into a plan → `- 3p`, then one ⌘Z removes it.
  - Typing `Call Sam - 3`: the text is exactly that, the caret sits right after the 3, and typing `p` removes the ghost.
  - The `?` guide for both kinds.
  - The site demo (no errors, units showing).
- **The owner's pages**, loaded from a copy of `state.json` (read only, into the test browser, cleared afterwards). Every project line is a bare number, so the projects read exactly as before (Tempo Timer 8 of 17, P0 1 of 2, …). The plan "Today" uses `p`: its `2p` lines now take 55 min each with a break inside (3h 35m in all, was 3h 20m). That is the intended change from the owner's decision 1.
- Screenshots in `docs/handoff/13-units/`:
  - `plan-1240.png`, `project-1240.png`: faint units and the new answers.
  - `plan-pop-360.png`, `project-pop-360.png`: the same pages in the panel.
  - `plan-2p-inner-break-1240.png`: a `2p` line on its inner break.
  - `project-minute-block-running-1240.png`, `project-minute-block-done-1240.png`: a project minute block running, then asking.
  - `typing-ghost-1240.png`: the faint unit while typing.
  - `guide-plan-1240.png`: the `?` guide.

## Not tested
- The native app (WKWebView, notifications at each inner part, the menu bar countdown through an inner break). I didn't install, per the brief.
- Real waiting through a live `2p` run in real time; I drove it by moving `segStart`.
- Pasting between the main window and the menu bar panel. They are separate web views; the private clipboard type should carry the kind across, but `lastClip` won't.
- WebKit rendering of `::after` with `attr()`. It's standard CSS and the native shell is WebKit, but I only looked in Chromium.

## Known gaps and choices to check
- **⌥⇧↑/↓ never leaves a page**, so it can't move a line into a page with another default. Only paste writes units in. Dropping text and linking don't either. When the bridge (step 3) moves lines between pages, it should call `writeUnits`.
- **Project lines in `h`/`m` change meaning**, as the brief asks: `Outline - 90m` in a project used to be rounded to 4 pomodoros and is now a 90 min block. None of the owner's projects use that.
- **Break words in a project** (`coffee - 10`) are still 10 pomodoros. MODES.md says break words should mean a rest block on any page, but that wasn't in this brief's list, so I left it.
- `0.5p` rounds to 1 pomodoro in a plan (it was 12.5 min). Pomodoros are whole now.
- In the 360px panel, a plan parent with spare time can clip its total (`1h 35m spare 1h 2…`). That was already tight; the long project answers ellipsize there, with their hover titles carrying the full sentence.
- If you change a project minute line to a bare number after running it (`Reply - 15m` with 15 minutes run, then `Reply - 1`), its 15 reads as 15 pomodoros logged. That's rare, but worth knowing.

## Questions for the owner
1. **Minutes inside a pomodoro estimate.** `Launch - 4` with `copy - 2` and `email - 30m` shows `2 spare` and `+30m`: the 30 min doesn't use up any of the 4. Is that right? The alternative is counting minutes toward a pomodoro parent's estimate (30m ≈ 1.2 pomodoros), which mixes the units back together.
2. **Faint words.** `min` and `pomo`: short enough? `p`/`m` would match what you'd type, but read less clearly.
3. **Break between pomodoro lines in a plan.** `A - 1p` then `B - 1p` run back to back with no break between them: a break only comes inside a line. Should a plan add a short break between two pomodoro lines that are next to each other?
4. **After a minute block in a project**, Tempo goes straight to "Up next" with no break. OK, or should a block over ~20 min earn a short break?
