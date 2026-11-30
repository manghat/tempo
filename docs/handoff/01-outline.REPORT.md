# Session 1 report: Dynalist-style outlining

## What I built

- **Design:** `docs/OUTLINE.md`. It covers the outline model, how numbers add up, what "done" means, how the timer walks a nested plan, the interactions, and the psychology behind each choice.
- **Prototype:** `prototypes/outline/` (`index.html`, `engine.js`, `ledger.js`). It's a standalone page in the app's visual language with both modes and a 360px toggle. The play button logs a pomodoro so you can feel rollups and the branch glow. I iterated on it in Chromium, then ported the engine and the ledger into the app almost line for line.
- **In the app** (`web/app.js`, `web/styles.css`, `web/index.html`):
  - **Indentation is structure.** A task with tasks under it is a branch. Branches add up their steps. A branch's own number becomes a budget, shown as `of 3h` in gold when the steps add up to more.
  - **Bullets on parents only**, in the margin, with faint indent guides. Click a bullet to fold it. ⌘-click or ⌘. zooms in. ⌘⇧., Esc (when not typing) or the breadcrumbs zoom out.
  - **Zoom** shows breadcrumbs plus the branch's name and total as a heading. Start runs only that branch (`run.scope`). Zoomed into a single step, Start runs that step. An empty zoom asks: *What's the smallest next step? Give it a number.*
  - **Keys:**
    - Enter: new line at the same depth. On an open parent it makes the first child. On an empty indented line it steps out a level.
    - Tab / ⇧Tab: indent or outdent a line with everything under it. Tab after a bare name still types ` - `; pressing Tab again turns that into an indent. ⌥Tab always indents.
    - ⌥⇧↑↓: move a line with its children.
    - ⌘⇧↵: check off with `✓`.
    - ⌘Z works after all of these.
  - **Rollups.**
    - Plans: each branch shows its start time and total, and "until 4:10" while one of its steps is running.
    - Projects: each branch shows a progress bar and done/total. Pomodoros logged on a task before you split it still count.
    - Questions indented under a branch answer for that branch.
  - **Nudges:**
    - `split` on steps bigger than about 4 pomodoros. It opens an indented line under the step, with the caret there.
    - `first step?` on a goal that has nothing runnable under it. It only shows when the caret or pointer is on that line.
    - The next step's play button is always visible.
  - **Finishing a branch:**
    - Its line glows once.
    - The timer says *Competitive research is done. All of it.*, with the "done" sound and confetti.
    - The notification is titled after the branch.
  - **Honest estimate vs actual:**
    - Plans now log how long each block really took. Done lines show it (gold when over), and the done screen says *Planned 1h 15m · took 1h 22m*.
    - Projects show `2/3 ✓` when a step is checked off under its estimate.
  - **Timer and menu bar panel** show the step's breadcrumb (`Launch the website › Write the copy`).
- **State:** v3 adds per-page `folded` and `zoom` (view state, not plan data), plus `run.scope`, `run.log` and `run.branchDone`. `migrate()` handles v2. I backed up your data first: `~/Library/Application Support/Tempo/state.backup-20261130-002421-pre-outline.json`.
- **Docs:** I updated `docs/PRODUCT.md`, `docs/ARCHITECTURE.md` and `README.md`.

## Key choices and why

- **The text stays a notepad.** There's no hidden tree. Indentation is the only structure, so a flat page looks and behaves exactly as before; bullets only appear once something is nested. Folding and zoom are the only new hidden state. They are view state and never touch the text.
- **The editor shows a view of the page.** The textarea shows the zoomed branch with folded lines removed, and each edit is mapped back onto the full text. Hidden lines always ride with the line above them. Typing over a folded parent can't delete its children: they get handed to the replacing line instead.
- **Budgets, not overrides.** Most branches start as `Write proposal - 60` and then get split. Keeping the first guess visible next to the real sum is the most useful estimate-vs-actual moment, because it happens while you're still planning.
- **Progress keys include the parent path** (`build › auth`). That way two steps both called "Review" under different parents don't share pomodoros. Top-level keys are unchanged, so existing progress needed no migration. `carryKeys()` moves progress, folds and zoom when lines are renamed or re-parented, and never deletes progress entries.
- **Celebrate branches, not every pomodoro.** Rarer rewards feel earned. The "done" cue and confetti now mean "you finished something real".
- **Gold, never red,** for anything over an estimate: it's information, not failure.

## How I tested

The shared Playwright browser was locked by another session, so I drove the installed Google Chrome headless, using the Playwright library from the npx cache and scripts in my scratchpad. I served the project with `python3 -m http.server` on a fresh port.

- **Prototype:** fold, typing on a folded line, Enter past a folded subtree, Tab that unfolds the new parent, ⇧Tab, ⌥⇧↑, ⌘⇧↵ then ⌘Z, zoom in and out, typing a new child while zoomed, Tab twice after a name, branch glow, split.
- **App, main window, both modes:**
  - Indenting a task with logged pomodoros, and renaming its parent: progress followed both times.
  - Check-off and undo.
  - Typing an outline from scratch with Enter, Tab and Enter-to-step-out. This caught a real bug: the browser ignores an empty `insertText`. Fixed.
  - Split, zooming into a step (caught "Start is disabled when zoomed into a step". Fixed), Esc to zoom out.
- **Running timer:**
  - A zoomed plan run: scope, steps, breadcrumb, skipping blocks, the log, the edit drawer while running, the done screen.
  - A project pomodoro forced to end: "Competitive research is done. All of it."
  - A live edit (45 to 50) made from the menu bar panel during a run reached the running timer.
- **Menu bar panel** (`?view=pop` at 360px): its own zoom, shared with the main window. **Narrow window** at 520px.
- **Your real data:** a copy of your actual state (v2, with a paused run) loads in the browser with text and progress identical, and the run resumes.
- **Native:** `./build.sh --install`. The installed `app.js`, `styles.css` and `index.html` match the source (`cmp`). The app launches with your paused "Test" timer intact (I checked by capturing only its window by id). `state.json` on disk is now v3 with text and progress unchanged.
  - The first `open` inside `build.sh` failed with LaunchServices error -600 from my sandboxed shell, so `build.sh --install` exited 1 after copying the app. A plain `open ~/Applications/Tempo.app` launched it.

## What I didn't verify

- **The new keys inside the native WKWebView.** I only launched the app and looked at it; I didn't type into it, to avoid touching your live data. The key handling uses standard `keydown` and `execCommand('insertText')`, which the app already relied on, and none of the new keys collide with the Mac menu (I checked `main.swift`). Still, try Tab, Enter, ⌥⇧↑↓, ⌘. and ⌘⇧↵ once.
- Natural block ends in the native app with the new branch notification titles. The text is generated in `timeline()` and I checked it in the browser, but no real banner has fired yet.
- IME or dictation input while folded or zoomed.
- Very long pages. Parsing is memoised and I expect it to be fine, but I didn't load-test.

## Limits and known rough edges

- Wrapped lines in narrow editors (the drawer, the menu bar panel) wrap to the left edge instead of under their indent. That's a textarea limit, and deeper nesting makes it more visible.
- ⌥⇧↑/↓ stops at the first or last sibling. It doesn't hop across parents the way Dynalist does.
- If you type spaces by hand to push a line under a folded parent, it stays visible until you leave the editor, then folds away. Tab handles this properly by unfolding the parent.
- When a pomodoro is the last in both a branch and the project, the ready screen celebrates the branch name. Correct, but it reads the same as finishing just the branch.
- At narrow widths, a project step with six or more dots plus its play button can clip its first dot. That was already the case before this change.

## Open questions for you

1. **Zoom is shared across the main window and the menu bar panel** (zoom in one, the other follows). I think that fits "only this exists", but would you rather each keep its own?
2. **Should a plan's timer write `✓` into the text** when it passes a block? I didn't, because plans get re-run and run state is kept separate. Projects are less clear: you might like a step to get `✓` automatically when its dots fill.
3. **Tab after a bare name still types ` - `.** Outlining notes therefore needs Tab twice (or ⌥Tab). If you outline notes more than you type new tasks, we could flip it.
4. **Split threshold:** over 4 pomodoros, or 100 minutes in a plan (excluding breaks). Is that the right line for you?
5. Should the done screen also show estimate vs actual per branch, not just for the whole plan?
