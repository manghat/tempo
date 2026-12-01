# Session 4 (parallel with 05 and 06): nesting and roll-up, thought through

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/OUTLINE.md` and the `docs/handoff/*.REPORT.md` files first.

**You are in a git worktree on branch `polish/outline`.** Two other sessions are working in parallel on other branches: 05 (editor feel: font, caret, zoom, indentation visuals, bullets and click-to-focus) and 06 (Markdown storage, import and export). The lead session merges all three. To keep merges clean:
- Stay inside your scope: the `// Outline` and `// Parser` sections, `rollup`, `ledgerRows`, `zoomSummary`, `answerQ`, `projectStats`/`planSchedule` and their callers, `hlLine` only where it marks a budget, `site/demo.js`, and the docs. **Don't touch** the gutter/bullets/indent guides, fonts, the caret, settings UI, storage/`save()`/`migrate()`, or `mac/main.swift`; 05 and 06 own those.
- If the text syntax changes, keep it backwards compatible: existing pages must mean the same thing or something clearly better.
- Commit to your branch as you go (small commits, the attribution trailer from your system reminder). Don't push, don't merge into main.
- **Don't run `./build.sh --install`** (the lead installs once after merging). `./build.sh` without flags is fine. Never touch `~/Library/Application Support/Tempo/state.json`.
- Browser testing: `python3 -m http.server 4301 -d .` from the worktree, open `http://localhost:4301/web/`. If the shared Playwright browser is locked by another session, drive headless Chrome yourself.

## The owner's request, in their words
"When we are using the Dynalist-like nested list, I don't think we have thought through the nesting and roll up well. Can you apply yourself to think about the different cases of roll up and nesting and focus (like we have in Dynalist)."

Their real page (a project, numbers are pomodoros), with the comment they left in it:
```
Development - 2
  functionality - 1
    testing nesting and roll up - 1
    # roll up already does not work as intended
    updates - 2
    ui/ux polish - 2
      cmd + / - for zoom
Website - 1
Marketing plan - 2
  pricing strategy - 1
```
progress: `development › functionality › ui/ux polish: 1`.

What it shows today (the lead rendered it):
- `Development - 2` → `of 2` (gold) + bar + `1/5`. `functionality - 1` → `of 1` + `1/5`. So the text says 2 and 1, and the column says 5 and 5. A reader sees contradictory numbers, and "of 2" is too small and cryptic to explain it.
- `Marketing plan - 2` → `0/1`. The 2 the owner wrote **vanishes**: when the steps add up to less than the parent's number, nothing says so.
- The sidebar says "1 of 7 pomodoros" while the top-level numbers in the text add up to 5.
- `ui/ux polish - 2` with an indented note is a step with a bullet (fine), but it's not obvious why it differs from its siblings.

## Do
1. **Enumerate the cases first**, in a new section of `docs/OUTLINE.md` ("Roll-up, case by case"), as a table: for each case, what the text looks like, what the answer column shows, what the parent/page totals and the sidebar/dock count, what "done" means, what the timer runs, and what happens when you fold or zoom into it. At minimum:
   - parent without a number; parent with a number equal to / more than / less than its children's sum; parent with a number and only notes under it (it's a step); a mix of numbered and un-numbered children; deep nesting (4+ levels) where middle levels have numbers and others don't
   - pomodoros logged on a line before it got children; progress on a child of a checked parent; checking a parent; unchecking one child of a checked parent; all children done but the parent not checked
   - comments, questions and blank lines inside a branch; breaks nested in a plan; a branch with only breaks
   - folded parent; zoomed into a branch, into a step, into a parent with no steps yet; questions under a branch
   - the same cases in **plan** mode (minutes, start times, "until 4:20"), not just project mode
   - the page totals in the dock, the sidebar subtitle and `? left`/`? done` all agree
2. **Decide the model, and push back on the current one where it's wrong.** "A parent's own number is a budget, never an override" was decided earlier and you may keep it, but it must stop producing numbers that look contradictory or that vanish. One option worth considering (your call, argue it in the doc): a parent's number is its size until it's broken down, so the parent counts `max(own, sum of children)`. The part not broken down yet stays visible as a quiet nudge ("1 not planned yet"), the total never shrinks just because you started splitting, and going over is still gold. Whatever you choose, the text's own number on a parent must visibly read as a budget/estimate (e.g. a different colour or weight in `hlLine`) so it never looks like it disagrees with the column. Explain the psychology in the doc, briefly.
3. **Implement** it in `web/app.js`, and mirror the rules in `site/demo.js` (it copies the parser and roll-ups; see ARCHITECTURE "Launch page").
4. **Moving lines across parents with ⌥⇧↑/↓** (a known gap; Dynalist does it): implement it if it fits cleanly in `moveOp`, so a line with its children can move out of and into branches.
5. **Test** every case in the table: a small scripted check (e.g. `tests/outline.html` or a node script loading the parser) that asserts the roll-up numbers for each case, plus screenshots of the owner's page above, in both modes, folded and zoomed, in the main window and `/web/?view=pop` at 360px. `node --check web/app.js` after edits.
6. Update `docs/OUTLINE.md`, `docs/PRODUCT.md` (decisions), `docs/ARCHITECTURE.md`.

## When done
Write `docs/handoff/04-outline.REPORT.md`: the model you chose and why, the case table (or a link to it), what changed, what you tested and how, what you didn't, open questions for the owner. Commit it on your branch. Writing it is the signal that you're finished, so write it last.
