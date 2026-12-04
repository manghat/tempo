# How Dynalist's editor behaves (observed, Dec 2026)

Observed on the public demo (https://dynalist.io/demo) in Playwright WebKit 27.2 (Safari's engine), 1100px wide, by scripting keys on a fresh demo page per case and reading the outline, the focused item and the caret offset afterwards. Raw output: the session's scratchpad (`d1.out`); this file is the summary.

**Model:** each item has a hidden raw `contenteditable` (`.Node-content`) next to a rendered copy (`.Node-renderedContent`). Clicking the rendered copy swaps that one item to raw text (model C in the brief). Each item is its own editable, so "line start" and "item start" are the same thing and wrapped rows hang under the item's text.

| Key | Dynalist does |
|---|---|
| Enter mid-text | Splits; the new item keeps the depth; caret at the start of the second half |
| Enter at the very start | Inserts an empty item above; the caret goes to that empty item (Tempo keeps it on the text: see brief) |
| Backspace at the start of a nested item | **Joins with the previous item straight away** (no outdent first); caret at the join |
| Backspace at the start of a top-level item | Joins with the previous item |
| Backspace on an empty item | Removes it; caret at the end of the item above |
| Tab / ⇧Tab | Indent / outdent the item with its children; caret stays on the same character |
| ⌘↑ / ⌘↓ | **Move the item** past its sibling. At the first child, ⌘↑ moves it out to above its parent (as a sibling of the parent); at the last child, ⌘↓ moves it out to below the parent |
| ⌘⇧↑ / ⌥⇧↑ | Nothing special: the browser extends the selection to the line start |
| ⌘. | Fold / unfold the item |
| ⌘] / ⌘[ | Zoom in / back out (URL gets `#z=…`); the caret stays in the item |
| Esc | Leaves editing (focus goes to the page; the item is shown rendered) |
| ⌘↵ | Completes the item; the caret moves to the next item |
| ⌘← / ⌘→ on a wrapped item | Start / end of the **visual row** (row 2 → offset 40, the start of row 2). A second ⌘← stays there |
| Home | Did nothing in WebKit on macOS (Home scrolls the page there) |
| ↓ inside a wrapped item | Moves by visual row (offset 10 → 47) |
| ↓ from the last row | Goes to the next item near the goal column (offset 12) |
| ↑ from the first row | Goes to the last row of the item above (offset 43) |
| ↓ next to a folded item | Skips its hidden children |
| ⇧↓ | Selects whole items (1, then 2): item selection, not text |
| ⌘A | 1st: the item's text. 2nd: the item. 3rd: one level up (9 items) |
| ⌥← | Word left (native) |
| ⌘⌫ | Deletes to the line start (native) |
| ⌘Z after typing "xyz" | Undoes all three letters at once (typing is batched) |
| ⌘Z after Tab then ⇧Tab | Undoes only the ⇧Tab (one step per structural edit) |
| Delete at the end, End | Not measured (the demo page timed out loading) |

Notes for Tempo:
- Tempo already binds ⌘↵ to Start, ⌘⇧↵ to check, ⌘. to zoom and ⌥⇧↑/↓ to move (PRODUCT.md, OUTLINE.md). Those stay; ⌘⇧↑/↓ as an alias for move is free (Dynalist leaves it to the browser).
- The brief asks for Backspace to outdent before joining (Workflowy's behaviour). Dynalist joins straight away. A question for the owner.
