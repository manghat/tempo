# Session 8 report: an editor that feels like Dynalist

Branch `ux/editor`. Not pushed, not merged, not installed. Brief: `docs/handoff/08-editor.md` (committed with this report).

| Commit | What |
|---|---|
| 18bd91e | The brief, and Dynalist's behaviour observed in WebKit (`08-editor/dynalist.md`) |
| 7a74f0c | The page becomes one contenteditable; lines hang; links show as labels; `tests/editor.html`; the spike |
| 2f9b692 | Outside edits start undo afresh; copy drops a trailing line's indentation; screenshots |
| 2d446f6 | Re-measure when a line rewraps without resizing the editor; a click below the text goes to the end |
| (this) | Docs and this report |

## What changed for you

1. **Keys feel right.** ⌘← / Home go to where the words start, not before the indentation. On a checked line they go after the `✓` first, and a second press goes before it. Backspace at the start of an indented line steps it out a level, and pressing it again joins it to the line above. ↑/↓ move by visual row inside a wrapped line and keep the column. ⌘Z goes back one edit at a time, Tab then ⇧Tab included, in Safari too.
2. **Wrapped lines hang under their own text** at every depth. This works in all three fonts, the main window, the timer drawer and the 360px menu bar panel, at 75–180% zoom. Bullets, guides and the answer column stay lined up. The "known gap" in PRODUCT.md is gone.
3. **`[[Launch]]` reads as *Launch*,** and `[docs](https://…)` as *docs*. A plain click opens the link. Arrow into it, or click just beside it, and its brackets come back so you can edit it. The file still stores `[[…]]`.

Screenshots: `docs/handoff/08-editor/panel-360-webkit.png` (your wrapped-line example, 360px panel, WebKit) and `docs/handoff/08-editor/main-1240-webkit.png`.

## Dynalist, and what Tempo now does

Observed on dynalist.io/demo in Playwright WebKit; raw notes in `docs/handoff/08-editor/dynalist.md`.

| Key | Dynalist | Tempo now | Was |
|---|---|---|---|
| Enter mid-text | Splits; same depth | Same. A space at the split point doesn't carry over and start the new line | Same |
| Enter at the very start | Empty item above; caret moves to it | Empty line above; **caret stays on your text** (brief) | Same as now |
| Enter at the end of an open parent | New first child | Same (already decided) | Same |
| Backspace at the start of an indented line | Joins the line above straight away | **Steps out a level first**, then joins (brief: Workflowy's way). *Question 1* | Joined via the textarea, keeping the tabs |
| Backspace on an empty line | Removes it; caret at the end of the line above | Same | Same, but in the view's tabs |
| Delete at the end | Not measured (demo timed out) | Joins the next line, dropping its indentation | Left the tabs in |
| Tab / ⇧Tab | Indent / outdent with children | Same, plus ` - ` after a bare name and ⌥Tab (kept) | Same |
| Move item | ⌘↑ / ⌘↓ (out of the parent at the edges) | ⌥⇧↑ / ⌥⇧↓ as decided. Not aliased to ⌘⇧↑/↓: on the Mac those select to the start/end of the page, which people use. *Question 2* | Same |
| ⌘← / ⌘→, Home / End | Start/end of the **visual row**; Home did nothing in WebKit | Start of the **words** (after indent and `✓`, again for before `✓`) / end of line; on later rows of a wrapped line, that row's start/end. Home = ⌘←. ⇧ selects | ⌘← went before the indentation |
| ↑/↓ in a wrapped line | By visual row | Same (the browser's own movement, kept) | Same, except the textarea's rows started at the left edge |
| ↑/↓ across folds | Skips hidden children | Same (folded lines aren't in the view) | Same |
| ⇧↑/↓ | Selects whole items | Selects text across lines (the browser's). Item selection is model C, not built | Same |
| ⌘A | Item, then item, then a level up | The whole page (browser). *Question 3* | Same |
| ⌘. | Fold | Zoom (decided); folding is the chevron or ⌥-click | Same |
| ⌘] / ⌘[ | Zoom in / out | ⌘[ out; ⌘] stays Finish Block | Same |
| Esc | Leaves editing | Leaves editing, then zooms out / clears a tag filter (kept) | Same |
| ⌘↵ | Complete | Start (kept); ⌘⇧↵ checks | Same |
| ⌘Z after typing | One step for the run | One step for the run (until a 1.5s pause or a move) | Browser's grouping |
| ⌘Z after Tab, ⇧Tab | Undoes only ⇧Tab | Undoes only ⇧Tab, in WebKit too | WebKit undid both |
| Click a link | Opens it | Opens a closed link; ⌘-click opens anything | ⌘-click only |

## The approach: B, the page itself is editable

The lead's diagnosis held. All three problems came from a transparent textarea having to match a coloured copy character for character. I built option B: the coloured copy (`.lg-mirror`) is now the editable element itself, with one `div` per line. A line's indentation is `padding-left`, so wraps hang under the text. The text and selection live in a model inside `makeLedger`. Every `beforeinput` is cancelled and applied by Tempo, and the browser's target range is used so ⌥⌫ and ⌘⌫ delete what the browser meant. The browser still moves the caret and selection, and Tempo reads that back on `selectionchange`. IME and dictation are the one exception: the browser edits the line while composing, and the line is read back into the model on `compositionend`. The view, `mapEdit`, `indentOp`/`moveOp`/`checkOp`, `carryKeys`, the drawn caret and `charBox` all carried over. Details are in ARCHITECTURE ("Ledger").

Why not C: Dynalist renders each item separately and swaps it to raw text on focus. That would have meant item selection, cross-item caret movement and a different paste model. B gave all three fixes with native multi-line selection.

### Spike (`prototypes/editor-ce/`, 340 generated lines, 340px wide)
| | WebKit 27.2 | Chromium 158 |
|---|---|---|
| Script per edit | 0.67ms avg, 1.0 max | 0.89ms avg, 3.2 max |
| Wrapped 4-level line: every row starts at the text | yes (48px) | yes |
| ⌥⌫ / ⌘⌫ through target ranges | right | right |
| ⌘Z on our own stack | right | right |
| Link brackets hidden, shown with the caret in it | yes | yes |
| Selection across lines, then type | replaces it | replaces it |
| IME (CDP composition, Japanese) | not drivable headless | `la日本unch`, caret after it |

The spike's Chromium ↓ stuck on one row; that came from the spike's markup (one long text node with no line wrapper styles). In the real editor ↓ works in both engines (below).

## Speed (generated 340-line, four-level page, 1240px, keydown → handlers done)
| | Before (textarea) | After |
|---|---|---|
| Chromium, project | 7.7ms median (CDP script 8.0ms, layout 5.8ms) | 7.1ms (script 7.8, layout 5.2) |
| Chromium, plan | 6.0ms (script 5.9, layout 2.2) | 6.2ms (script 6.6, layout 2.4) |
| WebKit, project | 18ms median, p90 22 | 17ms, p90 20 |
| WebKit, plan | 15ms, p90 21 | 11ms, p90 14 |

So it costs no more than before. This is also the first WebKit measurement (session 7's runner hung). My generated page is a bit heavier than session 7's (14 `?` lines vs a `?` every 23 lines plus links), which is why Chromium reads ~7ms rather than their ~5ms; the comparison is like for like.

## What I tested
- `node --check web/app.js`; `node tests/markdown.test.mjs`: 525/525; `tests/outline.html`: 37/37 in WebKit and Chromium.
- **`tests/editor.html`** (new, 39 checks), passing in both engines. It covers: typing; Enter (split, at start, on an open parent, on an empty indented line); Backspace (outdent, join, empty line, a selection); Delete at the end; ⌘←/Home/⇧⌘← (indentation, `✓`, twice); Tab, Tab-Tab, ⌥Tab, ⇧Tab, Tab on a selection; ⌥⇧↑/↓ keeping the caret on its character; ⌘⇧↵ on and off; ⌘. then ⌘[; ⌘Z for typing, Enter, Tab+⇧Tab; ⌘⇧Z; typing on a folded parent and joining onto one; editing inside a zoom; copy with two-space indents; paste keeping structure; links shown as labels and opened by the caret; a wrapped line hanging. One WebKit run out of five failed the first check (the caret landed at the line end, frame timing); four reruns were clean.
- **Real key presses** (Playwright `keyboard`, so the browser's own caret movement), main window and 360px panel, both engines:
  - ↓ by visual row inside a wrapped line, keeping the column, then on through the lines below;
  - ⌘←/⌘→ on row 2 of a wrapped line go to that row's start and end;
  - ⌘← on an indented line lands where its text starts;
  - ⌥⌫, ⌘Z, and ⇧↓⇧↓ selection;
  - `[[` suggestions then Enter inserts `[[Launch]]`; `#` suggestions;
  - plain click on a closed link opens its page;
  - the drawn caret is within 0.1–1px of its character;
  - Chromium only: IME composition through CDP (`Ab日本out`, the page untouched while composing, ⌘Z⌘Z back to `About`), and the real clipboard (⌘C gives two-space indents, ⌘V brings them back).
- **Layout matrix:** 3 fonts × (1240px, 560px, 360px panel) × 75/100/180% zoom × 2 engines, 108 cases. In every one, every row of every line starts at the same x, each bullet's right edge is within 1.5px of its text and each answer row is level with its line. 107 of 108 passed. The one failure (WebKit, Allo, 560px at 180%) had its last answer a row too high: the line above rewrapped when the font arrived, without changing the editor's size. That's fixed in 2d446f6, and that case was rerun clean; the full matrix wasn't rerun after the fix.
- **Caret styles** block/hollow/bar/underline with the light theme, Airy spacing and +0.06em letter spacing: all drawn.
- **Running plan:** started with ⌘↵, opened the drawer with E, changed `20` to `10`. The run's blocks stayed `[20, …]` while typing and became `[10, 5, 30, 40]` after the 1.2s pause. Both engines.
- `./build.sh` compiles.

## What I didn't test
- **The native app.** Launching the built copy with a scratch `CFFIXED_USER_HOME` was refused by this session's permission mode, so typing, a wrapped line and a link in the real WKWebView are unverified. To try it: `CFFIXED_USER_HOME=<scratch> dist/Tempo.app/Contents/MacOS/Tempo`, then capture its window by id and quit it. Highest-risk items, in order:
  1. **Dictation and the Japanese IME in WKWebView.** Composition is handed to the browser and read back. Chromium's was exercised through CDP; WebKit's can't be driven headless.
  2. The Edit menu's Undo/Redo (they arrive as `historyUndo`/`historyRedo`, which are handled, but untested natively).
  3. Spellcheck/autocorrect are off on the page, as before; a system text replacement would come as `insertReplacementText`, also handled but not seen.
- Dynalist's Delete-at-end and End (the demo timed out loading).
- Very long pages (1000+ lines) and the zoom animation with Reduce Motion.
- `site/demo.js`: unchanged. It doesn't copy any behaviour that changed here.

## Open questions for the owner
1. **Backspace at the start of an indented line:** step out first (Workflowy, the brief, built), or join straight away (Dynalist)?
2. **Moving lines:** keep ⌥⇧↑/↓ only, or also take Dynalist's ⌘↑/⌘↓? On the Mac ⌘↑/↓ jump to the top or bottom of the page, and ⌘⇧↑/↓ select to there. I left both alone.
3. **⌘A and ⇧↓:** Dynalist selects items (⌘A: this item, then a level up; ⇧↓: whole items). Tempo selects text, as any text editor does. Worth adding item-level ⌘A?
4. **A plain click opens a link.** Is it ever annoying to have to click beside a link to edit it? The alternative is ⌘-click only, which you said felt broken.
5. **⌘← on a wrapped line's later rows** goes to that row's start (the Mac convention, and Dynalist's). Press ↑ then ⌘← to reach the line's start, or should a second ⌘← jump there?
