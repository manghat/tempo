# Session 13: one language for plans and projects (step 1 of docs/MODES.md)

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/MODES.md` (the whole thing: it's the design, agreed with the owner), `docs/PRODUCT.md` ("Syntax rules", "Wins"), `docs/OUTLINE.md` ("How numbers relate up the tree") and `docs/ARCHITECTURE.md` ("Timer engine") first.

**You are in a git worktree at `../timer-ux/units` on branch `ux/units`, based on `main` at `3f8edbe`.** The lead made it for you; `docs/MODES.md` and this brief were copied in uncommitted, so commit them first. Never touch `../timer` (main) or other worktrees.
- **Another session is working on `main` at the same time**, uncommitted, in `web/app.js`, `web/index.html`, `web/styles.css`, `mac/main.swift`, `tests/editor.js`, `docs/PRODUCT.md` and `docs/OUTLINE.md`. Your branch will be merged with theirs afterwards, so keep the merge easy: change the parser, roll-up, timer engine and answers where you must, but put new logic in new helpers rather than reshaping existing functions, don't reformat or move code you don't need to change, and keep doc edits to the sections named below. In the report, list every existing function you changed.

Rules: commit to your branch as you go (small commits, the attribution trailer from your system reminder). Don't push or merge. **Don't run `./build.sh --install`**; the lead installs after merging. `./build.sh` is fine. Never touch `~/Library/Application Support/Tempo/` or the pages folder.

## The owner's words
"I am constantly thrown off by the need for p vs no p for pomodoro bits and I am not sure how it overlaps across plan and project." And, on the answers: "projects didn't count the breaks. This might be something we should let the user know because the ? left and finish might be misleading." (They do count breaks, but don't say so: see MODES.md, "Say when time includes breaks".)

## Scope: step 1 only
1. **Units are per line, not per page.** `m`, `h`, `p` mean the same on every page. A bare number takes the page's default (plan: minutes, project: pomodoros), so no existing page changes meaning. In `parseLines` a task keeps the unit it was written in: pomodoro lines carry `count`, minute lines carry `mins`, whatever the page kind. Everything that reads `mins` / `count` (roll-up, `planSnapshot`, `projectStats`, answers, the dock, the sidebar) has to cope with both on one page. Pick the simplest internal shape and explain it in `docs/ARCHITECTURE.md`.
2. **`p` in a plan runs real pomodoros.** `Proposal - 2p` runs focus, short break, focus (long break every `longEvery`, counted within the plan's run), takes 55 min on the schedule, shows dots on its line for this run, and ends with the existing "done?" question (Wins, "Answering on the line"). The breaks inside it are part of the line, not new lines in the text. Start times after it include its breaks.
3. **A minute line in a project** (`Reply to Sam - 15m`) runs as a 15 min block, not a rounded-up pomodoro, then asks "done?". Decide how it counts in pomodoro totals (suggestion: minutes are shown as minutes, and totals read `6 pomodoros + 15m`). Note what you chose in the report.
4. **Faint unit.** After a bare number, the editor shows the page's default unit as faint text (`3 pomo`, `20 min`: your call on the exact words, keep them short), in every editor including the menu bar panel. It isn't in the text and the caret never enters it. Coordinate with how `decorate` draws the line; keep widths stable while typing. Remove the "numbers are minutes / pomodoros" label under the title and update the `?` guide and placeholders.
5. **Lines keep their meaning when they move.** Pasting, or moving with ⌥⇧↑/↓ into a page with a different default, writes the unit in (`- 2` becomes `- 2p`). Only bare numbers change; one undo step.
6. **Say when time includes breaks** (MODES.md section of the same name): project `? left` → `… · 3h 25m with breaks`, `? finish` → `6:40 pm, with breaks, if nonstop`; any time that's focus only says "of focus". Full sentence in the hover title where the answer column cuts it.
7. Keep `site/demo.js` in step with the parser.

Not in scope: done means checked (step 2), the bridge and **Plan for…** (step 3), shared questions (step 4).

## Testing
- Browser first (`python3 -m http.server <new port> -d .`, `/web/` and `/web/?view=pop` at 360px). Cover: a plan mixing `15m`, `2p`, `lunch - 45`, bare numbers; a project mixing bare numbers, `15m`, `1h`; nested branches with mixed units (roll-up and spare); a `2p` plan line run through both pomodoros and its inner break; the owner's existing pages loaded read-only from a copy, to confirm nothing changes meaning.
- Extend `tests/outline.html` (roll-up cases) for mixed units. `node --check web/app.js`.
- Screenshots of the faint units and the new answers at 1240px and 360px into `docs/handoff/13-units/`.

## When you're done
Write `docs/handoff/13-units.REPORT.md`: what you built, the internal shape you chose, how minute lines count in project totals, what you tested and what you didn't, and questions for the owner. Update `docs/PRODUCT.md` ("Syntax rules": the page-kind rule is replaced) and `docs/MODES.md` (mark step 1 built).
