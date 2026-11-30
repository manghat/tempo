# Session 2 report: full review

## What I checked

- **Every screen in Chromium (headless Chrome; the shared Playwright browser was locked by another session).** I used a seeded state with a nested plan, a nested project, notes, a link, checked lines, comments and every `?` question.
  - Main window at 1240px and 560px: sidebar, ledger, dock, guide, settings, a new empty project.
  - Timer: running, paused, break, ready, plan done.
  - Edit drawer, the floating mini layout (`body.pip` at 300×340) and the menu bar panel (`?view=pop` at 360px), idle, running and with "Menu bar & sound" open.
- **Timer edge cases, scripted against the real code:**
  - Sleep/relaunch catch-up: 70 minutes, and 10 hours past the end.
  - Deleting the running line, and checking off the running step (mid-plan, last step, while paused).
  - Renaming a running project task.
  - Deleting the running page.
  - A zoomed project run continuing through break and ready screens after zooming out.
- **Migration:** your real `state.v1-backup.json` and `state.backup-…-pre-outline.json` (v2) load with text and progress unchanged. I also loaded a state with an unknown future version.
- **Native bridge (`mac/main.swift`):** read in full (messages, tick and cues, notifications, ambience, the hotkey, the mini timer, quitting).
- **Dead code:** cross-checked every CSS class against the JS and HTML, and every top-level JS name against its uses.
- **Your past requests:** checked against the code, line by line through "Decisions already made", the syntax rules and the outlining decisions in `docs/PRODUCT.md`. All are met.

## Found and fixed

1. **Data loss risk in `migrate()`.** A state file with any version other than 2 or 3 (for example `v: 4` written by a later build, then opened by this one) was treated as v1, and your pages were replaced with the sample text. Anything with a `docs` list is now read as the current shape. Tested with a `v: 4` file: all pages kept.
2. **Deleting the running line in a plan silently "finished" the next block.** The next block inherited the elapsed time. In the test, 40 minutes into a 45-minute step, deleting it ended the 30-minute "About page" instantly and logged it as done. Now the deleted step counts as finished: its real time is logged and the next surviving step starts fresh. Paused runs stay paused.
3. **Checking off the running step (⌘⇧↵)** had the same problem: the next step started with 10 minutes already gone, and nothing was logged. It now behaves like Finish Block. Checking off the last remaining step ends the plan, with the done screen and cue.
4. **A zoomed project run lost its branch on the ready screen.** If you zoomed out mid-run, "Start · next" from the ready screen widened the run to the whole page. The run's scope is now kept, as `docs/OUTLINE.md` promises.
5. **Saving on quit.** Saves are debounced by 150ms, so ⌘Q right after typing could drop the last keystrokes. The Mac app now asks both web views to flush in `applicationShouldTerminate` and writes the returned state itself before quitting.
6. **The guide opened below the fold.** On any page longer than the window, clicking `?` showed nothing visible. It now scrolls into view.
7. **The guide's indentation examples weren't indented.** HTML collapsed the leading spaces, so "indented: a step inside the line above" showed an unindented line. Fixed with `white-space: pre`.
8. **The mini timer showed the breadcrumb instead of the task name** ("Launch the website › Write the copy" with no title). Small windows now drop the breadcrumb and keep the name.
9. **Edit drawer was cramped.** `Hero and pricing - 45` wrapped its number onto a second line under two indents. The drawer is now 440px with a slightly narrower answer column.
10. **Narrow main window clipped the first dot** of a project step with 6 dots. They now fit. With even more dots, the dots clip and the play button and count never do.
11. **Settings number fields:** the browser spinner covered the value. It's hidden now; ↑/↓ still work.
12. **Direction consistency:**
    - The menu bar panel's break ring showed a ☕︎ glyph. The direction is "simple ring mark, no emoji", so it's removed.
    - The timer's page excerpt grew to 4 lines mid-plan. It's now always 3: last done, now, next.
13. **Dead code removed:**
    - CSS: `.panel-art`, `.p-sum`, `.g-body`, the old `<details>` guide rules (`.guide summary…`) and `.pn-ring span`.
    - JS: `highlight()`, `LINE_RE`, the `check`/`checkS` icons, the unused `hint`/`chips` copy, and a no-op expression in `indentOp`.
14. **Docs:**
    - `README.md`: the keys table still listed ⌘1/⌘2 as "Day plan / Project" (from the old two-mode design). It now lists ⌘1…9, ⌘P/⌘T and ⌘], plus the running-step behaviour and correct browser test instructions.
    - `docs/ARCHITECTURE.md`: migration rule, save flush, `Tempo.flush`, and the running-step and scope behaviour.
    - `docs/PRODUCT.md`: decisions and known gaps.

I backed up your state first: `~/Library/Application Support/Tempo/state.backup-20261130-005816-pre-review.json`. The state shape didn't change.

## Found but left

- **Long answers in the menu bar panel get cut off** (`? focus` → "3h 50m of fo…"). I tried a wider answer column, but then names like "Competitive research - 3" wrap, which is worse. Reverted.
- **The "numbers are minutes / pomodoros" label is hidden at narrow widths and absent in the menu bar panel.** It's hidden for space; the placeholder and the guide still say it. It needs a design call, not a quick fix.
- **A step with indented notes gets a fold bullet**, so a flat page with notes (like the sample plan) isn't bullet-free as `PRODUCT.md` implied. It's harmless and folding notes is useful, so I documented it instead.
- **Ambiguous edge cases:** if a multi-line paste replaces the running line and the line count changes, Tempo can't tell that from a deletion. The step is then treated as finished. Per-keystroke renames and single-line pastes are tracked correctly.
- **"All done ✦" on the dock button** keeps its ✦. It's a typographic mark, not an emoji. Remove it if you read it as decoration.
- **Known gaps from session 1:** textarea wrapping to the left edge, and ⌥⇧↑↓ not crossing parents. Both are unchanged and documented.

## Couldn't verify

- **Inside the native app** I only launched it and looked at its window, captured by id: it opened with your paused "Test" timer and all three pages intact, and `state.json` text and progress match the backup. I didn't type into it, to keep your data untouched. Not exercised natively:
  - the new quit flush
  - outline keys in WKWebView
  - a block ending naturally, with its notification and sound
  - the mini timer window
  - ⌃⌥Space
  - ambience
- **Real notification banners and sounds.** Everything was in a headless browser, so audio and banners were never observed.

## Build

`./build.sh --install` succeeded (no errors from `swiftc`). `diff -rq web ~/Applications/Tempo.app/Contents/Resources/web` shows no differences. Tempo is running from `~/Applications`.
