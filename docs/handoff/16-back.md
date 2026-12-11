# Session 16: Back (and Forward) between places

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/PRODUCT.md` (especially "Outlining" (zoom), "Tags and links", "Search", "The View menu and a Settings page", "Collapsible sidebar"), and `docs/ARCHITECTURE.md` (Links and tags, Search, Rendering → Sidebar, Native bridge messages).

**You are in a git worktree at `../timer-ux/back` on branch `ux/back`, based on `main`.** Never touch `../timer` (main) or other worktrees. Two other sessions run in parallel and also edit `web/app.js`: one adds drag-and-drop inside the editor (`makeLedger`), the lead is removing the bottom dock (`#dock`, `dockHTML`) and reworking how runs start (`startKey`, `startLine`, `timerKey`). Stay out of those. Keep new logic in a new `// ─── Back and forward ───` section, keep changes to existing functions to small hook calls, don't reformat code you don't need to change, and list every existing function you changed in the report.

Rules: commit to your branch as you go (small commits, with the attribution trailer from your system reminder). Don't push or merge. **Don't run `./build.sh --install`**; the lead installs after merging. `./build.sh` is fine (for `mac/main.swift` changes). Never touch `~/Library/Application Support/Tempo/` or the pages folder.

## The owner's ask, in their words
"We should have a back option. I notice I want to go back to the previous page I was on."

## What to build
Browser-style Back and Forward through the places you've been in the main window. You have product freedom; design with the user's psychology in mind (it's about not losing your place: "I was just there, take me back").
- **A place** is what's in front of you: a page, a zoom inside it (`doc.zoom`), a tag view, Settings, the every-page search list. Decide which count as places (probably not every fold or the search bar on the page), and say why. Coming back should restore where you were on it: zoom, scroll position, and the caret's line if the page had focus.
- **What pushes a place**: picking a page (sidebar, ⌘1–9, the menu bar panel's Show), zooming in/out (bullet click, ⌘., breadcrumbs), following a `[[link]]` or backlink, opening a tag view or a search result, Settings, ⌘T / "Show" jumping to the running line on another page. Consecutive identical places collapse. Cap the history (say 50). A deleted page is skipped.
- **Keys and buttons**: ⌘[ is Back (the Mac convention: Safari, Finder, Notes). Today ⌘[ zooms out one level; within a zoom the two mostly agree, so make ⌘[ Back everywhere and keep "up one level" on ⌘⇧. and Esc and the zoom's own back arrow and breadcrumbs. Pick Forward's key; ⌘] is taken (Finish Block, settled) so don't use it; ⇧⌘[ / ⇧⌘] are an option, choose and justify. Back/forward arrow buttons in the window's top bar, in `.top-start` right after `#sideBtn`, quiet, disabled when there's nowhere to go, with tooltips naming where they go ("Back to Launch › Copy"). Mouse back/forward buttons (`mouseup` with button 3/4) if WebKit delivers them; two-finger swipe only if it can be done without fighting the editor (investigate `allowsBackForwardNavigationGestures` with the History API vs not; don't ship anything flaky).
- **The Mac menu**: add Go → Back / Forward (or under View, your call) in `mac/main.swift`, sending `back` / `forward` through `Tempo.command`. Add them to the `?` guide.
- History is view state for the session; never saved, never changes the text. Main window only; the menu bar panel has no Back.
- It must not fight existing Esc behaviour (closing search, tag filter, settings, zoom out).

## Testing
- `node --check web/app.js`, `node tests/markdown.test.mjs`.
- `tests/outline.html` and `tests/editor.html`, headless in **WebKit** and Chromium: serve the repo from your worktree (`python3 -m http.server <a new port> -d .`) and read `window.__results`. Nothing should regress.
- Drive real sequences with Playwright (WebKit and Chromium, 1240px): page A → page B → zoom into a line on B → tag view → Settings, then Back four times and Forward twice, checking what's shown, the zoom and the caret line each time. Also: link to another page then Back; delete a page that's in the history. Screenshots into `docs/handoff/16-back/`.
- `./build.sh` compiles.

## When you're done
Write `docs/handoff/16-back.REPORT.md`: what you built and the calls you made, what you tested and didn't, the existing functions you changed, and questions for the owner. Add a short "Back and forward" section to `docs/PRODUCT.md`, the mechanics to `docs/ARCHITECTURE.md`, and update the PRODUCT.md lines that say ⌘[ zooms out.
