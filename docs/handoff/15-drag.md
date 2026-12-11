# Session 15: drag and drop to rearrange lines

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/PRODUCT.md` (especially "Outlining", "Writing feels like Dynalist", "Hide done", "Search"), `docs/OUTLINE.md`, and `docs/ARCHITECTURE.md` (Rendering → Ledger: views, `projectView`, `mapEdit`, the gutter, undo; Parser: `moveBlock`, `carryKeys`).

**You are in a git worktree at `../timer-ux/drag` on branch `ux/drag`, based on `main`.** Never touch `../timer` (main) or other worktrees. Two other sessions run in parallel and also edit `web/app.js`: one adds back/forward navigation (top bar, page switching), the lead is removing the bottom dock and reworking how runs start. So keep your work inside `makeLedger` and new helpers next to `moveBlock`, don't reformat code you don't need to change, keep CSS additions in one new block in `styles.css` under a `/* Drag to move */` banner, and list every existing function you changed in the report.

Rules: commit to your branch as you go (small commits, with the attribution trailer from your system reminder). Don't push or merge. **Don't run `./build.sh --install`**; the lead installs after merging. `./build.sh` is fine. Never touch `~/Library/Application Support/Tempo/` or the pages folder.

## The owner's ask, in their words
"I want to be able to drag and drop re-arrange the items."

## What to build
Drag a line, with everything under it, to a new place in the outline, in every editor (main window `#ledger` and the menu bar panel `#popEditor`; `?view=pop` at 360px). You have product freedom; design with the user's psychology in mind (direct manipulation should feel physical, safe and undoable). Expectations:
- **A handle you can find but that doesn't clutter the page.** Bullets already exist for nested lines and parents; top-level leaves are bare on purpose. Something like a grip that appears in the gutter on hover of a line (and the bullet itself being draggable where there is one) is the likely answer; a plain click on a bullet must still zoom, and ⌥-click still folds. Decide and say why.
- **Moves a whole block**: the line plus its subtree (and, as ⌥⇧↑↓ does, folded or hidden-done lines ride along). Dropping changes depth by where you let go horizontally (Dynalist/Workflowy style: an insertion line whose left edge shows the depth it will land at), clamped to sensible depths (no deeper than one level under the line above).
- **The text stays the source of truth**: build the new page text as one structural edit (`setPage`/`applyFull`, one undo step, ⌘Z puts it back) and carry progress, folds, zoom and run keys with `carryKeys` using an exact old→new line mapping (look at how `moveBlock` returns `order`). Re-indent the moved block by the depth change (two spaces per level in the page). Renames from re-parenting change keys: progress must follow.
- **A running step can be dragged**; the run must keep running on it (key carried). Check a live plan run (`syncRunFromDoc`, `pinOf`) re-reads correctly after a move.
- Works inside a zoom (can't leave the zoomed branch), with search filtering on (either disable dragging while searching or make it correct; say which), with hide done on, and with tag filter dimming.
- Feel: the dragged line lifts (slight shadow, the rest stays put), a clear insertion line, auto-scroll near the window edges, Esc cancels, dropping where it was does nothing. Respect Reduce Motion. No dependency, no HTML5 drag-and-drop if pointer events give a better feel inside the contenteditable (your call; pointer events are probably more controllable).
- Keyboard equivalents already exist (⌥⇧↑↓); don't change them.

## Testing
- `node --check web/app.js`, `node tests/markdown.test.mjs`.
- `tests/outline.html` and `tests/editor.html`, headless in **WebKit** (the native engine) and Chromium: serve the repo from your worktree (`python3 -m http.server <a new port> -d .`) and read `window.__results`. Add cases for the pure part (a helper like `dropBlock(text, kind, from, to, depth)` returning `{ text, order }`) in `tests/outline.html`: moving up/down, into and out of a branch, a block with children, folded children, the first and last line, a no-op drop.
- Drive real drags with Playwright in WebKit and Chromium at 1240px and in `/web/?view=pop` at 360px. Screenshots into `docs/handoff/15-drag/`: the hover handle, mid-drag with the insertion line at two depths, after the drop.

## When you're done
Write `docs/handoff/15-drag.REPORT.md`: what you built and the calls you made, what you tested and didn't, the existing functions you changed, and questions for the owner. Add a short "Drag to move" section to `docs/PRODUCT.md` and the mechanics to `docs/ARCHITECTURE.md` (Rendering → Ledger). Add a line to the `?` guide if it lists editing gestures.
