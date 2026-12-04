# 11 · Wins: report

Branch `ux/wins`. Everything in the brief is built. Nothing was pushed or merged, and `./build.sh --install` was not run. State shape: one new field, `S.wins`, added in `migrate()`, with no version bump. **The lead should back up the real `state.json` before installing**, as CLAUDE.md asks.

## What happens now

### Finishing early
**Triggers.** All of these check off the *running* line in the text, wherever the caret is, and end up in the same place:
- ⌘⇧↵ on the running line;
- typing `✓`, or an edit made in another app;
- the new ✓ on the run card;
- **⌘D** (Timer → Done), from anywhere in the app.

A check-off made from the card or ⌘D flushes the run sync at once instead of waiting 1.2s.

**The moment:** a mint flash on the line, the ✓ pops, 12 sparks, and the new `win` cue in all four packs. The card's eyebrow says "8 min won · first win today" (second, third… per local day, across pages: `S.wins`).

**Settings → "When you finish early"**: *Keep the time* (default) / *Roll on*. The plan and project behaviour for each is in this table:

| | Plan | Project |
|---|---|---|
| **Keep the time** | The rest of the block becomes its own segment (`run.won`). Later start times don't move. The card says "Write the intro, done. · yours until 6:05 PM" and "Start Reply to Sam now ⌘↵". If it runs out, the next block starts on time. | The pomodoro counts toward the step and keeps running as won time. "Use them on One page pitch ⌘↵" turns the rest into **bonus minutes** on the next step: they don't count as a pomodoro of it, and a break follows. "Break now" takes the break now. Either way the streak is counted once. |
| **Roll on** | The next step starts now, with a ~9s note: "8 min early, so everything moves up. Take 8 min off instead". Taking that makes a *breather* segment. | Bonus minutes on the next step right away, with "Carrying on with X · Break now instead". |

With under a minute left there's no won segment: it just moves on.

**How it shows on the page:**
- Plan done lines: `8m early` in mint, beside the time it really took.
- Project lines: the unused pomodoros as dashed dots, and `1 under` in mint.

**The last minute** of a focus block: the eyebrow reads `1 MIN LEFT · WRAPPING UP?`, the card's ✓ breathes, and `+5 min` appears.

### Time's up is not done
**Plan.** A focus block that ends unchecked asks, above the card, "Time's up on Reply to Sam. Done?" and the line shows an amber `time's up`.
- **Done** checks the line.
- **Not yet** shows "No rush" with **10 more min** (back on that step; the extension is logged with planned 0) or **Later**.
- Later leaves a `done?` chip on the line. Clicking the chip asks again.

**Project.** After the last pomodoro you planned for a step, the break asks "That was the last of the 3 you planned for Competitive research. Is it done?" The answers are Done, **One more pomodoro** (raises the number in the text, via `bumpEstimate`) or Later.

**What doesn't change, and what persists:**
- A step at its estimate but unchecked is never picked as next (`nextTask`). It stays on the page with its `done?` chip.
- Asks live on `S.run.ask`, so they survive a reload. So do won segments.
- Notifications say "Time's up on X."

### `? wins` (also `? saved`, `? early`)
- Plan: `2 done · 8m early`, from the run log.
- Project: `3 done · 1 pomodoro under`.
- Nothing yet: `none yet today` (plan) / `none yet` (project).
- Indented under a branch, it answers for that branch.

It's in the `?` guide for both kinds of page. The guide's key paragraph mentions ⌘D and the setting.

### Where it shows
The dock card, the menu bar panel (with the notes; checked at 360px), the mini timer (✓ button, won eyebrow and title), the menu bar countdown, `timeline()` and notifications.

## Key choice
**⌘D**, Timer → Done. I checked `timerKey()` and every Swift menu, and ⌘D was free. ⌘D is "Duplicate" in many apps, but Tempo has no such command, and the editor doesn't use it.
- I rejected ⌥⌘D because macOS uses it to toggle the Dock.
- ⌘⇧↵ stays as "toggle the caret's line"; it finishes early only when the caret is on the running line.
- The card's ✓ tooltip says `Done  ⌘D` rather than `Done  ⌘⇧↵` as the brief suggested. ⌘D is the key that does what the button does from anywhere.

## Screenshots (`docs/handoff/11-wins/`, WebKit unless noted)
- `plan-won-1240.png`: won segment, `8m early`, `? wins`.
- `plan-roll-1240.png`: roll on, with the "Take 8 min off instead" note.
- `plan-timesup-1240.png`: time's up ask, amber line.
- `plan-lastmin-1240.png`: last minute, ✓ breathing, `+5 min`.
- `project-won-1240.png`: won pomodoro, dashed dot, `1 under`, `1 done · 1 pomodoro under`.
- `project-ask-1240.png`: last planned pomodoro ask.
- `plan-won-560.png`: narrow window.
- `popover-won-360.png`, `popover-ask-360.png`: the menu bar panel.
- `native-main.png`, `native-menubar.png`: the built app in a scratch home, mid won segment. The menu bar item counts down the won time (06:51).

## Tested
- **Playwright e2e**, Chromium and WebKit: 52/52 checks pass in each. The script was in the session scratchpad and isn't in the repo. It covered:
  - finish early via ⌘⇧↵ in the text, the card's ✓ and ⌘D;
  - won time surviving a reload and running out into the next block;
  - Start now / Use them / Break now;
  - roll on in both kinds, and Take N min off → breather → ⌘↵;
  - time's up → Not yet → Later → `done?` chip → ask again → 10 more min → Done;
  - the project ask surviving a reload → One more → Later → chip → Done, with `nextTask` skipping the step;
  - the last minute;
  - 560px with no horizontal overflow;
  - the panel at 360px (won card and ask, no overflow);
  - the mini timer's ✓;
  - no console errors.
- `tests/outline.html` (headless, both engines): 41/41. New cases cover `? wins` in a project, under a branch, and in a plan from the run log, plus the `nextTask` rule.
- `node --check web/app.js`; `node tests/markdown.test.mjs`: 525 pass.
- **Native.** `./build.sh` compiled. The bundle's `app.js` matches `web/app.js`.
  - I launched `dist/Tempo.app` with `CFFIXED_USER_HOME` set to a scratch folder and the state's `folder` inside it. Pages were written there.
  - It was seeded with a state captured mid won segment. The menu bar and main window showed the won segment; captures are by window id only.
  - I quit it by pid. The installed copy (pid 7418) wasn't touched, and `LastUpdateCheck` in the real preferences predates the launch.

## Not tested
- **In the native app:**
  - pressing ⌘D or Timer → Done for real (the menu item is wired to `send("done")`, the same path as other menu commands, but I didn't click it);
  - hearing the `win` cue;
  - a notification banner;
  - the floating mini timer window (only the in-page `body.pip` view was checked);
  - a won segment ending naturally with the window hidden.
- A check-off arriving from another app while running (same code path as typing `✓`, but not exercised with a real file edit).
- Light theme screenshots. The colours use the existing mint/amber tokens, which have light-theme inks, but I didn't look.

## Notes and open questions for the owner
1. **Default is "Keep the time".** Is the won segment's copy right? It reads "Write the intro, done." and "yours until 6:05 PM", with "Reply to Sam starts on its own at 6:05 PM" under it.
2. **Bonus minutes don't count as a pomodoro** of the next step. That keeps estimates honest but means a full 25 minutes can go into a step without a dot. Would you rather they count once they pass, say, half a pomodoro?
3. **"10 more min" is fixed at ten.** Should it follow +5, or ask?
4. The menu bar panel's narrow answer column truncates `1 done · 8m early` to `1 done · 8m …`. This is the same known gap as other long answers (PRODUCT "Known gaps").
5. "Block 1 of 3" after checking a step off counts only the steps still to run. That's the existing behaviour (checked steps don't run); just flagging that the count drops by one on a win.
6. `site/demo.js` is left as is. It draws done lines as a plain ✓ and has no real elapsed time, so `8m early` and the asks have nothing to show there. `? wins` isn't in the demo's questions.
7. Sounds: `win` is small and bright with a little lift (two rising notes; a soft chord in tide), generated at the end of `make-sounds.mjs` so the other cues keep their exact bytes. Only the four `*-win.m4a` files are new.
