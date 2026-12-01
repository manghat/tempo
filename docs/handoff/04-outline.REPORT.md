# Session 4 report: nesting and roll-up

## The model I chose

**A parent's own number is its size until it's broken down.** A parent counts `max(own number, what its children add up to)`.

- **Steps add up to less** (`Marketing plan - 2` with one step of 1): it still counts 2. The difference shows as a quiet, clickable **`1 unplanned`**. Clicking it opens a line for the next step at the end of the branch.
- **Steps add up to more** (`functionality - 1` with steps of 1, 2 and 2): it counts 5 and shows **`4 over`** in gold.
- **No number of its own:** it adds up its children, as before.
- **In the text**, a parent's own number is drawn as an estimate: muted with a dotted underline, or gold when its steps go over. It no longer looks like the total, so the text and the answer column can't seem to disagree. Only colour and underline change, so the textarea and the mirror stay aligned whatever font session 05 picks.
- **Totals are recursive.** The dock, the sidebar, `? left`, `? done`, `? finish` and the zoom heading all read from one roll-up. The top-level rows always add up to the page total.
- **Plans and projects treat unplanned time differently.**
  - **Project:** unplanned pomodoros count in totals and in `? left`, but there's nothing to start for them. A branch with some left isn't "done" (no early glow or confetti) until you add steps or check it off. When nothing runnable is left, the dock says *Add a step to start*.
  - **Plan:** time you set aside still happens. The unplanned time runs as one block after the branch's last step, named after the branch, with the note *The rest of the 3h you set aside. Not split into steps yet.* While it runs, the clock shows on the branch's own line. Later start times don't move when you start splitting. If you write a step into the branch while that block runs, the timer moves onto the new step.

**Why:** the old "budget, never an override" rule broke on your own page in two ways. The text said 2 while the column said 5, and a 2 you wrote vanished as `0/1`, so the page said 7 while the top-level numbers in the text added up to 5. Under the new rule:
- Starting to split a task never shrinks the plan.
- The part you haven't broken down yet becomes a gentle "what's the next step?" at the moment it matters.
- Going over stays the honest estimate-vs-actual signal.
- Nothing celebrates before you're actually done.

The longer argument is in `docs/OUTLINE.md` → "Why this model".

**Your page now reads:**

| Line | Answer column |
|---|---|
| Development | `3 over` · `1/5` |
| functionality | `4 over` · `1/5` |
| Website | `0/1` |
| Marketing plan | `1 unplanned` · `0/2` |
| Page, `? done` and the sidebar | `1 of 8` (5 + 1 + 2) |

`ui/ux polish - 2` with its indented note is still a step with dots. It has a bullet only because it has children, and session 05 owns how bullets look.

## Case table
`docs/OUTLINE.md` → "Roll-up, case by case". It has a projects table, a plans table and a "Page totals" section. Every case the brief listed is there, and each one is checked in `tests/outline.html`.

## What changed
- **`web/app.js` (Outline/Parser and the code that calls them):**
  - New `rollup()`: one bottom-up pass, with a node per task and parent and node `-1` for the page. Plus `nodeFor` and `budgetMarks`.
  - `planSnapshot()` adds `rest` blocks for unplanned time. `projectStats` and `doneBranches` now read from the roll-up.
  - New `sizeNote` and a rewritten `zoomSummary`. `ledgerRows` group rows, `answerQ`, the dock, the sidebar and the ready screen were updated (including the "every step is done, the rest isn't split yet" screen).
  - `hlLine(raw, kind, bud)` draws a parent's own number as an estimate.
  - `splitTask(…, atEnd)` is what `N unplanned` calls when clicked.
  - `carryKeys` takes known line pairs, and also carries the running unplanned block across renames.
- **Unchecking a child of a checked parent** now moves the check down (`toggleChecks`). Before, it silently did nothing visible, because the child stayed done through its parent.
- **⌥⇧↑/↓ across parents** (`moveBlock`): at the first or last child, the line moves into the end of the branch above (or the start of the branch below) when that one has children, otherwise out next to its parent.
  - It never turns a plain step into a branch; Tab does that.
  - It never leaves a zoomed branch.
  - Logged pomodoros move with it exactly.
  - ⌘Z undoes it.
- **Narrow answer columns** (menu bar panel, drawer, under 440px) show `+4` in gold and a dashed `1`. The words are dropped there; the tooltip still explains them.
- **`web/styles.css`:** `.hl-est`, `.a-gap`, `.a-gapnow` and the narrow-column variants.
- **`site/demo.js`, `site/site.css`, `site/index.html`:** the same rule (`rollup()`, `planSteps()` with unplanned blocks, estimate colouring), plus updated copy. The "change 3h to 4h" demo now shows `10m unplanned` instead of hiding the extra time.
- **Docs:** `docs/OUTLINE.md` (model, reasoning, case table, "done", interactions), `docs/PRODUCT.md` (a new "Roll-up" decisions section), `docs/ARCHITECTURE.md` (roll-up node fields, `REST` blocks, `moveBlock`/`toggleChecks`, Tests), `README.md` and the in-app guide.
- **Tests:** `tests/outline.html` + `tests/outline.js`. `web/?test` exposes `window.TempoTest`; nothing changes without `?test`.

The state shape is unchanged and there's no migration. `save()`, `migrate()`, the gutter, fonts and `main.swift` are untouched, so this should merge cleanly with 05 and 06. One thing to watch when merging with 05: `makeLedger`'s `paint()` now passes a third argument to `hlLine`, and the zoom heading calls `budgetMarks`.

## How I tested
- **`tests/outline.html`: 34 of 34 pass,** in headless Chrome driven by Playwright against the real app. It covers every case in the table in both modes, your page (rows, page total, dock, sidebar, `? done`/`? left`, zoom headings), moves, check and uncheck, and carrying keys. Serve the repo root and open `/tests/outline.html`.
- **Live in the browser:**
  - Ran a plan into its unplanned block (timer title, note, the branch line showing as "now").
  - Typed a step into a branch while its unplanned block was running (the timer moved onto it; the rest went from 40m to 25m).
  - Finished a project branch that had unplanned pomodoros (no early celebration; the ready screen explains; the dock says *Add a step to start*).
  - Clicked `1 unplanned` (it opens a line at the end of the branch).
  - Used ⌥⇧↑, ⌥⇧↓, ⌘⇧↵ to uncheck, and ⌘Z.
  - No page errors anywhere.
- **Screenshots,** in `docs/handoff/04-outline-shots/`:
  - Main window at 1240px: your page in project mode, folded, zoomed into `functionality` and into `Marketing plan`.
  - Your page as a plan.
  - A nested day plan: normal, zoomed, and with its unplanned block running.
  - The 360px menu bar panel for both.
  - The launch page's outline card.
  - I also checked 560px and the panel zoomed; those shots stayed in my scratchpad.
- `node --check web/app.js` and `site/demo.js` pass. `./build.sh` (no flags) succeeds. I didn't install, as the brief asked.

## What I didn't test
- Anything inside the native WKWebView: the new keys, the notification text for an unplanned block (generated by `timeline()` from `ends`, and checked only as data).
- A plan's unplanned block ending naturally while the app is in the background.
- How this merges with 05's editor changes (font, bullets, measured positions).

## Open questions for you
1. **Should a plan run unplanned time?** I made it a block named after the branch, so time you set aside stays set aside. The alternative is to treat a plan's parent number purely as a label and run only the steps. That shrinks the day when you split, which is the bug you hit, just in minutes.
2. **What should projects do with unplanned pomodoros?** They count but can't be started. Should Start offer to log pomodoros directly on the parent ("work on Marketing plan, unsplit")? I held back, because pomodoros attached to a specific step are what teach estimation.
3. **Wording:** is "unplanned" right? Alternatives: "not split yet", "to break down", "spare".
4. **Done branches:** the row shows logged / size (`✓ 7/6`, gold when over). Before, it showed logged / steps. Fine?
5. **⌥⇧↓ out of a branch** won't fold a line into a plain step below it (that would make the step a parent). Dynalist does nest it. Do you want that?
