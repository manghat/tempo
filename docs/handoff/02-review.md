# Session 2 of 3: full review

You're reviewing Tempo, a macOS timer app driven by plain text, in this directory, with fresh eyes. Read `CLAUDE.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/OUTLINE.md` and `docs/handoff/01-outline.REPORT.md` first. Follow the working rules in `CLAUDE.md` (never delete user data, never `rm -rf`, back up state before shape changes).

The owner asked: "review everything once on a new session and make sure that we have not missed anything."

## Do
1. Walk every screen in a browser (`python3 -m http.server` on a fresh port; Playwright tools are available): main window (sidebar, ledger, dock, guide, settings) at wide and narrow widths, timer (running, paused, break, ready, done), edit drawer, floating-mini layout (`body.pip`), menu bar panel (`/web/?view=pop` at 360px), both day plans and projects, with outlines, notes, links and `?` questions. Check each against the direction in `docs/PRODUCT.md` and `docs/OUTLINE.md`: anything still in an older style, inconsistent, cramped, or confusing.
2. Review the code for correctness: timer edge cases (sleep/relaunch catch-up, editing a running plan, renaming tasks, deleting the running doc), state migration from older shapes (v1 and pre-outline v2), the native bridge in `mac/main.swift`, and dead code or CSS left over from earlier designs.
3. Check every item in the owner's past requests (listed in `docs/PRODUCT.md`) is actually met.
4. Fix what you find. Keep a list.
5. `./build.sh --install`; confirm installed web files match source and the app launches with existing data.
6. Update `docs/` and `README.md` so they match reality.

## When done
Write `docs/handoff/02-review.REPORT.md`: what you checked, what you found and fixed, what you found but left (and why), what you couldn't verify. Write it last; it signals this session is finished.
