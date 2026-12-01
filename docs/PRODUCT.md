# Tempo — product direction

## What it's for
Two jobs, one surface:
1. **Day plan.** "Work on proposal - 20 / break (call mom) - 5 / …" becomes a schedule that runs itself, block after block.
2. **Project.** "Competitive research - 3 / MVP scoping - 4 / …" is a breakdown in pomodoros, filled in over days, so the owner learns to estimate and allocate time better.

The owner cares most about: beautiful, extremely intuitive, minimal, flexible. Runs primarily on their Mac.

## The direction: a page you write on (Numi-style ledger)
Chosen by the owner after comparing three prototypes (`prototypes/index.html`: A Ledger, B Timeline, C Ghost text). Decision: **A as the main window, plus C's inline `?` questions.**

- The text fills the window. Each line's meaning is shown on the same line, right-aligned: start time + duration (plan), dots + count (project), live countdown on the running line, which also fills up behind the text.
- **Notes anywhere.** Any line that isn't a task is just text: details, links (⌘-click opens), ideas. Lines indented under a task are that task's notes and follow it into the timer.
- **Questions.** A line starting with `?` is answered on the right. Plan: finish, left, focus, breaks, next. Project: left, days, done, next.
- A bottom dock holds the running timer chip, a one-line summary and the one action that matters.
- Every editor (main window, timer's edit drawer, menu bar panel) is the same ledger component; compact variants only change density.

## Syntax rules (settled)
- A task needs a separator (`Task - 20`, `Task: 20`) **or** an explicit unit (`Task 20m`). So "read chapter 5" stays a note.
- Plan: number = minutes; `h` hours, `p` pomodoros. Words like break/lunch/walk/coffee make a rest block.
- Project: number = pomodoros, not minutes; `90m`/`2h` get converted and rounded.
- `(note)` in brackets adds detail to a task; `#` starts a comment.
- **Indentation is structure** (see `docs/OUTLINE.md`). A line belongs to the nearest less-indented line above it. A task with tasks under it is a *branch*: it adds up its steps, and its own number (if any) becomes a budget shown in gold when the steps exceed it. Steps run; branches don't.
- `✓ ` (or `[x] `) at the start of a line checks it off. ⌘⇧↵ toggles it.
- The two modes intentionally differ in what the number means; the UI says so under the title ("numbers are minutes" / "numbers are pomodoros") and in the `?` guide.

## Decisions already made
- **"+" next to a task's dots plans one more pomodoro** (raises the estimate in the text). Clicking a dot logs/unlogs a pomodoro. Trade-off accepted: raising the estimate hides the gold "over estimate" signal for that task.
- Edits to a running plan apply after ~1.2s of no typing (so "30"→"45" never passes through "4"). Renaming a task keeps its logged pomodoros. Checking off or deleting the running step finishes it (time logged, next step starts fresh).
- Multiple plans and projects live in a sidebar; switching never stops a running timer.
- Menu bar: click or ⌃⌥Space opens a panel with the run card and a compact ledger; display styles (Clock, Minutes, Pie, Bar, Dots, Moon, Words, Hidden) and ambience are folded under "Menu bar & sound".
- Sound: four synthesised packs (bowl, kalimba, glass, tide). Entering focus falls and settles; leaving rises and opens. Ambience fades in after a focus block starts and thins out in its last 10s. Soft heads-up one minute before a block ends.
- Timer view stays calm: ring, title, the task's notes, and a 3-line excerpt of the page. Panels use a simple ring mark, no emoji. The mini timer keeps the task's name and drops the breadcrumb.

## Outlining (built, Nov 2026)
Dynalist-style depth inside the same ledger. Full design and the psychology behind it: `docs/OUTLINE.md`. Decisions:
- The text stays the source of truth; folding and zoom are view state (`doc.folded`, `doc.zoom`) shared by every editor of a page.
- Parents add up their children unless they have their own number, which becomes a budget, never an override.
- The timer walks steps depth first. Zoomed in, Start runs only that branch (`run.scope`); zoomed into a single step, it runs that step.
- Bullets: once a page has any nesting, every line gets a bullet where its text starts (Dynalist), so depth is unmistakable; a page with no nesting has none and looks as before. Top-level `?` questions stay bare. (Dec 2026: this replaced "bullets only on parents" at the owner's request.)
- **Clicking a bullet opens that line as its own page** (zoom), like a link in Dynalist: breadcrumbs above, the line itself as an editable heading with its total. ⌘. does the same from the keyboard. ⌘[, ⌘⇧., Esc (when not typing), the back arrow or the breadcrumbs go back up. Zooming slides in from the right, going back from the left (0.24s). Folding moved to a small chevron that appears to the left of a parent's bullet on hover (⌥-click on a bullet also folds).
- Tab still types ` - ` after a bare name (decided earlier); Tab again turns it into an indent; ⌥Tab always indents. ⌘] stays Finish Block.
- Nudges: `split` on steps over ~4 pomodoros, `first step?` on a goal with nothing runnable under it, the next step's play button always visible, a branch glows and gets its own message when its last step finishes.
- Plans log how long each block really took; done lines and the done screen show it (gold when over). Questions indented under a branch answer for that branch.

## Launch page (built, Nov 2026)
`site/` is a single static page to introduce Tempo: the core idea, the two modes, outlining, the timer and menu bar, sound, keys, and an honest "build it from source" section. Its demo is a live, editable ledger (a small copy of the parser and answers in `site/demo.js`), not screenshots. No external requests or trackers. Not hosted anywhere yet; where and whether to publish it is the owner's call.

## Updates (built, Nov 2026)
Installed copies check GitHub releases once a day and offer a one-click update that keeps pages and any running timer. Installing is always the user's choice: no silent updates. The check can be turned off, and it is the app's only network request. No Sparkle and no update server: the GitHub release that `release.sh` already makes is the feed. Copies on 2.0 have no updater, so they need one manual reinstall (the install line or `brew upgrade`).

## Editor feel (built, Dec 2026)
- **Type is a setting** (Settings → Type): Mono (JetBrains Mono, the font Rex draws with; the default), Allo (allo.joshpuckett.me, with weight and roundness sliders) and System (SF). Plus text size (Small / Default / Large / Larger) and weight. All fonts are bundled in `web/fonts/` with their OFL licences; nothing is fetched.
- **The caret is drawn**, Rex-style: a 2px bar about as tall as the letters, not the full 36px line, solid while typing and blinking calmly once you pause. The native caret returns only while composing (IME, dictation).
- **Indentation has a fixed width**: one level is about 1.6× the text size in every font (the editor shows leading spaces as tabs; the page still stores two spaces per level).
- **Zoom**: ⌘+ / ⌘- / ⌘0 and View → Zoom In / Zoom Out / Actual Size zoom the main window (75%–180%, remembered). The menu bar panel and the mini timer stay at 100%. In a browser, the browser's own zoom does it.

## Known gaps
- Outlining was tested in Chromium (headless) and the installed app was launched, but the new keys (Tab, Enter, ⌥⇧↑↓, ⌘., ⌘⇧↵) have not been exercised inside the native WKWebView yet.
- Wrapped lines in narrow editors wrap to the left edge, not under their indent (a textarea limit; still true after the Dec 2026 editor pass).
- Sounds were designed in code; the owner hasn't given feedback on them yet.
- Not yet verified in the native app: waiting for a block to end naturally, the floating mini timer, ⌃⌥Space, ambience, and the save-on-quit flush (added in the Nov 2026 review; compiled, not exercised).
- At narrow widths the "numbers are minutes / pomodoros" label under the title is hidden for space, and the menu bar panel never shows it; the placeholder and the guide still say it.
- The menu bar panel's answer column is narrow, so long answers (`? focus` → "3h 50m of fo…") are cut off. Widening it wraps task names instead, which is worse.
- A step with indented notes makes the page "outlined", so every line on it gets a bullet.
- In Safari/WKWebView, ⌘Z after Tab then ⇧Tab undoes both (WebKit groups back-to-back edits into one undo step). One structural edit at a time undoes on its own.
- Signed ad hoc and built for `arm64` only; fine for this Mac, not for distribution (no Developer ID signing or notarisation yet).
