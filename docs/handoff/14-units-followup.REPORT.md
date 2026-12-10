# Session 14 report: units follow-up (MODES.md Decided 5–8, and break words)

Branch `ux/units2` (worktree `../timer-ux/units2`), based on `main` at `1ff165c`. Committed in small steps; not pushed, merged or installed. `./build.sh` builds cleanly.

## What I built
1. **Mixed units roll up in the parent's unit** (Decided 5). Every roll-up node now also carries its effort in minutes of focus (one pomodoro = `pomo` minutes; the breaks between pomodoros aren't effort) and the unit it reads in (its own number's, else the page default).
   - A pomodoro parent counts minute children toward its estimate: `Launch - 4` / `copy - 2` / `email - 30m` reads `20m spare`, `0/4`. Not whole pomodoros reads `1p 20m spare`, `15m/4p`. Over reads `20m over`.
   - A parent in `h`/`m` counts pomodoro children as focus minutes: `Admin - 2h` with `inbox - 20m` and `report - 2` reads `50m spare`, `0m/2h`. In a plan, `Deep - 3h` with `draft - 2p` and `review - 30m` is now `1h 40m spare` (draft is 50m of focus). It was `1h 35m`, which counted the break inside draft.
   - A parent with no number reads in the page default: `Ops` / `deploy - 2` / `notes - 10m` → `0/2p 10m`.
   - A branch of only pomodoros reads exactly as before (`2 spare`, `0/4`).
   - Progress is still logged per step in its own unit. The state shape doesn't change.
2. **The faint unit is `m` / `p` / `h`** in every editor, the `?` guide and `site/demo.js`. The space before it stays: without it, a ghost `3p` looks like a typed `3p` and the block caret sits on it (`14-units-followup/faint-project-mono-nospace-1240.png` vs `faint-project-mono-1240.png`). In Allo and System a space is narrow, so the caret at the end of a line covered the letter; the letter gets `.3em` more room in proportional fonts. This is CSS only (`body:not(.ed-mono) .hl-u::after`), so text offsets don't change.
3. **Back-to-back pomodoro lines in a plan get a break between them** (Decided 7). `A - 1p` then `B - 1p` run: A's focus, a short break, B's focus. Long breaks come every `longEvery` pomodoros, counted across the run.
   - **Where the break sits:** it's the first part of B's block. A ends, logs and asks "time's up" when its focus ends. The break runs on B's line (break band and colours). The dock reads "Short break · then B" and the notification "Short break · then B".
   - B's start time is when its focus starts. B's size shows its own `25m`, and its start-time hover says it comes after a 5 min break. Start times after include the break. `? breaks` counts it and `? focus` doesn't.
   - A checked or skipped line isn't in the run, so the lines either side of it are back to back and get a break. A minute block between them means no break.
   - Starting at B with ⌥⌘↵ skips the break before it.
4. **Breaks only between pomodoros, on any page** (Decided 8).
   - In a project, a break follows a pomodoro only when the step the run picks next is a pomodoro. Before a minute block, the run goes straight to "Pomodoro done · Up next is Reply to Sam" with no break. The pomodoro still counts, still asks "done?" at its estimate, and still counts toward the long break.
   - **If nothing is next** (the project or branch is finished, or only spare is left), the break comes as before.
   - The native timeline (no break entry; the notification says "No break: up next is a block in minutes") follows the same rule. So does the panel's "Then Reply to Sam, no break", and finishing early with under a minute left.
   - Minute blocks already had no break after them.
   - `? left`, `? finish` and `? focus`'s hover "with breaks" now walk the open steps in run order and count a break only between two pomodoros. Pure-pomodoro projects get the same figures as before. The spare part (not split into steps yet) is counted last.
5. **Break words are a rest block in minutes on any page.**
   - `coffee - 10` in a project is a 10 min rest, not 10 pomodoros. It runs when the run reaches it, in break colours ("Break · 10m"), and then "Break is over · Up next …". It never asks "done?" and isn't effort: it adds nothing to a parent or the page.
   - `walk - 1p` in a project is a 25 min rest.
   - The ghost after a break word is `m` on both kinds of page. Paste no longer writes a unit into a break line, since its number means minutes on both.
   - Nothing on the owner's pages uses a break word in a project.

## The owner's pages (a copy of `state.json`, read only, in a test browser)
Compared every answer-column row, base vs this branch:
- **Projects: no change.** Every row reads as before. They are all bare pomodoro numbers, with no break words and no mixed parents. The ghost is now `p`.
- **Plan "Today" changes, as Decided 7 intends.** Its pomodoro lines run back to back: `accenture - 1p`, `jobs skill - 1p`, `[[Tempo Timer]] - 2p`, then `Posting on X, linkedin - 2p`, `job search - 2p`. They now get breaks between them, one of them long (after the 4th pomodoro). `Jobs` goes from 50m to 55m, `Repeat` from 1h 50m to 1h 55m, and the page's `? left` from 3h 50m to 4h 20m planned.

## Testing
- `tests/outline.html`: **68 of 68** in WebKit and in Chromium (56 before; some session 13 cases were rewritten for the new meaning). New cases:
  - Mixed pomodoro parent: spare, spare that isn't whole pomodoros, over, no number, zoom heading, page totals and `? left`.
  - Mixed minute parent.
  - Plan parents in `h` and in `p` over pomodoros.
  - Ghost letters, including a break word in a project.
  - `writeUnits` with break words.
  - A project rest block: roll-up, then running and ending without asking.
  - Plan back-to-back lines: schedule, totals, `? breaks`/`? focus`, the start time on B, a checked line between, long breaks across lines.
  - A full run of `A - 1p` / `B - 1p`: A asks and logs 25m, the break is on B with its band, eyebrow and timeline, B logs 30m with 5m of break.
  - Starting at B skips its break.
  - Project pomodoro → minute block (no break, counted, asks); pomodoro → pomodoro (break); last pomodoro (break); the timeline before a minute block.
  - `? left` with breaks across mixed steps.
- `tests/editor.html`: 46 of 46 in Chromium. In WebKit, "typing inserts at the caret" fails intermittently. It fails the same way on the base commit (checked in a temporary worktree), so it's a headless WebKit timing flake and not from this branch.
- `node tests/markdown.test.mjs`: 553 pass. `node --check` on `web/app.js` and `site/demo.js`.
- Screenshots (WebKit, 2x) in `docs/handoff/14-units-followup/`:
  - `mixed-parents-1240.png`, `mixed-parents-pop-360.png`: pomodoro, minute and no-number parents with mixed children.
  - `faint-project-{mono,allo,system}-1240.png`, `faint-plan-mono-1240.png`, `faint-project-mono-nospace-1240.png`: the ghost letter, with and without the space.
  - `plan-break-between-1240.png`, `plan-break-between-pop-360.png`: `Write proposal - 1p` / `Review draft - 1p` on the break between them.
  - `project-pomodoro-running-pop-360.png` ("Then Reply to Sam, no break"), `project-pomodoro-then-minutes-1240.png` (after it: no break, straight to Up next).

**Not tested:** the native app (notifications at the new lead break, the menu bar countdown through it), per the brief (no install). I didn't run anything in real time; I drove runs by moving `segStart`. The site demo was only syntax-checked; I didn't look at it in a browser this time.

## Existing functions changed (for the merge)
`defaultUnit`, `unitOf`, `measure` (new `brk` argument), `parseLines` (`isBreak` on any page; a project rest block drops `count`), `rollup` (rewritten around the new `rollGroup`; `rollMinuteBudget` removed), `blankNode` (new fields; `mu` removed), `rollMinutes`, `planPomos`, `writeUnits`, `hlLine`, `GHOST`, `numHTML`, `startPomodoro` (one field, the cue), `segInfo`, `advance` (cues via `cueOf`; the project branch asks `breakFollows`), `endChore`, `choreReady`, `projectEarly` (the short-finish line), `syncRunFromDoc` (one cue), `wonPrimary` (one cue), `restartPlan`, `timeline`, `runMarks`, `isDue`, `answerQ` (plan `? next`; project with-breaks figure), `planDots`, `ledgerRows` (plan rows: start time, size, the branch start; the project group row now calls `projectGroupRow`), `choreRow`, `zoomSummary`, `sizeNote`, `runEyebrow`, `betweenInfo`, `popNowHTML`, `guideHTML`, the `TempoTest` export list. `remainingWithBreaks` is removed (replaced by `projectRunMins`); `g0` and `minuteGroupRow` are removed (replaced by `projectGroupRow`).
New helpers: `rollGroup`, `fmtP`, `fmtU`, `wholeP`, `fmtUWords`, `fracU`, `isDueStep`, `pomosBefore`, `cueOf`, `shownAt`, `upNextAfter`, `breakFollows`, `projectRunMins`, `projectGroupRow`.
CSS: one rule appended to `web/styles.css`. `.a-xm` (session 13's "+30m" beside a branch) is no longer used; I left the rule in place. `site/demo.js`: `measureUnit`, `parse`, `rollup` (one field), `hl`, `planSteps`.

## Choices to check
- **Plan time boxes and pomodoros.** A plan parent in minutes counts a pomodoro child as its focus, as the brief says. So `Deep - 3h` with `draft - 2p` shows `1h 40m spare` while its size on the clock is `1h 25m`. The two can look as if they don't add up (1h 25m + 1h 40m ≠ 3h).
- **The spare in `? left` with breaks** is counted at the end of the run, after every open step.
- **A pomodoro before a minute block still counts toward the long break.** The pomodoro streak isn't reset by a minute block.

## Questions for the owner
1. **Page totals vs the rows.** They don't contradict in amount, but they split differently. The rows above read `4` + `2h` + `1p 10m`; the page reads `5 pomodoros + 2h 10m` (dock, sidebar). Both are 4h 15m of focus. The page keeps two numbers by how steps run (pomodoros you'll run, minutes you'll run), so a pomodoro parent's minute spare lands in the minutes. **Proposal:** read the page the way a parent with no number reads, in the page's default unit (a project: `10p 5m`), and keep the split only in `? left`'s hover. That makes the page total exactly "the rows added up in one unit". I haven't built it; say if you want it.
2. **The break between two pomodoro lines** runs on the second line (its band, "Short break · then B"), and that line's start time is when its focus starts. Does that read right, or should the break show as its own faint row between the two lines?
3. **A rest block in a project** (`coffee - 10`) runs when the run reaches it, like a step. Would you rather the run skip it (a project has no clock), so it's only a note of intent?
4. **A pomodoro followed by a minute block** skips the break, as decided. When the minute block is itself a break word (`coffee - 10`), it simply is the break. Fine?
