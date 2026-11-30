# Session 1 of 3: Dynalist-style outlining

You're continuing development of Tempo, a macOS timer app driven by plain text, in this directory. Read `CLAUDE.md`, `docs/PRODUCT.md` and `docs/ARCHITECTURE.md` first. They explain the app, decisions already made, and the working rules (back up `~/Library/Application Support/Tempo/state.json` before changing the state shape, add a migration, never delete user data, never `rm -rf`, finish with `./build.sh --install`).

## The owner's request, in their words
"Expand on the text based idea to work like Dynalist as well. So I can indent and go deeper into each segment and flesh that out as well. Think about how we could enable the user to interact with their list like on Dynalist but maintaining the timer, task and pomodoro POV like that of Numi we have built. Take all the creative freedom you need to make this happen. Think beyond the technical and UI and dive deep into user psychology and enable them to intuitively build their list and stick to their goals."

## What exists
Each plan/project is one text page rendered as a Numi-style ledger (`web/app.js`: `makeLedger`, `ledgerRows`, `parseLines`). Tasks are `Task - 20` (plan: minutes) or `Task - 3` (project: pomodoros); other lines are notes; indented notes under a task follow it into the timer (`taskNotes`, `renderNotes`); `?` lines are questions answered on the right.

## Do
1. **Design first** in `docs/OUTLINE.md`: the outline model (indentation in the text is the structure, so it stays a notepad; how a parent's time/pomodoros relate to children, e.g. sum unless set explicitly; what "done" means for a parent; how the timer walks a nested plan), the Dynalist interactions (Tab/⇧Tab indent, collapse/expand by clicking a bullet, zoom into a node with breadcrumbs, ⌥⇧↑/↓ to move, complete, Enter for a sibling), and the psychology: turning vague goals into a concrete next step, reducing dread of big tasks, momentum (zoom in = only this exists, progress rolling up the tree, a nudge to split leaves bigger than ~4 pomodoros, the next action always obvious, celebrating a finished branch, honest estimate vs actual).
2. **Prototype** in `prototypes/outline/index.html` in the app's visual language. Iterate in a browser (`python3 -m http.server` on a fresh port; Playwright tools are available) until it feels right.
3. **Implement** in the real app, keeping everything working: timer, edit drawer, menu bar panel (`/web/?view=pop` at 360px), project dots and "+", questions, notes, live edits during a run, existing data (migrate if needed). Test both modes, a running timer, the panel and a narrow window.
4. `./build.sh --install`; confirm installed web files match source.
5. Update `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `README.md`.

## When done
Write `docs/handoff/01-outline.REPORT.md`: what you built, key design and psychology choices and why, what you tested and how, what you didn't verify, open questions for the owner. Be honest about limits. Writing that file is the signal that this session is finished, so write it last.
