# Session 9 (parallel with 08 and 10): no timer page, and a sidebar that folds away

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/OUTLINE.md` and the `docs/handoff/*.REPORT.md` files (at least 05 and 07) first.

**You are in a git worktree at `../timer-ux/shell` on branch `ux/shell`.** Work only here. Another agent is editing `main` in `../timer` (uncommitted updater work in `mac/main.swift`, `release.sh`, `web/app.js` `external()`): never touch that checkout, and keep your `mac/main.swift` changes to the menu and window code so they merge cleanly with the updater work. Two sessions run beside you:
- **08 (`ux/editor`)** is rebuilding the editing surface inside `makeLedger` (likely a `contenteditable` per page instead of the textarea), plus `hlLine`/`decorate` and the ledger CSS. **Don't edit anything inside `makeLedger` or `ledgerRows`/`answerQ`.** Lines in the ledger have buttons with `data-act="openFocus"` (the live countdown on the running line); keep the `openFocus` action name in `ACTS` and change what it *does*.
- **10 (`ux/tags`)** adds starter tags: `// Links and tags`, settings, and `tagsHTML()` (the sidebar's tag list). Leave `tagsHTML` alone; you own `renderSide` and the sidebar's shell around it.

**Your scope:** `// Focus view` (`openFocus`, `closeFocus`, the drawer, `renderFocus`, ready/done screens), `// Home`, `dockHTML`, `renderSide`, the global `// Keys` handler, `// Celebration`, `index.html` (shell markup), shell/focus/dock/sidebar CSS, the menu bar popover where it shows the run (`popNowHTML`), `mac/main.swift` menus, the `show` command and the mini timer (`pip`). Don't change the parser, roll-up maths, storage or `migrate()`; new settings go in `DEFAULT_SETTINGS`.

Rules: commit to your branch as you go (small commits, the attribution trailer from your system reminder). Don't push or merge. **Don't run `./build.sh --install`**; the lead installs after merging. `./build.sh` is fine. Never touch `~/Library/Application Support/Tempo/` or the pages folder; for native tests use a scratch `CFFIXED_USER_HOME` (ARCHITECTURE, "Updates → Testing"), quit it afterwards, and capture only its window by id. Browser testing: `python3 -m http.server 4391 -d .` from your worktree, `/web/` at 1240px and 560px, `/web/?view=pop` at 360px. Test in Playwright WebKit as well as Chromium.

## The owner's requests, in their words
5. "I am thinking of getting rid of the timer page altogether and have all the functionality driven from the notes page and keyboard shortcuts."
6. "Also, let's make the sidebar collapsible."

North star: the user's psychology and how good it feels to use. You have creative freedom; the owner said "think it through".

## Item 5: the page is the timer
Today a run opens a full-screen focus view (`#focus`: ring, eyebrow, title, breadcrumb, notes, a 3-line peek, controls, an edit drawer, ready/done screens). The page already shows a lot of the run: the running line counts down and fills behind its text, and the dock has a run chip. The owner wants to drop the separate page.

Think about what the timer page gives a person and make sure each of those survives on the page, in a lighter form:
- **"I'm doing this one thing now."** A calm signal that focus has started (the ring "jump" today), and the running line clearly the hero: e.g. it stays in view (scroll it into view when a block starts, unless the user is typing elsewhere), and an optional focus mode that dims everything except the running line's branch, or zooms into it (zoom already scopes and looks like "only this exists"). Choose one and justify it.
- **Time left at a glance** without hunting: the dock chip (consider making it the one big, calm readout: ring + time + title + pause/skip), the menu bar and the mini timer (`pip`), which stays.
- **Control without the mouse.** Keys for start (⌘↵ today, and starting the step under the caret), pause/resume, skip/finish block, +5 min, stop/clear, and focus mode. Space/F work today only when not typing; with the page as the timer the user is almost always typing, so every control needs a modifier. Check every key against the Mac menu (`mac/main.swift`, e.g. ⌘] is Finish Block), the editor's keys (08 is changing them: avoid ⌘←/→, ⌘↑/↓, ⌥⇧↑/↓, ⌘⇧↑/↓, ⌘./⌘[, Tab, Enter, Backspace) and macOS conventions. Put them in the Mac menu (a "Timer" menu if there isn't one) so they're discoverable, and in the `?` guide.
- **Between blocks** (ready: "Break is over, ready for the next pomodoro?"; plan done; project branch done): these were whole screens. Make them dock states (and a quiet line message where it fits), with confetti/branch glow kept for real milestones (OUTLINE.md psychology 6).
- **The task's notes** follow the step into the timer today. On the page they're already under the line; nothing to add unless something is lost.
- Where the timer view was the only route to something (restart, the plan's "planned 2h · took 2h 10m" summary, `add5`, the drawer), move it to the dock, the menu or the running line's answer.
- Native: `Tempo.command('show')`, notification clicks and the menu bar "open" path used to open the timer; they should now bring the window forward with the running line in view.

Remove the dead focus-view code, markup and CSS once nothing uses it. Update PRODUCT.md: this reverses the "Timer view stays calm: ring, title, notes, 3-line excerpt" decision, so say that the owner asked for it.

## Item 6: collapsible sidebar
- A toggle in the window chrome (top-left, near where the traffic lights sit in the app), ⌘\ and View → Hide/Show Sidebar (⌃⌘S is the macOS convention; offer both if they don't clash). Remembered in settings.
- Collapsing should feel smooth (≈0.2s, respect Reduce Motion) and give the page the width; the ledger's container queries should re-lay out cleanly, no jump of the caret.
- Collapse automatically below a narrow width, and show it as an overlay there when asked, like macOS apps do.
- When collapsed, the page name, ⌘1–9 page switching and the running timer must still be reachable: decide whether a slim rail with page rings is better than hiding it fully. Say why.

## Done means
- No full-screen timer; every run control works from the page by keyboard and mouse, in the main window and the menu bar panel. A plan and a project both run end to end (start, pause, skip, a break, a branch finishing, the last block, done) without the old view.
- Sidebar collapses and expands by button, key and menu; remembered across reloads; correct at 1240, 560 and 360 widths.
- `node --check web/app.js`, `node tests/markdown.test.mjs`, `tests/outline.html` all pass; `./build.sh` compiles; a native scratch-home copy launched, a run started from the keyboard, the sidebar toggled from the View menu.
- Docs: PRODUCT (decisions), ARCHITECTURE (Rendering, bridge commands), README (keys), the in-app `?` guide, `site/` copy only where it describes the timer page (note it if you leave it).

## When done
Write `docs/handoff/09-shell.REPORT.md`: what the page does now during a run and why, the key map (with clashes you checked), the sidebar design, screenshots (paths), what you tested and didn't (especially native-only), open questions for the owner. Commit it on your branch (copy this brief in too). Writing the report is the signal you're finished, so write it last.
