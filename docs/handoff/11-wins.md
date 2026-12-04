# Session 11: finishing early is a win, and time's up asks "done?"

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md` ("Timer engine", "Rendering"), `docs/OUTLINE.md` ("The psychology") and `docs/handoff/09-shell.REPORT.md` first. 09 removed the full-screen timer: the page is the timer, and the dock's **run card** (`runCardHTML`) holds the run.

**You are in a git worktree at `../timer-ux/wins` on branch `ux/wins`, based on `ux/shell` (session 09, finished, not merged yet).** Work only here. Never touch `../timer` (main) or the other worktrees.
- **08 (`ux/editor`) is still running** and owns `makeLedger` and everything inside it, `hlLine`/`decorate`, and the ledger CSS. Don't edit those. You will need to change what `ledgerRows` returns for a few rows: keep those edits small and put the logic in new helpers outside `makeLedger` (e.g. `winAnswer(doc, l)`), so the merge is a few lines.
- 10 (`ux/tags`) is done; leave `// Links and tags` alone.

Rules: commit to your branch as you go (small commits, the attribution trailer from your system reminder). Don't push or merge. **Don't run `./build.sh --install`**; the lead installs after merging. `./build.sh` is fine. Never touch `~/Library/Application Support/Tempo/` or the pages folder; for native tests use a scratch `CFFIXED_USER_HOME` (ARCHITECTURE, "Updates → Testing"), quit it, and capture only its window by id. Browser testing: `python3 -m http.server 4481 -d .` from this worktree, `/web/` at 1240px and 560px, `/web/?view=pop` at 360px, in Playwright **WebKit** and Chromium. (The shared Playwright MCP browser may be busy with another session: a node script using the `playwright` package under `~/.npm/_npx/*/node_modules/playwright` with `webkit.launch()` works.)

## The owner's requests, in their words
1. "When a task / pomodoro is underway and I have complete the task before the actual end of the task, I have an option to mark it as done, but it does not do anything to the timer. I think there's an opportunity to build around this behaviour … Now we could have a celebration and a time saved kind of pov or something that builds the momentum of the user. Maybe we start the break early or start off on a smaller task within the time given. I think it might be delightful to celebrate a little. Maybe even have a time saved and simple wins around this with the '?'"
2. "Also, when the timer is done, it does not mean that the task is actually done, I am not sure how to tally the two."

North star: the user's psychology. Practical, and a little delightful.

## The design (decided with the owner from `prototypes/wins/index.html`)
Open the prototype first and click through it (top bar: Plan/Project, A/B, "Finish 8 min early", "Jump to the last minute"). It is the reference for copy, states and feel. Owner's picks: **A (won time) by default, with B (roll on) as a setting**, and **time's up asks in the dock**.

### 1. Finishing early
Triggers: ⌘⇧↵ on the running line, checking it off any other way (typing `✓`, a check in another app), or a new **✓ button on the run card** (left of pause, `title="Done  ⌘⇧↵"`). The card button and a global key must check off the *running* line in the text (the text is the source of truth), even when the caret is elsewhere; pick a global key that doesn't clash (check 09's key map and `mac/main.swift` menus; add it to the Timer menu and the `?` guide).

**The moment (both settings):** the line flashes mint once, its ✓ pops, a few sparks leave its answer (CSS only, respect Reduce Motion), a soft new `win` cue plays (add it to `mac/make-sounds.mjs` for every pack, regenerate `web/sounds/`; native plays cues by name, so no Swift change should be needed: verify). Confetti stays reserved for a whole plan/project (OUTLINE psychology 6). Finishing a branch keeps its existing bigger moment.

**Setting `earlyFinish`: `'won'` (default) | `'roll'`** in `DEFAULT_SETTINGS`, shown in Settings near the break settings: "When you finish early: Keep the time (the plan keeps its times) / Roll on (the next step starts now)".

- **Won (plan):** the rest of the step's box becomes a *won* segment: the card turns mint, eyebrow `8 MIN WON · THIRD WIN TODAY`, title `Write the intro, done.`, clock counts the won minutes down, `yours until 9:25`, sub `Reply to Sam starts on its own at 9:25.`, primary button `Start Reply to Sam now ⌘↵`. Start times of later blocks don't move. When the won time runs out, the next block starts as it would have (its normal cue). Starting now moves everything up.
- **Won (project):** the pomodoro counts for the step even though it was short (`progress` +1). The rest of the pomodoro is won time: `Competitive research, done.` / `The pomodoro counts. The rest of it is yours.` / `then your break`, buttons `Use them on <next step> ⌘↵` (bonus minutes on the next step, which do **not** add a pomodoro to it) and `Break now`. When it runs out, the break follows as usual (pomodoro streak counts once).
- **Roll (plan):** the next step starts now, later times move up (what happens today), plus a mint note above the card for ~9s: `Write the intro, done. 8 min early, so everything moves up.` with `Take 8 min off instead` (inserts the minutes as a breather before the step that just started; run-only, never written into the text).
- **Roll (project):** the pomodoro counts, the rest continues as bonus minutes on the next open step (eyebrow `BONUS MINUTES`, sub `A head start. This pomodoro already counted.`), with the same note offering `Break now instead`.
- Less than a minute left: no won segment, just the moment and on to the next block.
- Projects: a step checked off under its estimate shows the unused pomodoros as **dashed** dots and `1 under` in mint in its answer (this is information, like gold `over`).
- Plans: a step finished early shows `8m early` in mint next to `✓ 17m` (the run log already has `mins` and `planned`).

### 2. Time's up is not done
- **Last minute** of a focus block: the card's ✓ button breathes softly and the eyebrow reads `1 MIN LEFT · WRAPPING UP?`, with a `+5 min` link. A nudge, not an alarm.
- **Plan, block ends unchecked** (not a break): the line's answer shows an amber ring + `time's up`, and an amber note above the card asks `Time's up on Write the intro. Done?` → `✓ Done` (checks it off in the text, small moment) / `Not yet` → the note becomes `No rush. Give it a bit more now, or come back to it.` → `10 more min` (puts the run back on that step for 10 minutes; the rest of the plan waits) / `Later` (the line keeps an amber `done?` chip in its answer until answered; clicking the chip asks again). The next block has already started; the question never pauses it. Notifications for a block end say `Time's up on X` rather than `X is done`.
- **Project:** only asks after the **last planned** pomodoro on a step (`progress >= count`, not checked): during the break, `That was the last of the 3 you planned for Competitive research. Is it done?` → `✓ Done` / `One more pomodoro` (raises the estimate in the text via `bumpEstimate`, which already shows the number gold/estimate) / `Later` (amber `done?` chip on the line until answered). Today such a step simply counts as complete (`isOpen` is false), so decide carefully what `nextTask` does with an unanswered one: it should not be picked as the next step automatically, but it must not vanish either.
- State: asks and "later" chips are run/view state, not text. Plans are re-run daily, so a plan's asks clear when the run is cleared; a project's `done?` chips can be derived (count reached, not checked), so they need no storage.

### 3. `? wins` and the tally
- New question: `? wins` (also `saved`, `early`): plan → `2 done · 8m early` (from the run log), project → `3 done · 1 pomodoro under` (checked steps, scoped to the branch like other questions). Nothing yet → `none yet today` / `none yet`. Add it to the `?` hint lists and the guide.
- "third win today": a count of steps checked off while running, per calendar day, across pages. This needs a small state field (e.g. `S.wins = { day: 'YYYY-MM-DD', n }`): **back up state is the lead's job on the real data, but you must add it in `migrate()` and bump nothing that breaks older builds** (ARCHITECTURE "State"). If you can derive it instead, prefer that.

### Everywhere the run shows
Main window card (09's `runCardHTML`), the menu bar panel (`popNowHTML`, 360px: notes stack above the card, buttons may shorten to `✓ Done` / `Not yet` / `Later`), the mini timer (`pip`: shows the won clock; the ✓ button only if it fits), the menu bar title (won time counts down like any block), `timeline()` and native notifications (cues and copy for won segments and time's up). Copy: plain, warm, short; no exclamation marks, no emoji in chrome.

## Done means
- Both settings work end to end in a plan and a project: finish early (via ⌘⇧↵ in the text, the card's ✓, and the global key), the won segment running out, Start now / Use them / Break now, roll-on with Take N min off instead; time's up → Done / Not yet → 10 more / Later, the `done?` chip; project last-pomodoro ask → Done / One more / Later; `? wins` in both kinds and indented under a branch.
- Reload mid-won-segment and mid-ask: state survives (timestamps, not decrements).
- `node --check web/app.js`, `node tests/markdown.test.mjs`, `tests/outline.html` pass; add cases for `? wins` and the `nextTask` rule to the tests. `./build.sh` compiles; a scratch-home native copy launched and a won segment seen in the menu bar.
- Docs: PRODUCT (decisions, owner's picks), ARCHITECTURE (run shape: won segment, asks; the new cue; the setting), README keys, the `?` guide, `site/demo.js` only if it shows done lines (note it if you leave it).

## When done
Write `docs/handoff/11-wins.REPORT.md`: what happens now in each case and why, screenshots (paths), the key you chose and clashes checked, what you tested and didn't (especially native-only), and open questions for the owner. Commit it with this brief and `prototypes/wins/`. Writing the report is the signal you're finished, so write it last.
