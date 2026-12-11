# Quality of life: the calls, and what to try (Dec 11, 2026)

Five asks, built on `main`. Drag (session 15) and Back (session 16) ran as Rex sessions in their own worktrees, and their reports have the detail. The rest was done here. The app is installed and launches.

Tests: `tests/outline.html` 88/88, `tests/editor.html` 47/47, `tests/markdown.test.mjs` 557/557. Your `state.json` was backed up as `state.backup-2026-12-11-pre-inline-run.json`. The one new setting has a default; a one-time migration moved installs from the first build's default to *Always waits*.

## Follow-up, after your feedback (released as 2.6)
- **A confirmed start is now the default.** Every focus block waits for ⌘↵ at full time; breaks still start on their own. Your install was moved over. *Waits if I'm away* and *Starts on its own* are still in Settings.
- **Starting from a later line leaves the lines above alone.** They aren't in the run: no ✓, no dimming, no "took" time, and they keep their ▶. The run's totals and `? finish` count only from where you started.
- Drag stays within a page.
- What "took times lost" meant: when a plan block finishes, its line shows how long it really took (e.g. ✓ 34m, gold if over). Those times live in the run, so starting the plan again from another line started a new run, and the earlier lines' took times disappeared. The lines above a later start are no longer part of the run, so they don't show a ✓ or a time either way. Lines you checked off now keep their took time across runs and relaunches (saved with the page, as `took:` in its file).

## The calls

**1. Confirmed starts.** A plan still runs itself, but a **focus block that's due while you're away waits for you**: no input on the Mac for 2 minutes. It waits at full time on its line: *ready when you are* · **Start ⌘↵**. Back later, it says *waiting since 2:40*. **Breaks still start on their own**, because resting while you're away is the point of a break. While a block waits there's no chime to an empty room: the menu bar shows ▶ and the notification says it's waiting. Settings → Pomodoro → *The next focus block*: **Always waits** (default since your feedback), **Waits if I'm away**, **Starts on its own**.

**2. Drag to move.** The bullet is the handle, and a grip takes its place on hover for lines without one. A drag moves the line and everything under it. The drop line's left edge shows the depth it lands at. One ⌘Z undoes it, Esc cancels, and logged pomodoros follow the line. Per your answers to that session, it also works while searching and with a multi-line selection.

**3. Back / Forward.** ⌘[ goes back, ⇧⌘] goes forward. There are arrows in the top bar, a Go menu, and the mouse's side buttons work. Two-finger swipe follows the system setting. A *place* is a page, a zoom, a tag list, a filtered page, Settings or the every-page search. Folds and focus mode aren't places. You come back to the same scroll and caret. "Up a level" moved to ⇧⌘., Esc and the breadcrumbs.

**4. Start where you are.** **⌘↵ follows the caret.** Caret on a step starts that step (in a plan, the blocks above are left alone). On a note, it starts the step the note is under. On a parent, it starts that branch. On a blank or done line, it starts the next step below. With no caret on the page, it starts from the top as before. On the run's own line it carries on: resume, start a waiting block, or spend won time. A caret Tempo placed itself, like the window opening at the end of the page, doesn't count, so opening the app and pressing ⌘↵ never starts your last line by surprise. If a block is running, ⌘↵ on another step asks for a second press. The full scenario table is in `docs/PRODUCT.md`, "Starting where you are".

**5. No timer at the bottom.** **The run lives on its line.** Hover the running line, or put the caret on it, and its controls slide out beside the countdown: End, restart, +5, ✓ done, finish block, pause. Paused, play stays out. Between blocks, *Start* sits on the step that's next, and a break counts down on the step it leads to. Other pieces moved:
- The page total and **▶ Start** now sit under the title.
- A finished plan's summary is the last thing on the page.
- When the running line is out of sight (another page, scrolled away, Settings), a **chip in the top bar** shows it. Click it or press ⌘T to go back.
- The roll-on "take 8 min off" note is a toast.
- The menu bar panel keeps its card ("or from the menu bar"), and the mini timer is unchanged.

## Please try
1. Start your day plan, leave the Mac for over 2 minutes until a focus block is due, and come back. It should be waiting with Start ⌘↵, and a break before it should have run. Try "Always waits" too.
2. Put the caret on the third line of a plan and press ⌘↵. Then try a note line, a parent, and a blank line. Open the app fresh and press ⌘↵: it should start from the top.
3. With a block running, hover its line and use pause, +5, ✓ and End. Switch pages and check that the top-bar chip appears; click it.
4. Drag a parent by its bullet into another branch, then press ⌘Z. Drag a top-level line by the hover grip.
5. ⌘[ and ⇧⌘] across pages, zooms and Settings. Try a two-finger swipe and your mouse's side buttons. These native gestures are untested.

## Open questions
- Is 2 minutes right for "away"? (`AWAY_MS` in `web/app.js`.)
- Should a held block also nudge you when you come back, with a soft sound on your first keypress?
- Drag: within a page only (your call).
