# Dynadoro — product direction

## What it's for
Two jobs, one surface:
1. **Day plan.** "Work on proposal - 20 / break (call mom) - 5 / …" becomes a schedule that runs itself, block after block.
2. **Project.** "Competitive research - 3 / MVP scoping - 4 / …" is a breakdown in pomodoros, filled in over days, so the owner learns to estimate and allocate time better.

The owner cares most about: beautiful, extremely intuitive, minimal, flexible. Runs primarily on their Mac.

## The direction: a page you write on (Numi-style ledger)
Chosen by the owner after comparing three prototypes (`prototypes/index.html`: A Ledger, B Timeline, C Ghost text). Decision: **A as the main window, plus C's inline `?` questions.**

- The text fills the window. Each line's meaning is shown on the same line, right-aligned: start time + duration (plan), dots + count (project), live countdown on the running line, which also fills up behind the text.
- **Notes anywhere.** Any line that isn't a task is just text: details, links (⌘-click opens), ideas. Lines indented under a task are that task's notes; in focus mode they stay lit with it.
- **Questions.** A line starting with `?` is answered on the right. Plan: finish, left, focus, breaks, next. Project: left, days, done, next.
- ~~A bottom dock holds the running block…~~ Reversed in Dec 2026: there is no dock. The run is read and steered on its own line (see "The run lives on its line").
- Every editor (main window, menu bar panel) is the same ledger component; compact variants only change density.

## Syntax rules (settled)
- A task needs a separator (`Task - 20`, `Task: 20`) **or** an explicit unit (`Task 20m`). So "read chapter 5" stays a note.
- **Units are per line, the same on every page** (Dec 2026, replacing "the page kind decides"; design in `docs/MODES.md`): `m` minutes, `h` hours, `p` pomodoros. A bare number takes the page's default: minutes in a plan, pomodoros in a project. The editor shows that unit as a faint letter after a bare number (`3 p`, `20 m`, the letter you'd type; a space keeps it from reading as a typed `3p`); it isn't in the text.
  - `p` is a real pomodoro everywhere. In a plan, `Proposal - 2p` runs focus, short break, focus (a long break every N pomodoros, counted across the run), takes 55 min on the schedule, shows dots for this run and asks "done?" at the end. Start times after it include its break. Two pomodoro lines back to back in the run (`A - 1p`, `B - 1p`) get the break between them as well: it runs as the start of B's block (its band and break colours on B's line), and B's start time is when its focus starts.
  - Minutes are a plain block everywhere. In a project, `Reply to Sam - 15m` runs 15 minutes straight (no break after, not rounded to a pomodoro), then asks "done?"; "+10 min" raises it in the text. A project's totals (dock, sidebar, `?` answers) read in pomodoros plus leftover minutes, like its rows: `1p 20m of 10p 5m`.
  - Moving a line to a page with a different default (paste) writes its unit in: `- 2` becomes `- 2p`.
  - **Breaks only come between pomodoros**, on any page. No break after a block in minutes, and none between a pomodoro and a block in minutes either way. In a project, a break follows a pomodoro only when the step the run picks next is a pomodoro too (or nothing is next).
  - **A parent counts its children in its own unit.** `Launch - 4` with `copy - 2` and `email - 30m` reads `20m spare` (one pomodoro is `pomo` minutes of focus; breaks aren't effort). A parent in `h`/`m` reads in hours and minutes: in a project its pomodoro children count as focus minutes; in a plan it's a box of clock time, so the breaks between its pomodoros count too. A parent with no number reads in the page's default unit (`0/2p 10m`).
  - Words like break/lunch/walk/coffee make a rest block in minutes, on any page (`coffee - 10` in a project is a 10 min rest, not 10 pomodoros). In a project it runs when the run reaches it, isn't counted as effort, and doesn't ask "done?".
- `(note)` in brackets adds detail to a task; `#` then a space (or `##`, or `//`) starts a comment. `#` straight before a letter is a tag (see "Tags and links").
- **Indentation is structure** (see `docs/OUTLINE.md`). A line belongs to the nearest less-indented line above it. A task with tasks under it is a *branch*: it counts the larger of its own number and what its steps add up to (see Roll-up below). Steps run; branches don't.
- `✓ ` (or `[x] `) at the start of a line checks it off. ⌘⇧↵ toggles it.
- A time that includes breaks says so (`? left` → `… · 3h 25m with breaks`, `? finish` → `6:40 pm, with breaks, if nonstop`); one that's only focus says "of focus". Where the answer column cuts an answer short, its hover title has the whole sentence.

## Decisions already made
- **"+" next to a task's dots plans one more pomodoro** (raises the estimate in the text). Clicking a dot logs/unlogs a pomodoro. Trade-off accepted: raising the estimate hides the gold "over estimate" signal for that task.
- Edits to a running plan apply after ~1.2s of no typing (so "30"→"45" never passes through "4"). Renaming a task keeps its logged pomodoros. Checking off or deleting the running step finishes it (time logged, next step starts fresh).
- Multiple plans and projects live in a sidebar; switching never stops a running timer.
- Menu bar: click or ⌃⌥Space opens a panel with the run card and a compact ledger; display styles (Clock, Minutes, Pie, Bar, Dots, Moon, Words, Hidden) and ambience are folded under "Menu bar & sound".
- Sound: four synthesised packs (bowl, kalimba, glass, tide). Entering focus falls and settles; leaving rises and opens. Ambience fades in after a focus block starts and thins out in its last 10s. Soft heads-up one minute before a block ends.
- ~~Timer view stays calm: ring, title, the task's notes, and a 3-line excerpt of the page.~~ Reversed in Dec 2026: there is no timer view any more (see "The page is the timer"). Panels use a simple ring mark, no emoji. The mini timer keeps the task's name and drops the breadcrumb.

## The page is the timer (decided Dec 2026)
The owner asked: "I am thinking of getting rid of the timer page altogether and have all the functionality driven from the notes page and keyboard shortcuts." This reverses "Timer view stays calm" above. The full-screen timer (ring, eyebrow, breadcrumb, notes, 3-line peek, edit drawer, ready and done screens) is gone. What it gave a person, and where that lives now:
- **"I'm doing this one thing now."** The running line is the hero: it counts down and fills, and when a block starts its band and the dock breathe out once (the old ring's jump) and the line scrolls into view, unless you're typing elsewhere on the page. **Focus mode** (⇧⌘F, F when not typing, or clicking the countdown on the running line) dims everything except the running step, the notes under it and the lines it sits under. Chosen over zooming in: zoom is saved view state that also decides what Start runs, and it would have to hop to each next block; dimming keeps the page still and the rest one glance away. Focus mode follows the run from block to block. Settings → Timer → *Focus mode when a run starts*: As last time (the default: whatever ⇧⌘F last set), Always, Never (owner: "make it configurable").
- **Time left at a glance.** The dock's run card: ring, big time, "until 3:58", what it is (Focus · 2 of 6 / Pomodoro 2 of 3) and its name, pause and skip; +5, restart and End appear on hover. Plus the menu bar, the menu bar panel and the mini timer (⇧⌘M), which now shows only the run.
- **Control without the mouse.** Every timer key has ⌘ so it works while typing: ⌘↵ start, ⌥⌘↵ start the line under the caret, ⌘P pause, ⌘] finish block, ⌥⌘= +5 min, ⌥⌘P end (press twice), ⇧⌘F focus mode, ⌘T go to the running line. All are in the Timer menu and the `?` guide. (⌥⌘. was the first choice for End, but the editor treats ⌘ with `.` as zoom.)
- **Between blocks** (break to start, the next pomodoro, a branch or the whole thing done) is a card in the dock, the panel and the mini timer, not a screen. ⌘↵ does its main action. Confetti stays for real endings (a branch, a project, a plan).
- **The plan's summary** ("4 blocks and 1h 20m of focus, 2:00 to 3:30 PM. Planned 1h 15m · took 1h 20m") is the done card; Run it again and Clear sit beside it. Restart plan stays in the dock; restart block is in the run card and the Timer menu.
- **Editing while it runs** is just the page (the drawer's job is gone).
- "Show" (menu, notifications, ⌘T, the panel's Show) brings the window forward with the caret at the end of the running line.

## The run lives on its line (decided Dec 2026)
The owner: "we should get rid of the timer at the bottom altogether. It does not really add value, we should fold all interactions inline with the tasks or from the menu bar and make it all intuitive." This replaces the dock wherever this document mentions it (run card, between-blocks card, summary). Where each thing went:
- **The running block** is its line: the countdown pill, the band filling behind it. Hover the line or put the caret on it and its controls slide out beside the pill, like the `done?` answers do: End, restart, +5, ✓ done, finish block, pause. Paused, play stays out (one click to resume) and the clock blinks. In the last minute `+5 min` and ✓ stay out and breathe. The pill's tooltip says what the block is and when it ends; clicking it is still focus mode.
- **Between blocks** is asked on the line it's about. A project's break counts down on the step it leads to, with *Start now*; when it's over that step says *break's over* / *back to it?* with **Start ⌘↵**. Breaks that don't start on their own sit on the step just worked on (*5 min break*, *skip*). Won time counts down in mint on the step it can be spent on.
- **The page's total and Start** are a quiet line under the title ("1h 35m · 4 blocks · done by 14:46 if you start now", **▶ Start ⌘↵**; Restart plan / Reset beside it while live).
- **How a run ended** (the plan's summary with Run it again, a project done, "nothing left to start") is the last thing on the page, not a bar over it. So is a time's-up question about a line on another page.
- **The run when its line is out of sight** (another page, scrolled away, a tag list, Settings): a chip in the top bar, "● 19:32 Work on proposal · Today". Click it or ⌘T to go to the line. It hides when the line is in view, so it never repeats what you're looking at.
- **Roll-on notes** ("8 min early, so everything moves up · Take 8 min off instead") are a toast at the bottom.
- The menu bar panel keeps its run card (the owner: "or from the menu bar"), and the mini timer (⇧⌘M) is unchanged.

## Starting where you are (decided Dec 2026)
The owner: "If I am focused on a particular line, and I start the timer, I expect to start from there." **⌘↵ starts where the caret is**; ⌥⌘↵ now does the same (kept for habit). The title's Start and each line's ▶ use the same rule.
| Caret on | Plan | Project |
|---|---|---|
| a step | runs the plan from it; the blocks above aren't in the run and stay as they are | that step |
| a note under a step | that step | that step |
| a parent | just that branch | its first open step, staying inside it |
| a blank line, `?` or comment between steps | the next step below | the next open step below |
| a done step | the next step below | the next open step after it |
| the run's own line | carries on: resume if paused, start a block that's waiting, spend won time | same |
| nothing below it / off the page | from the top (or the zoomed branch), as before | the next open step, as before |
- **Only a caret you put there counts** (a click, typing, an arrow key, Back restoring yours). Where Dynadoro puts it (the window opening at the end of the page, ⌘T, switching pages) doesn't, or opening the app and pressing ⌘↵ would start the last line.
- With a block running, ⌘↵ on another step asks first ("Press ⌘↵ again to start X instead"); a line's ▶ asks in place (*Switch?*). A run waiting between blocks or at a held block isn't busy, so starting elsewhere just goes.
- The ⌘↵ hint on a line's Start shows only when the caret isn't on another line, so the hint never says something ⌘↵ won't do.
- **Starting from a later line leaves the lines above alone** (owner, Dec 2026: "start from that line and nothing happens to the ones at the top"). The first build counted them as behind you (✓, dimmed). Now they keep their length and a ▶, with no time and no tick: they weren't skipped, just not part of this run. The run's totals, `? finish` and the sidebar count only what's in it; pomodoros count from the line you started on.

## Intentional starts (decided Dec 2026)
The owner: "Sometimes I take a break, go AFK, come back and notice the next timer has already started." A plan runs itself (that's what it's for), but a focus block that starts with nobody there counts down without you: you come back behind, and a block that's half gone feels like a failure before you've begun.
- **Settings → Pomodoro → The next focus block**: *Always waits* (default), *Waits if I'm away*, *Starts on its own* (`startNext`: `ask` / `away` / `auto`).
- **A confirmed start is the default** (owner, Dec 2026: "I am thinking more of a confirmed start"). Every focus block waits at its start, full time, for ⌘↵ (or Start on its line, or the menu bar); breaks still start on their own. The first build defaulted to *Waits if I'm away*; installs still on that untouched default moved to *Always waits* once (`settings.startNextSet`).
- **Waits if I'm away** (the choice for a plan that should run itself): the plan runs on as planned while you're at the Mac. If there's been no keyboard or mouse input anywhere on the Mac for 2 minutes when a focus block is due, it waits at its start, full time, on its line: *ready when you are* · **Start ⌘↵**, the line breathing softly. Coming back later it says *waiting since 2:40*. Later start times move with it, since nothing started.
- **Only focus waits.** Breaks still start on their own: resting while you're away is the point of a break. The pomodoros inside a `2p` line follow the same rule at each focus part.
- A block end the clock only notices late (the Mac slept) counts as away. In a browser, which can't see the rest of the computer, that's the only case.
- When it waits, there's no "focus starts" chime to an empty room; the notification says "Ready when you are: X waits for you to start it", and the menu bar shows ▶ instead of a countdown. Starting it plays the focus cue.
- Projects already wait for you after every break (Start on the next step), so this is about plans.

## Wins: finishing early, and time's up isn't done (built, Dec 2026)
Session 11 (`docs/handoff/11-wins.md`, prototype in `prototypes/wins/`). Finishing a step early should feel like a win, and a timer running out shouldn't quietly mark a step done.
- **Finishing early.** Checking off the running step (⌘⇧↵ on its line, typing `✓`, an edit in another app, the run card's ✓, or **⌘D** / Timer → Done from anywhere) gets a moment: a mint flash on the line, the ✓ pops, a few sparks and a soft `win` cue. The dock says "first win today", "second win today"… (counted per day across pages).
- **Settings → When you finish early**: *Keep the time* (default) or *Roll on*.
  - Keep the time, plan: the rest of the block is **won time** ("8 min won · yours until 3:12"). Later start times don't move. "Start X now" (⌘↵) ends it early; otherwise the next block starts when it would have.
  - Keep the time, project: the pomodoro counts toward the step, the rest is won time. "Use them on X" spends it as bonus minutes on the next step (they count as a pomodoro of it once they reach half a pomodoro: the owner left this to us, Dec 2026); "Break now" takes the break.
  - Roll on, plan: the next step starts now and everything moves up, with a ~9s note offering "Take N min off instead".
  - Roll on, project: the rest goes on as bonus minutes on the next step, with "Break now instead".
  - Under a minute left there's nothing to win; it just moves on.
- **Shown as**: `8m early` in mint on a plan's done line; on a project, the unused pomodoros as dashed dots and `1 under`.
- **The last minute** of a focus block: the card says "1 min left · wrapping up?", its ✓ breathes and `+5 min` appears.
- **Time's up isn't done.** A plan block that ends unchecked asks "Time's up on X. Done?": *Done* checks it, *Not yet* offers "10 more min" (back on that step) or *Later*. Later leaves a quiet `done?` chip on the line that asks again. In a project, the break after the last pomodoro you planned for a step asks "That was the last of the N you planned for X. Is it done?": *Done*, *One more pomodoro* (raises the estimate in the text) or *Later*. A step at its estimate but unchecked is never picked as next, and never disappears. Notifications say "Time's up on X".
- **Answering on the line** (Dec 2026; owner: the dock banner "requires too much mouse movement"). In the main window the question is asked on its own line, not in the dock (the dock only carries it when the line isn't on the page you're looking at; the menu bar panel keeps its note). A due line's answer is a `done?` pill. Hover it, or put the caret on the line, and its answers slide out: **✓ done**, **+1** (project: plan one more pomodoro) or **+10 min** (plan, only while that plan is running), and **later** while the timer is asking. While asking, the line has an amber band and the pill breathes three times. Keys: **⌘T** goes to the question and focuses it, then **Y** done, **+** not yet, **Esc** later, ←/→ between answers, and the caret goes back to the line afterwards. **⌘⇧↵** on a due line answers done with the full moment (flash, sparks, win count). In a plan, "Not yet → 10 more min" is now one step on the line; the dock note keeps the two steps.
- **`? wins`** (also `? saved`, `? early`): plan `2 done · 8m early`, project `3 done · 1 pomodoro under`; nothing yet says `none yet today` / `none yet`. Under a branch it answers for the branch.
- Everywhere the run shows: the dock card, the menu bar panel, the mini timer, the menu bar countdown and notifications.

## The menu bar panel fits the screen (built, Dec 2026)
The owner: a long page "requires multiple scrolls to see the whole thing … settings and quit are not visible", and asked for a solid option instead of the glass look.
- The panel is as tall as its content, up to the height of the screen it opens on (less a small margin). Past that, **only the page scrolls**, inside the panel, with soft fades at the edges where there's more. The tabs, the timer card, the dock and the footer always show, so **Settings and Quit are never below the fold**. They're now buttons with icons.
- When space is short, the page gives up room first, down to about five lines. After that the "Menu bar & sound" drawer scrolls within itself.
- **Panel: Glass / Solid** (`popStyle`, default glass). It's in the panel's drawer and in Settings → Menu bar panel (Mac app only). Solid paints the panel the window's warm colour and turns off the popover's vibrancy, arrow included.

## Collapsible sidebar (decided Dec 2026)
The owner asked: "let's make the sidebar collapsible." ⌘\ (and ⌃⌘S, the macOS convention), View → Hide Sidebar, or the button at the window's top-left. Remembered in settings (`sideHidden`). Collapsed, it becomes a **slim rail of page rings** rather than nothing: the rings still show which pages exist, which one is current, which one is running (pulsing dot) and how far each has come, and hovering one gives its name, progress and ⌘ number. Hiding it fully would make ⌘1–9 guesswork and hide where the running page is. The width animates in 0.2s (instant with Reduce Motion) and the caret's line is held in place while the page re-wraps. Below 780px it hides by itself and slides over the page when asked (Esc, the scrim or picking a page closes it), like macOS apps do.

## Outlining (built, Nov 2026)
Dynalist-style depth inside the same ledger. Full design and the psychology behind it: `docs/OUTLINE.md`. Decisions:
- The text stays the source of truth; folding and zoom are view state (`doc.folded`, `doc.zoom`) shared by every editor of a page.
- Parents add up their children unless they have their own number. (Replaced in Dec 2026; see "Roll-up" below.)
- The timer walks steps depth first. Zoomed in, Start runs only that branch (`run.scope`); zoomed into a single step, it runs that step.
- Bullets: every nested line gets a bullet where its text starts, and so does every parent (clicking it opens the parent). Top-level lines with nothing under them stay bare, so a flat page looks as before. (Dec 2026, owner's choice: replaced "bullets only on parents"; owner also confirmed Mono as the default font and the indent width.)
- **Clicking a bullet opens that line as its own page** (zoom), like a link in Dynalist: breadcrumbs above, the line itself as an editable heading with its total. ⌘. does the same from the keyboard. ⌘⇧., Esc (when not typing), the back arrow or the breadcrumbs go back up. (⌘[ did too until Dec 2026; it's now Back, below. In the menu bar panel, which has no history, ⌘[ still goes up a level.) Zooming slides in from the right, going back from the left (0.24s). Folding moved to a small chevron that appears to the left of a parent's bullet on hover (⌥-click on a bullet also folds).
- Tab still types ` - ` after a bare name (decided earlier); Tab again turns it into an indent; ⌥Tab always indents. ⌘] stays Finish Block.
- Nudges: `split` on steps over ~4 pomodoros, `first step?` on a goal with nothing runnable under it, the next step's play button always visible, a branch glows and gets its own message when its last step finishes.
- Plans log how long each block really took; done lines and the done screen show it (gold when over). A checked line keeps its took time across runs, restarts and relaunches (owner, Dec 2026): it's saved with the page. Running the line again replaces it. Questions indented under a branch answer for that branch.

## Drag to move (built, Dec 2026)
The owner: "I want to be able to drag and drop re-arrange the items." Details: `docs/handoff/15-drag.REPORT.md`.
- **A grip on every line, on hover** (owner's call, Dec 2026). While the pointer is on a line, a faint six-dot grip takes the place of its bullet (or sits where a bullet would be on a bare top-level line). It sits in the bullet's spot rather than beside it because a parent's fold chevron already fills the space to its left, right at the page's edge. A click on it still does what the bullet does (zoom; ⌥-click folds); a drag starts once the pointer has moved 5px. The bullet itself drags too. Nothing new on the page until you reach for it.
- **The whole block moves**: the line and everything under it, folded and hidden-done lines too, as ⌥⇧↑↓ does.
- **A selection moves together** (owner's call): drag any line inside a selection of several lines and every selected block goes, landing side by side as siblings at the depth you pick, still selected.
- **Where you let go sets the depth.** An amber line shows the gap, its left edge (with a small ring) at the depth the block will take; move left or right to change it. It's clamped: never more than one level under the line above, never so shallow that the line below would become the block's child, never out of a zoomed branch. Dropping onto a folded parent puts the block at the end of its branch and opens it.
- **It feels physical and safe**: a copy of the lines lifts on a raised card and follows the pointer, hanging just below it so the drop line stays visible; the lines themselves fade but stay where they are, so the page doesn't jump around while you aim. Near the window's top or bottom edge the page scrolls. Esc cancels (the card floats back), letting go where it was does nothing, and a drop is one undo step (⌘Z). The moved line glows once where it lands. Reduce Motion turns off the lift and float-back animations.
- **The text stays the source of truth**: a drop rewrites the page (re-indented two spaces per level). Logged pomodoros, folds, zoom and a running timer follow the line, even when the move renames it (a new parent changes its key).
- **Works while searching** (owner's call; the first build turned it off). The drop goes between the lines you can see, and lines the search hides stay with the lines they belong to: under its new parent a block lands where the gap is but never past that parent's branch. The current match follows the move. A line found through a word in its parent (`launch copy`) can stop matching once it's moved out from under that parent, and then leaves the filtered page like any edit that stops matching. Hide done and tag filters work as usual.
- Works the same in the main window and the menu bar panel. ⌥⇧↑↓ is unchanged. Not doing: dragging a line onto another page in the sidebar (owner's call).

## Roll-up (decided Dec 2026)
The owner found the earlier "budget, never an override" rule produced numbers that contradicted the text (`Development - 2` next to `1/5`) or vanished (`Marketing plan - 2` with one step of 1 showed `0/1`). Full case table and reasoning: `docs/OUTLINE.md` ("How numbers relate up the tree", "Roll-up, case by case"). Decisions:
- **In a project, a parent's own number is its size until it's broken down:** it counts `max(own number, what its children add up to)`. Starting to split never shrinks the project.
- The part not split into steps yet shows as a quiet **`N spare`** on the parent's row; clicking it opens a line for the next step at the end of the branch. Steps adding up to more show **`N over`** in gold. Narrow answer columns (menu bar panel) show just the number in a dashed outline, and `+N` in gold.
- In the text, a parent's own number reads as an **estimate**: muted with a dotted underline (gold when over). Colour and underline only.
- **Projects** don't run spare pomodoros; they count in totals and `? left`, and a branch with some left isn't done (no early celebration) until you add steps or check it off. When nothing is left to start, the dock says *Add a step to start*.
- **Plans** only run steps. A parent's spare time is shown but not scheduled, so later start times move up as you split. (Owner's call, Dec 2026; 2.2 ran it as a block.) The word is "spare" (owner's call; was "unplanned").
- Page totals (dock, sidebar, `? left` / `? done` / `? finish`, zoom heading) all come from the same roll-up, so the top-level rows add up to them.
- Unchecking a line that's only done because its parent is checked moves the check down (parent unchecked, everything else under it keeps its own ✓).
- ⌥⇧↑/↓ now leaves a branch at its first/last child: into the neighbouring branch if that one has children, otherwise out next to the parent. It never turns a plain step into a branch and never leaves a zoomed branch.

## Launch page (built, Nov 2026)
`site/` is a single static page to introduce Dynadoro: the core idea, the two modes, outlining, the timer and menu bar, sound, keys, and an honest "build it from source" section. Its demo is a live, editable ledger (a small copy of the parser and answers in `site/demo.js`), not screenshots. No external requests or trackers. Not hosted anywhere yet; where and whether to publish it is the owner's call.

## Try it in the browser (built, Dec 2026)
The owner asked for "a web version of the app … where data is stored in local storage so that the user can actually experience the app before downloading." The site serves the whole app at `/app/` (the same `web/` code, copied in at deploy), with the sample plan and project on first visit. The hero leads with *Try it in your browser* next to *Get it for Mac*; the app's header says pages stay in this browser and links back to the Mac app. Moving to the Mac app is Export all, then Import. No account, no sync, no tracking.

## Updates (built, Nov 2026)
Installed copies check GitHub releases once a day and offer a one-click update that keeps pages and any running timer. Installing is always the user's choice: no silent updates. The check can be turned off, and it is the app's only network request. No Sparkle and no update server: the GitHub release that `release.sh` already makes is the feed. Copies on 2.0 have no updater, so they need one manual reinstall (the install line or `brew upgrade`).

## Pages as Markdown files (built, Dec 2026)
The owner asked: "We should be able to export and import as markdown files (and everything should be saved ideally as markdown files)." Design and rules: `docs/ARCHITECTURE.md`, "Pages on disk". Decisions:
- Each page is a `.md` file in iCloud Drive's `Dynadoro` folder, so pages sync to the owner's other Macs (owner's call, Dec 2026); `~/Documents/Dynadoro/` when iCloud Drive is off. Pages from 2.2 move there on first launch, and a folder still called `Tempo` (the app's name until 2.7) is renamed to `Dynadoro`. Settings → Pages shows the folder, opens it in Finder, and can move it. The files are the source of truth for pages; `state.json` keeps settings, the running timer and a safety copy of the pages.
- The file name is the page name; renaming either renames the other. What isn't text (id, kind, logged pomodoros, folds, zoom, created) goes in YAML front matter.
- The body is written as a Markdown list (tasks as `- [ ]`/`- [x]` checkboxes) so it reads well in any Markdown app, and it round-trips exactly. `#` comments stay comments in files Dynadoro wrote; in other Markdown files headings become parents.
- Edits made elsewhere show up live. If someone edits a page in another app while you're typing in it, your version stays and theirs becomes a separate page, "Name (edited elsewhere)": nothing is overwritten.
- Deleting a page moves its file to the Trash. Before Dynadoro first rewrites a Markdown file it didn't write, it keeps the original in `~/Library/Application Support/Tempo/originals/`.
- File menu: Import Markdown… (⌘O, or drop files on the window), Export Page as Markdown… (⇧⌘E), Export All Pages…, Show Pages in Finder.

## Editor feel (built, Dec 2026)
- **Type is a setting** (Settings → Type): Mono (JetBrains Mono, the font Rex draws with; the default), Allo (allo.joshpuckett.me, with weight and roundness sliders) and System (SF), plus weight. All fonts are bundled in `web/fonts/` with their OFL licences; nothing is fetched.
- **The caret is drawn**, Rex-style: a block over the character by default (Ghostty's default, which Rex uses), with the letter shown in the background colour; Settings → Type → Cursor also offers hollow, bar and underline (owner's call). Solid while typing, blinking calmly once you pause. The native caret returns only while composing (IME, dictation).
- **Indentation has a fixed width**: one level is about 1.6× the text size in every font (the editor shows leading spaces as tabs; the page still stores two spaces per level).
- **Zoom**: ⌘+ / ⌘- / ⌘0 and View → Zoom In / Zoom Out / Actual Size zoom the main window (75%–180%, remembered). The menu bar panel and the mini timer stay at 100%. In a browser, the browser's own zoom does it. (A separate text-size setting was cut in the Dec 2026 review: it was a second knob for the same thing; the owner confirmed again in Dec 2026 not to bring it back.)
- **Theme** (Settings → Theme, Dec 2026): System, Light, Dark. Dark stays the default. Light is warm paper (`#faf7f2`), not stark white; accent fills stay bright and accent *text* uses darker inks so it reads on paper. System follows macOS live.
- **Line spacing** (Compact / Regular / Airy: 0.86×, 1×, 1.18× the line height) and **letter spacing** (−0.04em to +0.10em) under Settings → Type, so the page can be tuned "until it feels like yours" (owner's words).

## Writing feels like Dynalist (Dec 2026)
The owner: "Keyboard functionality while editing. This really feels broken … when I do cmd + left it goes to the start of the line instead of the start of the bullet", "The lines wrap and make a mess, we need to maintain indentation", and "Linked stuff still shows as `[[linked]]`". All three came from the page being a transparent textarea over a coloured copy. The page itself is now editable (one line per row, indentation as a margin), and Dynadoro makes every edit. Studied against Dynalist (`docs/handoff/08-editor.REPORT.md`). Decisions:
- **Wrapped lines hang under their own text** at every depth, in every font and editor (the menu bar panel included).
- **⌘← / Home go to where the words start**: after the indentation and after a `✓ ` (again: before the `✓`). ⌘→ / End go to the end. On a wrapped line's later rows they go to that row's start and end, as everywhere on the Mac (Dynalist does the same). The caret can't sit inside indentation.
- **Backspace at the start of a line joins it to the line above straight away**, at any depth, as in Dynalist (owner's call, Dec 2026; the first build stepped it out a level first). ⇧Tab outdents. A second ⌘← on a wrapped line's later row goes to where the line's words start; a second ⌘→ to its end. On an empty line it removes it and lands at the end of the line above. Delete at the end joins the next line.
- **Enter at the very start** opens a line above and keeps the caret on your text (Dynalist moves the caret to the new empty line).
- **Undo is Dynadoro's own**: a run of typing is one step, each structural edit (Tab, Enter, a move, a check) is its own step, so Tab then ⇧Tab undoes one at a time in Safari too. ⌘⇧Z redoes. An edit arriving from another app or the other view starts the history afresh, so ⌘Z never undoes someone else's change.
- **Links show as their label** and open with a click (see "Tags and links").
- Kept from before: ⌥⇧↑/↓ moves lines (Dynalist uses ⌘↑/↓, which on the Mac is the start and end of the page, so Dynadoro keeps them), ⌘↵ starts, ⌘⇧↵ checks, ⌘. zooms, ⌘⇧. / Esc go back up (⌘[ is Back, see "Back and forward").

## Tags and links (built, Dec 2026)
The owner asked for "tags that nest" (`#work/clients` sits under `#work`, ready to browse) and "wiki links … exactly like Dynalist, so notes become a web you can walk through". This reverses the earlier "Not doing: links, tags" line in `docs/OUTLINE.md`. Decisions (owner's picks where noted):
- **`#word` is a tag anywhere in a line** (owner's pick); the line stays a task or note. A `#` before a space, digit or another `#` is still a comment, which matches Markdown headings. `Issue #12` isn't a tag. A task's name in the timer and dock drops its tags; the text and the line's key keep them.
- **Browse both ways** (owner: "both"): the sidebar lists every tag, nested by `/` with counts; clicking one shows every tagged line across pages (sub-tags as chips), and clicking a line opens its page filtered to that tag with the line glowing. In the text, ⌘-click a tag (or the chip under the caret) filters the page: tagged lines, what they sit under and what's under them stay lit, the rest dims. A bar above the page offers *Every page* and *Show everything*; Esc clears it. Filtering is view state for the session, never saved. A parent tag covers its children.
- **`[[Page]]` links a page, `[[Page › Line]]` a line in it, `[[Line]]` a line on the same page** (owner's pick: pages and lines). Names match ignoring case, tags and spacing. Opening a line link zooms into it, like following a Dynalist item link. A link to a page that doesn't exist is drawn dashed and makes the page when opened (as a project, or a plan if the link is in a plan).
- **Web links**: bare addresses and `[label](https://…)`; ⌘-click opens them in the browser.
- **Opening**: a link shows as its label (`[[Launch]]` reads *Launch*, `[docs](https://…)` reads *docs*) and a plain click opens it, as in Dynalist. Put the caret in it (arrow in, or click just beside it) and its brackets come back so you can edit it; there a click edits and ⌘-click opens. Tags open with ⌘-click or the chip that appears under the caret inside a link or tag. (Dec 2026; before, links showed their brackets and only ⌘-click opened them.)
- **Typing `[[`** suggests pages and lines (Enter/Tab picks, Esc closes) and offers *New page "…"*; it inserts the shortest text that still finds the line. **Typing `#`** suggests tags in use, then the starter tags not used yet (below).
- **Backlinks**: under each page, *Linked from N places* lists lines on other pages that link to it or into it.
- Files stay plain Markdown: `[[…]]` and `#tags` are what Obsidian and others use too.

Not done yet: renaming a page doesn't rewrite links to it (they turn dashed); tags in the menu bar panel only filter (the tag list is in the main window). Search is below.

### Starter tags (Dec 2026)
The owner: "we should have a predefined list to start off with so that the user knows these are available." Five tags. They show what tags are *for* when you're planning focused work, without becoming a taxonomy. Each one answers a question you ask when choosing the next block:
- **`#essential`**: must happen, even if the day goes sideways. The owner already uses it, and it's the first step toward "priority assignment". It answers *what can't slip?*
- **`#quick`**: under a pomodoro, good for low-energy moments. It answers *I have 15 minutes and no energy, what fits?* It turns a slump into a small win instead of scrolling.
- **`#deep`**: needs a long, unbroken block. It answers *what deserves my best hours?* That's the counterpart of `#quick`, and the reason Dynadoro exists.
- **`#waiting`**: stuck on someone else. Naming it gets it out of your head (the Zeigarnik itch) without deleting it, and the tag view becomes a list of people to nudge.
- **`#someday`**: not now, not forgotten. It's permission to park an idea, which keeps today's list honest.

Left out: `#idea` (a note line already is one, and it overlaps `#someday`), `#urgent` (overlaps `#essential`, and urgency is better written as a time in a plan), people or contexts (personal, not starter material).

Where you meet them:
- **Typing `#`**: tags you use come first (names that start with what you typed, then names that contain it), then the starter tags you haven't used yet, each with its one-line hint.
- **The sidebar**: under Tags, the unused starter tags are listed faintly with a count of 0, after the ones in use. Clicking one opens its tag view, which shows the hint and *Add #deep to any line…*. **Hide** next to the heading, or Settings → Tags → *Show unused tags in the sidebar*, puts them away. A used starter tag is listed like any other tag, never twice. We chose an explicit Hide over "hide after N uses": it's predictable, and five faint rows cost little.
- **The `?` guide**: a row names the set in colour.
- **Colour**: each starter tag has a quiet ink (rose, lime, indigo, sand, stone; violet stays the default for every other tag), with darker inks on the light theme. Nested tags take their parent's colour (`#deep/writing` is indigo). Colour is the only change, so widths don't move.
- **Settings → Tags**: rename, recolour (click the dot), edit the hint, remove, add, *Reset to the starter set*. Stored as `settings.tags` (default in `DEFAULT_SETTINGS`). Renaming a tag there doesn't rewrite pages; the dialog says so.

Starter tags have no hidden behaviour: they filter, nest and list exactly like any tag. Open question for the owner: should `#essential` lines sort first in a page filter or the tag view, or get a mark in the dock?

## Search (built, Dec 2026)
The owner: "We should also add a search for the app … think about the different use cases and build it with the user's psychology in mind." What people come to search for, and what each needs:
- **"Where on this page was that?"** (a long project, a busy day). Needs: stay on the page, keep your bearings. **⌘F** opens a bar above the page; as you type, the page shows **only the lines that match and the lines they sit under**, like Dynalist (owner's call, Dec 2026: the first build dimmed the rest instead). The parents are quieter context; a parent whose other children are hidden shows a folded bullet. Folds are ignored while searching and left as they were. With no match on the page it stays whole and dimmed, so there's never an empty page. You can edit right there: hidden lines stay attached to the line above them, as with folding, and a line you're typing in doesn't vanish when it stops matching. The current match is solid amber, the others a soft wash. **↵ / ↓ / ⌘G** go to the next match (⇧↵ / ↑ / ⇧⌘G back), leaving a zoom to show it; "2 of 5" says where you are. Typing jumps to the first match from where your caret was, not from the top.
- **"I wrote that somewhere."** Needs: no dead end. When nothing matches here but something does elsewhere, *Every page* lights up with its count. **⌘F again** (or **⌥⌘F**, or the toggle) lists every page's matches, grouped by page, most recently edited first, each with its path in the outline. Page names that match come first. ↑↓ choose, ↵ opens: the page opens still searched (filtered to its matches) with the caret right after the word. Clicking a page's heading opens it filtered.
- **"Take me to that page."** Before you type, the every-page list shows the eight pages you edited last, with when ("edited 2h ago"), so it doubles as a switcher beyond ⌘1–9.
- **"Found it, now do it."** Searching is a detour from doing. **Esc** puts the caret at the match you were on (or back where you were if you didn't move), and **⌥⌘↵** starts the step you found, from the bar or the list, the same key as "start this line".
- **Forgiving matching, nothing to learn:** words in any order, case and accents ignored (`cafe` finds *Café*), and a word can come from a line above in the outline (`launch copy` finds *Write the copy* under *Launch*; at least one word has to be on the line itself, so a parent's name doesn't match its whole subtree). `#tag` matches a tag and its nested tags, by its start so results don't vanish mid-word. `"two words"` keeps words together. A selected word (one line, short) or the page's tag filter is carried into the search when it opens.
- Done lines are found too (dimmed in the list): "did I already do that?" is a real question.
- Entry points: ⌘F, Edit → Find (Find…, Search Every Page…, Find Next, Find Previous), the magnifier in the window's top bar, and a line in the `?` guide. ⇧⌘F stays Focus mode (decided earlier), which is why every-page is ⌘F twice or ⌥⌘F rather than the usual ⇧⌘F.
- Search is view state for the session, never saved, and never changes the text. It is in the main window only; the menu bar panel has no search (it's for glancing and quick edits).

## Hide done (built, Dec 2026)
The owner: "One feature we should adopt from Dynalist is the show/hide completed feature."
- **⇧⌘H**, the **View menu** (the sliders at the top right of the window), View → Hide Done in the Mac menu bar (ticked while on), or Settings → Page → *Hide done lines*. Off by default. One switch for every page and both windows (saved in settings as `hideDone`), like Dynalist's, because "I only want to see what's left" is a mood, not a property of one page. ⌘H was taken by Hide Dynadoro.
- **What leaves:** what the page shows as done: a checked line (and everything under it), and a branch with nothing left open. A project parent with spare pomodoros isn't done, so it stays, and its bullet shows that its lines are hidden. A step at its estimate but unchecked (`done?`) stays too.
- **It never feels like losing work.** Under the page, *5 done, hidden · Show* says how many and gets them back. A page where everything is done shows everything rather than an empty page. A line you check off stays for a moment (its ✓, and a win's flash and sparks, are seen), then goes; if you're mid-word on it, it waits until you pause. A done line you jump to (a tag, a link, a backlink) stays shown.
- Hidden lines behave like folded ones: they ride with the visible line above, so typing, Enter and deleting around them never lose them (a new line typed after a line goes after its hidden done lines). Enter on a parent whose steps are all hidden makes a new step. Search ignores it, as it ignores folds (done lines are worth finding). Totals, the dock and `?` answers don't change: it's only what you see.

## The View menu and a Settings page (built, Dec 2026)
The owner: the sliders button at the top right should hold the hide-done switch, "and this can be the place where any future controls related to the page in view can come"; Settings should be "its own page", with its button "fixed to the sidebar".
- **View menu** (the sliders, top right): switches for how the page in front of you is shown, each with its key: *Hide done lines* (⇧⌘H, says how many are hidden on this page) and *Focus mode* (⇧⌘F). The button is lit while any of them is on. Esc or a click elsewhere closes it; ↑↓ move between items. It's for view state only, never what the page says. New page-view controls go here (`VIEW_ITEMS` in `web/app.js`).
- **Settings is a page** in the main window, not a dialog: it takes the page's place (like a tag view), the sidebar stays. ⌘, (again to go back), Done, Esc, or picking anything in the sidebar returns to your page. The *Page* group (Hide done) comes first.
- **The Settings button sits at the foot of the sidebar**, pinned however long the list of pages and tags gets; with the sidebar folded into its rail it's a gear at the bottom. The menu bar panel's Settings button opens the window on this page.

## Back and forward (built, Dec 2026)
The owner: "We should have a back option. I notice I want to go back to the previous page I was on." It's about not losing your place: *I was just there, take me back.*
- **A place** is what's in front of you: a page, a part of it you opened (zoom), a tag's list, Settings, the every-page search list, and a page filtered to a tag (owner's call: the filter counts). Folds, a search on the page, hide done and focus mode are *how* you're looking at a place, not places: stepping back through every fold would bury the jump you actually want. Coming back restores the zoom, the scroll and, if the page had focus, the caret where it was.
- **Anything that moves you records a step**: the sidebar, ⌘1–9, a link or backlink, a bullet, ⌘. / ⇧⌘. / breadcrumbs, a tag, a search result, Settings, ⌘T and the panel's Show. A link that opens a page and zooms into a line is one step. Repeats collapse, the history holds 50, a deleted page drops out.
- **Closing Settings, a tag's list, the every-page list or a tag filter (Done, Esc, ⌘,, Show everything) is a step back**, not a new place, so Forward reopens it and Back doesn't bounce you into it again.
- **Keys**: ⌘[ is Back everywhere, typing or not (Safari, Finder, Notes). Forward is **⇧⌘]** (owner confirmed): ⌘] is Finish Block (settled), and ⇧⌘[ / ⇧⌘] is the pair Safari uses for tabs, close to hand and next to Back. ⇧⌘[ also goes back, so a held Shift never surprises. "Up one level" stays on ⇧⌘., Esc, the zoom's own arrow and the breadcrumbs.
- **Buttons**: quiet arrows right of the sidebar button, at the page's left edge; disabled when there's nowhere to go; their tooltips say where ("Back to Launch › … › Copy"). A mouse's back and forward buttons work too. Go → Back / Forward in the Mac menu bar.
- **Two-finger swipe** (owner: try it): in the Mac app, a sideways two-finger swipe goes Back / Forward when System Settings → Trackpad → *Swipe between pages* allows two fingers, as in Safari. It's done natively, not with WebKit's own back gesture (that drives the web view's history with a page snapshot and would fight the editor). Only a gesture that starts clearly sideways is taken; the page never scrolls sideways, so nothing is lost. There's no slide animation yet: it goes when you lift your fingers.
- View state for the session: never saved, never changes the text. Main window only; the menu bar panel has no history.

## Markdown in the editor (built, Dec 2026)
The owner: "let's make it fully markdown compatible": code blocks with copy, dash to bullets and headings, ⌘K for links. Their picks: headings everywhere, marks hidden until the caret is in them, `- ` drawn as a bullet.
- **Every mark stays in the text** (and the file); it's only drawn differently. Like a link's brackets, `**`, `*`, `~~`, `` ` ``, `#` and `>` hide until the caret is in them.
- **Headings**: `# ` to `###### ` at any depth read as headings (bigger, bold). They're still never a step. `//` and `#` before a digit or symbol stay quiet comments; `#word` is still a tag.
- **Inline**: `**bold**` / `__bold__`, `*italic*` / `_italic_`, `~~struck~~`, `` `code` ``. Never inside a link or web address. Titles in the timer, breadcrumbs and notifications drop the marks.
- **Lists**: `- ` / `* ` draw as a bullet, `1. ` as its number. Enter carries the list on (`2. ` after `1. `); Enter on an empty item drops its mark.
- **Checkboxes**: `- [ ] ` is a box you click (or ⌘⇧↵) to tick; `- [x] ` is done like `✓ `. A step can be a checkbox: `- [ ] Write - 20` still runs.
- **Code blocks**: a ``` (or ~~~) fence with an optional language. Typing ``` then Enter closes it for you. Lines inside are code: never steps, tags or links, and they ride under the fence like children. A quiet panel sits behind it with **Copy** at the top right. Only a closed fence makes a block, so typing one never turns the rest of the page into code on the way. In the file it's a real fence (under a line, a list item's fence), so other Markdown apps show it as code.
- `> quote` and `---` rules are drawn too.
- **Keys**: ⌘K makes a link (the selection is the label and the caret goes where the address goes; a selected address becomes the address; in a link, it selects the address). ⌘B bold, ⌘I italic, ⌘E inline code; each takes its mark off again if it's already there.

## Known gaps
- Outlining was tested in Chromium (headless) and the installed app was launched, but the new keys (Tab, Enter, ⌥⇧↑↓, ⌘., ⌘⇧↵) have not been exercised inside the native WKWebView yet.
- Sounds were designed in code; the owner hasn't given feedback on them yet.
- Not yet verified in the native app: waiting for a block to end naturally, the floating mini timer, ⌃⌥Space, ambience, and the save-on-quit flush (added in the Nov 2026 review; compiled, not exercised).
- At narrow widths the "numbers are minutes / pomodoros" label under the title is hidden for space, and the menu bar panel never shows it; the placeholder and the guide still say it.
- The menu bar panel's answer column is narrow, so long answers (`? focus` → "3h 50m of fo…") are cut off. Widening it wraps task names instead, which is worse.
- Signed ad hoc and built for `arm64` only; fine for this Mac, not for distribution (no Developer ID signing or notarisation yet).
