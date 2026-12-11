# Dynadoro

A macOS timer you drive with plain text. Write your day or your project like a note; Dynadoro answers each line on the right and runs the timer, block after block.

```
Write the proposal - 45                 10:00 am   45m
  reuse last quarter's outline
break (walk) - 10                       10:45 am   10m
Design review: 30                       10:55 am   30m
Ship pricing - 1.5h                     11:25 am  1h 30m

? finish                          if you start now, 12:55 pm
```

## Install

Free and open source (MIT). Any Mac on macOS 13 or later, Apple silicon or Intel.

```bash
curl -fsSL https://dynadoro.app/install.sh | bash      # one line
brew install --cask manghat/dynadoro/dynadoro        # or Homebrew
```

Or download [Dynadoro.zip](https://github.com/manghat/dynadoro/releases/latest/download/Dynadoro.zip) from the latest release. Dynadoro isn't notarised by Apple, so the first time you open a hand-downloaded copy macOS says it can't check it: open System Settings, then Privacy & Security, and click Open Anyway. The two commands above don't hit that.

### Updates

Dynadoro looks for a new release once a day and, when there is one, says so in the sidebar, in Settings → Updates and with one notification. Click Update: it downloads the new version, checks it, saves your pages, swaps itself and reopens. A running timer carries over. **Dynadoro → Check for Updates…** checks right away, and the daily check can be turned off in Settings. If Dynadoro can't write to its own folder, Update opens the release page instead. Homebrew users can also run `brew upgrade --cask dynadoro`.

### Build from source

Needs the Xcode Command Line Tools (`xcode-select --install`). Nothing else.

```bash
./build.sh              # builds dist/Dynadoro.app (Apple silicon)
./build.sh --install    # also copies it to ~/Applications and opens it
./build.sh --universal  # Apple silicon + Intel
```

### Releasing

Bump `CFBundleShortVersionString` and `CFBundleVersion` in `mac/Info.plist`, then run `./release.sh "what changed"`. It builds a universal app, publishes `Dynadoro.zip` as a GitHub release (plus `Tempo.zip`, the same app for copies from before the rename) and updates the Homebrew tap (`manghat/homebrew-dynadoro`). `site/install.sh` always fetches the latest release, and installed copies (2.1 and later) find it within a day and offer to update. The notes you pass become the release page that the app's "What's new" link opens.

Releases are signed. `release.sh` signs both zips with the key at `~/.config/tempo/update-signing.key` (see `mac/update-key.swift`), and Dynadoro 2.5 and later install only updates carrying that signature. Keep a copy of the key somewhere safe: without it, installed copies can't be updated.

**Your pages** are Markdown files, one per page, in iCloud Drive's `Dynadoro` folder, so they sync between your Macs (`~/Documents/Dynadoro/` if iCloud Drive is off; Settings → Pages can move them). Open them in any editor or sync them with any service; edits made elsewhere show up in Dynadoro straight away. Settings and the running timer live in `~/Library/Application Support/Tempo/state.json`, which also keeps a safety copy of your pages. No account, no tracking. The only network request is the daily update check: a plain request to GitHub's releases API that carries nothing about you or your pages. You can turn it off in Settings.

Dynadoro was called Tempo until 2.7. Updating from Tempo renames the app and moves a pages folder called `Tempo` (in iCloud Drive or `~/Documents`) to `Dynadoro`; settings stay in `~/Library/Application Support/Tempo`.

## What's in it

- **A page you write on, like a notepad.** Dynadoro answers each line on the right: start times and durations for a day plan, dots and counts for a project, a live countdown on the line that's running, which also fills up behind the text. Any line without a time is a note, so keep links, details and ideas between tasks (click a link to open it).
- **Two modes.** A *day plan* runs blocks back to back with live start and end times. A *project* is a breakdown in pomodoros that you fill in over days. The title says which: "numbers are minutes" or "numbers are pomodoros".
- **Go deeper by indenting.** Indent a line under another to break it into steps. Parents add up their steps. A parent's own number is its estimate: it counts in full until the steps add up to more (the extra shows in gold), and the part not split into steps yet shows as *spare*. Click a bullet (or ⌘.) to open a line as its own page so only it exists, and Start runs just that branch; the arrow beside a bullet folds. Big steps get a `split` nudge; a branch glows when its last step is done. See `docs/OUTLINE.md`.
- **Ask questions inline.** Start a line with `?`. Day plans: `? finish`, `? left`, `? focus`, `? breaks`, `? next`, `? wins`. Projects: `? left`, `? days`, `? done`, `? next`, `? wins`. Indented under a branch, a question answers for that branch.
- **Tags that nest.** Type `#work/clients` and the tag sits under `#work`. The sidebar lists every tag with counts; click one for every line that has it, on every page. ⌘-click a tag in the text to show only those lines (Esc shows everything). Typing `#` suggests tags you use, then a starter set to begin with: `#essential`, `#quick`, `#deep`, `#waiting` and `#someday`, each in its own quiet colour (Settings → Tags renames, recolours, adds or removes them). `# later`, with a space, is still a comment.
- **Wiki links.** `[[Launch]]` links to a page, `[[Launch › Pricing]]` to a line in it (it opens zoomed into that line), and `[[Pricing]]` to a line on the same page. Type `[[` for suggestions. A link to a page that doesn't exist yet is dashed and makes the page when you open it. `[label](https://…)` links to the web. Under each page, *Linked from* lists the lines elsewhere that point to it.
- **Light or dark, and type you tune.** Settings → Theme: System, Light (warm paper) or Dark. Settings → Type: Mono, Allo or System, weight, cursor style, line spacing and letter spacing.
- **Plans and projects, as many as you like.** The sidebar keeps each one with its progress. Switch any time; a running timer keeps going.
- **The page is the timer.** Start with ⌘↵ and keep typing: the running line counts down and fills, and the bar along the bottom shows the time with pause and skip (+5, restart and End on hover). Between blocks the bar asks what's next. ⇧⌘F (focus mode) dims everything but the step you're on. Every control has a key, listed below and in the Timer menu.
- **Edit while it runs.** Changes settle for a second, then the running timer adopts them. Renaming a task keeps its logged pomodoros. Checking off (or deleting) the step that's running counts as finishing it: its time is logged and the next step starts fresh.
- **Honest estimates.** Plans log how long each block really took; the done screen says *Planned 2h · took 2h 10m*. Projects show `4/3` in gold when a step goes over. Gold, never red.
- **Menu bar.** The countdown sits in the menu bar in one of eight styles: Clock, Minutes, Pie, Bar, Dots, Moon, Words ("half left"), or Hidden. Click it or press ⌃⌥Space for a panel with the running block, pause and skip, and the same page to type on.
- **Pages are Markdown files.** Each page is a `.md` file: tasks become checkboxes (`- [ ] Write - 20`), notes become list items, and logged pomodoros and folds sit in a small front matter block at the top. Check a box in another app and it's checked in Dynadoro. File → Import Markdown… (⌘O) or dropping files on the window adds them as pages; File → Export Page as Markdown… (⇧⌘E) and Export All Pages… share them. In a browser, pages stay in the browser and export downloads them.
- **Search.** ⌘F finds on the page you're on: the page shows only the lines that match and what they sit under, like Dynalist, ↵ walks them, Esc puts the caret there and ⌥⌘↵ starts what you found. ⌘F again (or ⌥⌘F) looks through every page; before you type it lists the pages you edited last. Words can come in any order, accents and case don't matter, and `#tag` works too.
- **Mini timer.** ⇧⌘M shrinks the window into a small timer that floats above everything.
- **A sidebar that folds away.** ⌘\ (or the top-left button, or View → Hide Sidebar) folds it into a slim rail of page rings; narrow windows hide it and slide it over the page when you ask.
- **Sound.** Four packs (Singing bowl, Kalimba, Glass, Tide) designed as gestures: entering focus falls and settles, leaving it rises and opens. Optional focus ambience (brown noise, rain, waves) fades in as a focus block starts and thins out over its last seconds. A soft heads-up one minute before a block ends.

## Syntax

| Write | Means |
|---|---|
| `Task - 20`, `Task: 20`, `Task 20m` | A task. It needs a separator (`- : \| = @`) or a unit, so "read chapter 5" stays a note. |
| `20` | Minutes in a plan, pomodoros in a project. |
| `1.5h`, `90m`, `2p` | Hours, minutes, pomodoros. In a project, minutes and hours are converted to pomodoros and rounded. |
| `break (call mom) - 5` | Break, lunch, walk, coffee, nap and similar words make a rest block. |
| `(note)` | Detail that rides along with the task (the dock and mini timer show the task's name). |
| `# comment` | A comment (`#` then a space). Any other line without a number is a note. |
| `#work/clients` | A tag, anywhere in a line. `/` nests it under `#work`. |
| `[[Page]]`, `[[Page › Line]]` | A link to a page, or to a line in it. `[label](https://…)` links to the web. |
| indented line | A step inside the line above. Indented notes under a task are its notes. |
| `✓ Task - 20` or `[x] Task - 20` | Checked off. |
| `? finish` | A question, answered on the right. |

**Day plan**
```
Work on proposal - 20
break (call mom) - 5
Create a new pitch - 30
break (lunch) - 40
```

**Project** (each number is a count of pomodoros; click the dots to log progress)
```
Competitive research - 3
  pricing pages, app store reviews
MVP scoping - 4
```

**Outline**
```
Launch the website - 3h
  Write the copy
    Hero and pricing - 45
    About page - 30
  Build - 2h
  Deploy - 20
```
"Write the copy" adds up to 1h 15m. "Launch the website" adds up to 3h 50m and shows `50m over` in gold, because its steps go over the 3h you first wrote. Had they added up to less, it would show the rest as spare; in a plan only the steps run.

## Outline interactions

| | |
|---|---|
| Enter | New line at the same depth. On an open parent, its first child. On an empty indented line, steps out a level. At the very start of a line, opens a line above and leaves the caret on your text. |
| Backspace at the start of a line | Joins it to the line above, at any depth. An empty line goes, and the caret lands at the end of the line above. |
| Delete at the end of a line | Joins the next line. |
| ⌘← / Home, ⌘→ / End | To where the line's words start (after the indentation and any `✓`; press again for before the `✓`) / to its end. On a wrapped line, to the start or end of that row. Add ⇧ to select. |
| ↑ / ↓ | By visual row, keeping the column, past folded lines. |
| Tab / ⇧Tab | Indent / outdent the line and everything under it. Works on a selection. Tab right after a bare name types ` - ` instead; press Tab again to turn it into an indent. ⌥Tab always indents. |
| ⌥⇧↑ / ⌥⇧↓ | Move the line with its children past the sibling above or below. At the first or last child, it moves out of its parent (or into the neighbouring branch). |
| Click a bullet, or ⌘. | Open that line as its own page: only it is on the page, and Start runs only it. |
| ⌘[, ⌘⇧., Esc, or the breadcrumbs | Back up a level. |
| Chevron beside a bullet (on hover), or ⌥-click | Fold / unfold. |
| ⌘+ / ⌘- / ⌘0 | Zoom the window in / out / back to 100% (also in View). |
| ⌘⇧↵ | Check off / uncheck. |

⌘Z undoes all of these, one step each (a run of typing is one step); ⌘⇧Z redoes. Folding and zoom are view state; they never change the text.

Wrapped lines hang under their own text at every depth. `[[Links]]` and `[label](https://…)` show as their label until the caret is in them; click one to open it (⌘-click opens anything, links and tags alike, even with the caret inside).

## Keys

Every timer key has ⌘, so it works while you type. They're all in the **Timer** menu too.

| | |
|---|---|
| ⌘↵ | Start the plan / next pomodoro (just the zoomed branch when zoomed); between blocks, what the dock offers (start the break, the next pomodoro) |
| ⌥⌘↵ | Start the line the caret is on (a project step gets a pomodoro; a parent runs its steps; in a plan, the plan runs from that block) |
| ⌘P | Pause / resume |
| ⌘D | Done: check off the running step. Finished early, the rest of its time is yours (or the next step starts now: Settings, "When you finish early") |
| ⌘] | Finish block |
| ⌥⌘= | Add 5 minutes |
| ⌥⌘P | End the timer (press twice) |
| ⇧⌘F | Focus mode: everything but the running step, its notes and what it sits under fades back (or click the countdown on the running line) |
| ⌘T | Go to the running line |
| ⇧⌘M | Floating mini timer |
| Space / F | Pause / resume, focus mode (only when you're not typing) |
| ⌘\ or ⌃⌘S | Hide / show the sidebar (View menu) |
| ⌘F | Find on this page; press again for every page (Edit → Find) |
| ⌥⌘F | Search every page |
| ⌘G / ⇧⌘G | Next / previous match (also ↵ / ⇧↵ in the search field) |
| ⌘1…9 | Jump to a plan or project (in sidebar order) |
| ⌘N / ⇧⌘N | New plan / new project |
| ⌃⌥Space | Menu bar panel, from anywhere |
| ⌘, | Settings |

## How it's built

- `web/`: the whole UI (vanilla HTML/CSS/JS, no build step). It also works in a browser: `python3 -m http.server 4190 -d .`, then open `/web/` (main window) and `/web/?view=pop` (menu bar panel). In a browser, state lives in localStorage, not in your Mac app's data.
- `mac/main.swift`: native shell (WKWebView) that adds the menu bar countdown and panel, notifications, sounds, the global hotkey, the mini timer, App Nap prevention and state persistence.
- `mac/make-sounds.mjs`: synthesises every sound into `web/sounds/` (already generated). `mac/make-icon.swift`: the app icon.
- Timers use timestamps, not decrements, so they stay exact through sleep, hidden windows and relaunches.
- `site/`: the launch page (see below).

More: `docs/PRODUCT.md` (direction and decisions), `docs/ARCHITECTURE.md` (how the code fits together), `docs/OUTLINE.md` (outlining design).

## Launch page

`site/` is a single static page with a live, editable ledger demo. No build step, no external requests, no trackers. To view it:

```bash
python3 -m http.server 4217 -d site   # then open http://localhost:4217/
```

`site/demo.js` is a small copy of the app's parser and answer rules (not the app itself), so keep it in step if the syntax changes. `site/sounds/` holds copies of the focus and break cues from `web/sounds/`; `site/icon.png` comes from the app icon.
