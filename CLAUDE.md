# Dynadoro — notes for agents

Dynadoro is a macOS timer you drive with plain text. You write a plan or a project like a notepad page; Dynadoro answers each line on the right (Numi-style) and runs the timer.

Read before changing anything:
- `docs/PRODUCT.md`: what Dynadoro is for, the design direction, and decisions already made with the owner. Don't re-litigate them.
- `docs/ARCHITECTURE.md`: how the code fits together (state, parser, timer engine, native bridge).
- `docs/OUTLINE.md`: the outline model (indentation, branches, rollups, zoom) and the psychology behind it.
- `docs/handoff/`: briefs and reports from earlier agent sessions. The `*.REPORT.md` files list what was tested, what wasn't, and open questions for the owner.

New agent sessions are started as Rex tabs, each with a brief in `docs/handoff/NN-name.md`; a session signals it's finished by writing `NN-name.REPORT.md`.

## Layout
- `web/`: the whole UI, vanilla HTML/CSS/JS, no build step. `index.html`, `styles.css`, `app.js` (one IIFE, sections marked with `// ─── Name ───` banners), `sounds/` (generated).
- `mac/main.swift`: native shell (WKWebView, menu bar item + popover, notifications, sound, global hotkey, floating mini timer).
- `mac/make-sounds.mjs`: synthesises every sound into `web/sounds/`. `mac/make-icon.swift`: app icon.
- `build.sh`: builds `dist/Dynadoro.app`; `--install` copies it to `~/Applications` and relaunches.
- `site/`: the static launch page (`index.html`, `site.css`, `demo.js`). Its demo copies the parser rules from `app.js`; keep them in step.
- `prototypes/`: throwaway design explorations (not shipped).

## Working rules
- **Always finish with `./build.sh --install`** and confirm it launches; the owner uses the installed app daily. Verify with `cmp web/app.js ~/Applications/Dynadoro.app/Contents/Resources/web/app.js`.
- The app was called Tempo until 2.7. Hidden identifiers keep that name on purpose (bundle id `app.tempo.timer`, the data folder, `window.Tempo`, `tempo.v2`, `tempo: 1` front matter, `TEMPO_*` env vars, the key path); don't rename them.
- User data lives in `~/Library/Application Support/Tempo/state.json`. **Back it up before changing the state shape**, and add a migration in `migrate()` in `web/app.js`. Never delete it.
- The text is the source of truth. UI actions that change a plan (e.g. "+" on a task) edit the text, not hidden state.
- Test in a browser first: `python3 -m http.server 4190 -d .` then open `/web/` (main window) and `/web/?view=pop` (menu bar panel at 360px wide). Browsers cache aggressively; use a new port or a `?v=` query after CSS/JS edits.
- After JS edits run `node --check web/app.js`.
- Don't screenshot the whole screen when testing the native app (it captures the owner's other windows); capture a window by id (`screencapture -l<id>`).
- Releases are signed with `~/.config/tempo/update-signing.key` (`mac/update-key.swift`). Never regenerate or replace it, and don't change what installed copies depend on (docs/ARCHITECTURE.md "Updates").
- Keep it dependency-free. No frameworks, no bundler.
- Copy: plain, warm, short. No exclamation marks, no emoji in UI chrome.
