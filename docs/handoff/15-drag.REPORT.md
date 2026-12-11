# Session 15 report: drag to move

Branch `ux/drag` (worktree `../timer-ux/drag`), based on `main` at `68cfee6`. Not pushed or merged, and `./build.sh --install` not run (per the brief). `./build.sh` builds, and the bundle's `app.js` matches `web/app.js`.

## Follow-up after the owner's answers
The owner answered the four questions: (1) show the grip on every line on hover, (2) let dragging work while searching, (3) yes, a selection drags together, (4) no drag onto other pages. Built in a fourth commit:
- **Grip on every line.** A parent's fold chevron already fills the space left of its bullet, right at the page edge (measured: at 1240px it starts 3px from the sidebar; at 700px and in the panel it starts off the edge). So the grip doesn't sit *beside* the bullet: it takes the bullet's spot while the pointer is on the line (the bullet hides under it, `.gripped`). A click on it does what the bullet does (zoom, ⌥-click folds). Bare lines get it where a bullet would be, as before.
- **Search.** Dragging works on a searched page. Lines the search hides stay with the lines they belong to (the same rule as folded and done lines), and the current match and remembered selection follow the move. One side effect: a line found through a word in its parent (`launch copy` finding *Write the copy*) can stop matching once it's moved out from under that parent, and then leaves the filtered page, like any edit that stops it matching.
- **Selections.** Drag any line inside a selection of several lines and every selected block moves (`dropBlock` takes a list and keeps only the tops, so a selected child goes with its selected parent). They land side by side as siblings at the depth you pick, and stay selected. Siblings rather than keeping their relative depths: that way the drop line shows one depth that means something, and nothing can end up shallower than allowed.

The sections below describe the first build; where they disagree with this section, this section wins.

## What I built
Drag a line with everything under it to a new place in the outline, in every ledger (`#ledger`, `#popEditor`, and the drawer editor too, because it's all `makeLedger`).

**The handle (decision).** The bullet is the handle wherever there is one: nested lines and parents. A drag starts only after the pointer moves 5px, so a plain click still zooms and ⌥-click still folds (the drag ignores any press with a modifier). Top-level leaves stay bare, as decided earlier; hovering one shows a faint six-dot grip where its bullet would be. Why: it adds nothing to the page until you reach for it, it reuses a target people already aim at, and the grip only fills the one gap where there's nothing to grab. A strip in the gutter keeps the hover alive while the pointer travels up beside the text.

**Feel.**
- A copy of the block (up to 8 rows, then "and N more lines") lifts on a raised card with a soft shadow. It hangs just *below* the pointer, so the drop line above it is never covered (my first version sat on top of it). The real lines fade to 28% but don't move, so the page doesn't shuffle while you aim.
- An amber 2px drop line with a small ring at its left end, which sits at the depth the block will land at. Moving left or right picks the legal depth whose indentation is nearest to where the block's text now is. Where it was, the line shows at 35%.
- Auto-scroll near the top or bottom of the scrolling area (the document in the main window, `.p-edit` in the panel), faster closer to the edge.
- Esc cancels and the card floats back. Window blur and `pointercancel` cancel too. Letting go where it was changes nothing (no edit, no undo step, and the bullet doesn't zoom: the click after a drag is swallowed).
- The moved line glows once where it lands, and the caret goes to it (or stays with its text if you were typing). Reduce Motion: no lift, scale or float-back transitions.

**Depth rules** (`dropDepths`): never deeper than one level under the line above the gap, never shallower than the line below the gap (otherwise that line would silently become the block's child), and never above one level under a zoomed line. Dropping under a folded parent puts the block at the end of that parent's branch and opens it. A rule I added: under its new parent, the block never goes past that parent's branch, so folded or hidden-done lines sitting in the gap stay with their own parents.

**Text is the source of truth.** `dropBlock(text, kind, f, at, depth, { above, min })` returns `{ text, order, at, shift, parent }` like `moveBlock`. The ledger applies it with `applyFull` (one undo step) and `pairs` from `order`, so `carryKeys` moves progress, folds, zoom and run keys exactly, including renames from re-parenting. The block is re-indented by the depth change, taking the indentation its new siblings already use (two spaces per level otherwise).

**Search: disabled in the first build (now enabled, see above).** While ⌘F filters the page, the grip doesn't show and bullets only open lines. The view shows just matches, so a drop between two visible lines could land among hidden lines you can't see. Making that "correct" would still be invisible to the user. Hide done and tag-filter dimming work as usual: hidden-done lines in a gap stay where they belong, and dimmed lines drag normally.

**A drag is abandoned** if the page text changes under it (another window, a file edit).

## Existing functions changed
- `layoutAnswers` (in `makeLedger`): the bullet's tooltip now reads "Zoom in  ⌘.  ·  Drag to move".
- `paint` (in `makeLedger`): calls `placeGrip()`.
- `setHov` (in `makeLedger`): calls `placeGrip()`.
- (Follow-up) none beyond the drag section itself; the grip's click reuses `openLine` and `toggleFold`.
- The `?` guide's `outlineFoot` string: one clause about dragging.
- The `TempoTest` export block: one added line (`Object.assign(window.TempoTest, { dropBlock, dropDepths })`).

New: `dropDepths` and `dropBlock` (right after `moveBlock`, under `// ─── Drag to move`), and a `// ─── Drag to move` section at the end of `makeLedger` (`placeGrip`, `pickUp`, `lift`, `autoScroll`, `dragTrack`, `dragUp`, `dragEnd` and friends). CSS: one block at the end of `styles.css` under `/* Drag to move */`. Nothing else was reformatted. ⌥⇧↑↓ is untouched.

## Tested
- `node --check web/app.js`; `node tests/markdown.test.mjs`: 557 checks pass.
- `tests/outline.html`: **83/83 in WebKit and Chromium** (73 before; the follow-up added a case for several blocks: to the end, mixed depths landing as siblings, into a branch, a selected child going with its parent, a no-op, no gap inside a moved block, and `order`/`tops`). The 9 new `drag ·` cases cover down and up past siblings; into and out of a branch; a middle child that can't step out in place; one level under the line above at most; a block with children, to the top, under the last line and out of a deep branch; a folded block; dropping on a folded parent (end of its branch, with `parent` to open); the first and the last line; no-op drops above and below; the depths allowed at a gap, including inside a zoom; done or folded lines in the gap staying put; a blank line in the gap; and progress following a re-parented line through `carryKeys`.
- `tests/editor.html`: 45/46 in each engine. The failures were already there before I changed anything (same tests, same engines, in the baseline run): Chromium "Enter mid-line splits and keeps the depth" (session 13 found it fails on `main` too) and the intermittent WebKit "typing inserts at the caret" (session 14 found the same; it passed in another of my WebKit runs).
- **Real drags with Playwright** (pointer events through the page), **all passing in WebKit and Chromium**. 26 cases in the main window at 1240px:
  - grip and bullet drags, with ⌘Z putting a drop back
  - in place, dragged right (re-parent), a block out, the last line into a branch
  - clamping when dragged too far left or right
  - a folded block keeping its fold, a drop on a folded parent opening it
  - ⌥-click still folds, a click with a 2px wobble still zooms
  - Esc cancels, a drop in place does nothing
  - inside a zoom (can't leave the branch, the zoom is kept)
  - hide done (beside a visible line, and top level after the hidden lines)
  - a **running project step** dragged to the top: still running, key carried to its new name
  - a **live plan run**: moving a later block re-orders `items` and keeps the run on its block; dragging the running block to the end keeps it running, with `index` following it
  - (follow-up, replacing "search: no grip") the grip over a bullet, its click zooming and ⌥-click folding; a two-line selection into a branch, still selected after, and ⌘Z; dragging on a searched page (lands before the visible sibling, after a hidden one; the current match follows; to the top)

  34 cases after the follow-up. Plus 8 more:
  - a dimmed line dragging with a tag filter on
  - auto-scroll in a 500px-tall window (0 to ~1200px scrolled, and the drop landed far down)
  - the menu bar panel at 360px: into a branch, ⌘Z, a block out to the top level
- Playwright doesn't pass ⌥ or ⌘ on mouse events in either engine here, so the ⌥-click and ⌘-click (tag filter) cases dispatch those events with the modifier set.
- Screenshots (WebKit, 2x) in `docs/handoff/15-drag/`: `hover-grip-1240`, `hover-bullet-1240`, `mid-drag-depth2-1240` and `mid-drag-depth1-1240` (the same gap area at two depths), `after-drop-1240`, `pop-hover-grip-360`, `pop-mid-drag-360`, `pop-after-drop-360`; follow-up: `hover-bullet-1240` (now the grip over Hero's bullet), `mid-drag-selection-1240`, `mid-drag-search-1240`, `pop-flat-grip-360` (the grip fits inside the panel's edge on a flat page).

## Not tested
- The native app (no install, per the brief). Pointer events in WKWebView should behave as in Playwright's WebKit, but real trackpad feel, force-click, and dragging while the panel's popover is open haven't been tried.
- The light theme while dragging (colours come from existing variables), Reduce Motion in an actual browser (CSS only), and the drawer editor (it shares the code; the lead is reworking that area).
- Touch (no touch path; pointer events would start it on a long drag from a bullet, but nothing was tuned for it).

## Merge notes for the lead
- All JS changes are inside `makeLedger` plus the two pure helpers after `moveBlock`; the CSS is one appended block. Conflicts with the dock or back/forward work should only show up around the tooltip line in `layoutAnswers` or the guide string.
- The drag cancels on window blur, so switching apps mid-drag puts everything back.

## Questions for the owner
Answered (see the top). One new one:
1. A selection lands as siblings at one depth. If you'd rather it kept its shape (a child stays a level deeper than the line above it), say so; it's a small change in `dropBlock`.
