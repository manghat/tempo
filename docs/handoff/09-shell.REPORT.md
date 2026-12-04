# Session 9 report: no timer page, and a sidebar that folds away

Branch `ux/shell`, three commits (code, docs, this report). Not pushed, not merged, not installed. `./build.sh` builds.

| Commit | What |
|---|---|
| bde92a2 | No timer page: the page is the timer; the sidebar folds into a rail |
| d00c635 | Docs, guide and site for the page as the timer and the folding sidebar |
| (this one) | Report and brief |

## Item 5: the page is the timer

The full-screen focus view is gone: `#focus`, the ring, eyebrow, breadcrumb, notes, 3-line peek, the edit drawer (and its second ledger, `drawerEd`), and the ready and done screens. Its markup, CSS and `// Focus view` code are deleted. The ledger's `data-act="openFocus"` buttons keep that name in `ACTS`, but now do something else (see below). I didn't touch `makeLedger`, `ledgerRows` or `answerQ`.

What the timer page gave a person, and where it lives now:

- **"I'm doing this one thing now."**
  - The running line is the hero: it counts down and fills, as before.
  - When a block starts, its band and the dock card breathe out once (`settle()`). This replaces the ring's jump.
  - The line scrolls into view if it's out of sight or behind the dock, unless you typed on the page in the last 4s (`watchRun()`).
  - **Focus mode** dims everything except the running step, the notes written right under it, and the lines it sits under. Turn it on with ⇧⌘F, with F when you're not typing, or by clicking the countdown on the running line. Esc (when not typing) or ⇧⌘F again turns it off.
  - **Why dimming and not zooming in:** zoom is saved view state that also decides what Start runs. It would have to hop to every next block, which changes the page under you each time. Dimming keeps the page still, and the rest of the day stays one glance away. It's remembered (`settings.focusMode`), follows the run from block to block, and the Timer menu ticks it.
- **Time left at a glance.** The dock's run card is now the one big, calm readout:
  - a ring and a 22px time, with "until 3:58" under it;
  - an eyebrow (Focus · 2 of 4 / Pomodoro 2 of 3 / Build is done), the block's name, and the page's name if it's another page;
  - pause and skip; +5, restart and End appear on hover or keyboard focus.

  Clicking the time or title goes to the running line. The menu bar, the menu bar panel and the mini timer still show the run too. The mini timer (⇧⌘M) has its own small view now: eyebrow, title, a big ring, pause and skip.
- **Between blocks**, the old screens are now cards, built once by `betweenInfo()` and shown in the dock, the menu bar panel and the mini timer:
  - break to start;
  - "Break is over / Back to it?";
  - a branch done, the project done, or nothing left to start;
  - the plan done, with "N blocks and Xh of focus, 2:00 to 3:30 PM. Planned 1h 15m · took 1h 20m" plus Run it again and Clear.

  ⌘↵ does the card's main action. Confetti still fires only for real endings: a branch, a project, a plan.
- **Notes:** already under the line on the page. They stay lit in focus mode.
- **Routes that only the timer had:**
  - restart block: run card, Timer menu;
  - +5: run card, Timer menu, ⌥⌘=, panel;
  - End: run card, ⌥⌘P;
  - the plan summary: the done card;
  - the drawer: the page itself.

  The dock's "Open timer" buttons are gone; "Restart plan" stays.
- **Native:** `Tempo.command('show')`, the Timer → Go to Running Block item (⌘T), notification clicks (they call `menuShow`) and the panel's "Show" link (was "Open") all bring the window forward. They switch to the running page, leave a zoom that hides the line, open folded parents, put the caret at the end of the running line and scroll it into view. At launch, the window opens with the caret on the running line.

## Key map

Every timer key has ⌘, so it works while typing. The page handles them first; the Mac menus list them so they can be found and clicked.

| Key | Does | Menu |
|---|---|---|
| ⌘↵ | Start (or the between-blocks card's main action) | Timer → Start |
| ⌥⌘↵ | Start the line under the caret. A project step gets a pomodoro. A project parent runs its next step and stays inside it. In a plan, a step runs the plan from that block; a parent runs just that branch. Switching a running timer asks for a second press. | Timer → Start This Line |
| ⌘P | Pause / resume (starts a pending break) | Timer → Pause / Resume |
| ⌘] | Finish block | Timer → Finish Block |
| ⌥⌘= | +5 minutes | Timer → Add 5 Minutes |
| — | Restart block | Timer → Restart Block |
| ⌥⌘P | End the timer (press twice within 3s; a hint says so) | Timer → End Timer |
| ⇧⌘F | Focus mode | Timer → Focus Mode (ticked) |
| ⌘T | Go to the running line | Timer → Go to Running Block |
| ⇧⌘M | Mini timer | Timer → Mini Timer |
| ⌘\ and ⌃⌘S | Hide / show sidebar | View → Hide Sidebar (retitles itself) |
| Space, F | Pause, focus mode, only when not typing (as before) | |

Clashes I checked:
- **Mac menu:** ⌘P and ⌘] were already Pause and Finish Block. ⌘T was Show Timer and is now Go to Running Block. Nothing else in File, Edit, View or Window uses these keys.
- **08's editor keys:** I avoided ⌘←/→, ⌘↑/↓, ⌥⇧↑/↓, ⌘⇧↑/↓, ⌘., ⌘[, Tab, Enter and Backspace. The editor's ⌘⇧↵ is untouched; ⌥⌘↵ doesn't match it.
- **⌥⌘. was my first pick for End.** Testing showed the current editor's ⌘. handler (`app.js` ~2032) matches ⌘ with Period even when ⌥ is held, and stops the event. So End is ⌥⌘P ("pause, harder"), which stays out of the editor's way whatever 08 does with ⌘.
- **macOS conventions:** ⌃⌘S is the system's Show/Hide Sidebar; ⌘\ is what many apps use, and the brief asked for both. ⌘T isn't a font panel here (no rich text). ⇧⌘F isn't bound to full screen (that's ⌃⌘F, which stays).

## Item 6: the sidebar

- **Toggle:** a sidebar button at the window's top-left, ⌘\, ⌃⌘S, and View → Hide/Show Sidebar. The setting is remembered (`settings.sideHidden`, in `DEFAULT_SETTINGS`, so no migration). Native gets a `sidebar` message so the menu item's title flips.
- **Collapsed = a slim rail of page rings (40px), not hidden.**
  - **Why:** the rings keep the things you'd lose by hiding it completely. You still see how many pages there are, which one you're on (outlined), which one is running (pulsing dot), and how far each has come.
  - Hovering a ring shows its name, progress and ⌘ number, so ⌘1–9 isn't guesswork. The running timer stays visible in the dock regardless.
  - Labels and tags fade out rather than squeeze.
- **Motion:** the grid column animates in 0.2s. The app's Reduce Motion rule makes it instant. `steadyCaret()` holds the caret's line (or the running line) at the same screen height while the text re-wraps. The ledger's container queries re-lay it out through its own ResizeObserver.
- **Narrow (≤780px):** it hides by itself. The same button, ⌘\ or ⌃⌘S slides it over the page with a scrim. Esc, the scrim or picking a page closes it. This replaces the old horizontal chip strip.

## Screenshots (`docs/handoff/09-shell/`)
WebKit, 2x unless noted:
- `plan-running-1240.png`: a run started with ⌘↵ while typing.
- `focus-mode-1240.png`: focus mode, with its hint pill.
- `plan-done-1240.png`
- `project-running-1240.png`
- `project-ready-1240.png`: the "Back to it?" card.
- `branch-done-break-1240.png`: "Build is done" in the break card. Confetti is mid-fall.
- `project-done-1240.png`
- `sidebar-rail-1240.png`
- `sidebar-overlay-560.png`
- `plan-running-560.png`
- `popover-360.png`
- `mini-timer.png`
- `native-run.png` and `native-rail-paused.png`: the native scratch-home copy. The first is after ⌘↵. The second is after View → Hide Sidebar and ⌘P.

## Tested

- `node --check web/app.js`: OK.
- `node tests/markdown.test.mjs`: 525 checks pass.
- `tests/outline.html`: all cases pass, no failures, in both Chromium and WebKit (Playwright).
- `./build.sh`: builds.
- **Browser end to end, Chromium and WebKit, 49 checks each, all passing, no console errors.** The main window at 1240 and 560px, and `?view=pop` at 360px.
  - No `#focus` or drawer in the DOM.
  - The plan, with the caret in the editor the whole time:
    - ⌘↵ starts the plan and the caret stays in the editor;
    - ⌘P pauses and resumes;
    - ⌥⌘= adds 5 minutes;
    - ⌘] finishes the block;
    - ⇧⌘F turns focus mode on and off, and clicking the countdown toggles it too;
    - the plan runs through to done: the done card shows the estimate summary, and Clear ends the run;
    - ⌥⌘P once doesn't end the timer (a hint shows), twice does;
    - ⌥⌘↵ on the third block starts there.
  - The project:
    - ⌘2 switches to it and ⌘↵ starts a pomodoro;
    - pomodoro → break (break colours) → ready card → ⌘↵ starts the next one;
    - with autoBreak off: a pending-break card, and ⌘P starts the break;
    - a run on another page shows that page's name, and ⌘T jumps to it.
  - The sidebar:
    - ⌘\ narrows the column to 40px, and it's still hidden after a reload;
    - the button brings it back, and ⌃⌘S toggles it;
    - the rail tooltip carries ⌘1.
  - At 560px: the sidebar is off-canvas, the button opens it over the page, and Esc closes it. The run card fits with no horizontal overflow.
  - The panel: it shows the run card, its pause works, and ⌘P while typing in its editor resumes. No overflow.
- **Branch and project endings, both engines, 13 checks each, all passing:**
  - `Build › auth`, `Build › api`, `Write docs`: finishing `api` sets `branchDone`, fires confetti and the dock says "Build is done";
  - the last step fires confetti, then the "whole project is done" card;
  - the mini timer's view shows, and its pause works.
- **Native, scratch `CFFIXED_USER_HOME`:** the built `dist/Tempo.app` binary, driven through System Events by its pid, with captures of its window only (by id).
  - ⌘↵ started the plan.
  - View → Hide Sidebar folded it into the rail. The View menu lists "Hide Sidebar", and `state.json` has `sideHidden: true`.
  - ⌘P paused (`phase: "paused"` in `state.json`).
  - After ⌘2, Timer → Go to Running Block brought the running page back.
  - The Timer menu lists all eleven items.
  - The copy was quit. The owner's installed Tempo, `~/Library/Application Support/Tempo/` and the pages folder were never touched. `./build.sh --install` was not run.

## Not tested

- **Native only:**
  - a block ending naturally (`tick`) into a between-blocks card;
  - a notification click (it goes through the same `menuShow` → `show` path I tested from the menu);
  - the mini timer window itself (the web view's mini timer was tested in browsers);
  - ⌃⌘S and ⌘\ as typed keys in the WKWebView (the View menu item was tested);
  - the menu bar panel's Show link opening the main window;
  - the Focus Mode tick.
- **The 0.2s sidebar animation** was checked for its end state, not watched frame by frame. Caret steadiness was checked by eye in the screenshots, not measured.
- **Merging with 08:** my keys go through the document `keydown` handler. If 08's new editor stops propagation for ⌘ keys more broadly, ⌘P/⌘]/⌘T would stop reaching it while typing. Worth a check after merging.

## Things I noticed and left

- **The running line's band in the 360px panel** pokes a few pixels past the compact editor's border on the left (`.ledger.compact .lg-bands`, unchanged by me, in the ledger CSS that 08 owns).
- **During a project's break, the dock still offers "Start · next step".** That was the behaviour before too. It skips the rest of the break, which seems useful, so I kept it.
- **`site/`:** the timer section's lede and the keys list now describe the page as the timer. The ring mock is kept, relabelled "The mini timer", since the mini timer still looks like that.

## Open questions for the owner

1. **Focus mode by default?** It's off until you press ⇧⌘F (then remembered). Would you rather a run always start in focus mode?
2. **End is ⌥⌘P, pressed twice.** Is twice right, or should End just happen, with ⌘Z-like undo?
3. **The sidebar button** sits at the top-left of the page, just under the traffic lights. Putting it beside them (in the title bar) needs a full-size content view, which means handling window dragging ourselves. Worth doing?
4. **Rail vs fully hidden:** I chose a 40px rail of rings. If you want the page edge-to-edge, hiding it fully is a one-line change.
5. **The scroll-into-view on a new block** skips if you typed in the last 4s. Too eager or too shy?
