# Session 14: units follow-up (the owner's answers to session 13)

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/MODES.md` (especially "Decided", items 5–8, which are what you're building), `docs/handoff/13-units.REPORT.md` (what session 13 built, its internal shape, and the questions these answers settle), and `docs/ARCHITECTURE.md` (Parser → Units; Timer engine → Pomodoros inside a plan block, Minute blocks in a project).

**You are in a git worktree at `../timer-ux/units2` on branch `ux/units2`, based on `main`** (session 13 and the hide-done work are both merged there). Never touch `../timer` (main) or other worktrees. Other sessions may run in parallel: keep new logic in new helpers, don't reformat code you don't need to change, and list every existing function you changed in the report.

Rules: commit to your branch as you go (small commits, the attribution trailer from your system reminder). Don't push or merge. **Don't run `./build.sh --install`**; the lead installs after merging. `./build.sh` is fine. Never touch `~/Library/Application Support/Tempo/` or the pages folder; to check the owner's pages, load a *copy* of `state.json` into a test browser, read only.

## The owner's answers, in their words
1. Minutes under a pomodoro estimate: "convert it into whatever estimate that line is mentioned in. If that source is p, then it should say no. of ps + minutes left. If it is in h / m it should show respectively."
2. Faint words: "m / p / h".
3. Break between back-to-back pomodoro lines in a plan: "yes it should take the appropriate breaks".
4. Break after a minute block in a project: "Don't add breaks unless it is subsequent pomodoros."

## Scope
1. **Mixed units roll up in the parent's unit** (MODES.md "Decided" 5). Replace session 13's two separate ledgers *at the parent* with a conversion into the parent's own unit: a pomodoro parent counts minute children as minutes of focus toward its pomodoros (one pomodoro = `settings.pomo` minutes of focus) and shows `N spare` / `N over` / its size as pomodoros plus leftover minutes (`1p 20m spare`, `2p 10m`); a parent in `h`/`m` shows minutes/hours, pomodoro children converted at `pomo` minutes of focus each (breaks are not effort, so not counted toward the estimate). A parent with no number uses the page's default unit. Logged progress still stays per step in its own unit (`doc.progress`: pomodoros for `p` lines, minutes run for minute lines); nothing in the state shape changes. Page totals (dock, sidebar, `? left`, `? done`) keep the split wording session 13 chose (`6 pomodoros + 1h 45m`) unless you find that contradicts the rows above them; if so, propose the fix in the report rather than guessing. Update `docs/OUTLINE.md` "Roll-up, case by case" with mixed-unit rows, and `tests/outline.html`.
2. **Faint unit is `m` / `p` / `h`** (the letter you'd type) in every editor, the guide and `site/demo.js`. Check it reads well right after the number in all three fonts (Mono, Allo, System); keep the spacing that makes `20 m` vs `20m` unambiguous as ghost text (your call, screenshot both).
3. **Back-to-back pomodoro lines in a plan get breaks between them.** `A - 1p` then `B - 1p` (adjacent in run order, nothing else between them) run focus, short break, focus; long breaks every `longEvery` counted across the run, as inside a line. The break belongs to neither line's text; show it the way session 13 shows the inner break (decide where its band sits, say so in the report). Start times after include it; `? breaks` and `? focus` count it correctly. A checked or skipped pomodoro line between two others doesn't count as adjacent work.
4. **Breaks only between pomodoros, on any page.** A minute block never earns a break, and a pomodoro followed by a minute block (or a minute block followed by a pomodoro) has no break between them. In a project, today a break follows every pomodoro: make it follow only when the next step the run will pick is a pomodoro (if nothing is next, keep today's behaviour and say what you chose). Confirm `? left` / `? finish` "with breaks" count the same rule.
5. **Break words in a project** (`coffee - 10`): MODES.md says they're a rest block on any page, in minutes. Make them so (a bare number on a break word is minutes on any page), unless that breaks something you can see on the owner's pages; report either way.

## Testing
- `node --check web/app.js site/demo.js`, `node tests/markdown.test.mjs`.
- `tests/outline.html` and `tests/editor.html`, headless in **WebKit** (the native engine) and Chromium if available: serve the repo (`python3 -m http.server <new port> -d .`) and read `window.__results`. Add cases for every item above.
- Browser at 1240px and `/web/?view=pop` at 360px. Screenshots into `docs/handoff/14-units-followup/`: a mixed-unit pomodoro parent and a minute parent, the faint `m/p/h`, a plan with `A - 1p` / `B - 1p` on the break between them, a project running pomodoro → minute block with no break.
- The owner's pages from a copy of `state.json`: say what changes meaning, if anything.

## When you're done
Write `docs/handoff/14-units-followup.REPORT.md`: what you built, what you tested and didn't, the existing functions you changed, and questions for the owner. Update `docs/MODES.md` (mark 5–8 built), `docs/PRODUCT.md` "Syntax rules" if anything there changes, and `docs/ARCHITECTURE.md` where the shape changed.
