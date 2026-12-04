# Session 8 (parallel with 09 and 10): an editor that feels like Dynalist

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md` (especially "Rendering → Ledger"), `docs/OUTLINE.md` and `docs/handoff/05-editor.REPORT.md` and `07-dhh-review.REPORT.md` first.

**You are in a git worktree at `../timer-ux/editor` on branch `ux/editor`.** Work only here. Another agent is editing `main` in `../timer` (uncommitted updater work in `mac/main.swift`, `release.sh`, `web/app.js` `external()`): never touch that checkout. Two sessions run beside you:
- **09 (`ux/shell`)** removes the full-screen timer page and makes the sidebar collapsible: `// Focus view`, `// Home`, `dockHTML`, `renderSide`, global `// Keys`, `index.html` shell, shell CSS, `mac/main.swift` menus.
- **10 (`ux/tags`)** adds a starter set of tags: `// Links and tags` (`tagIndex` and a new suggestion source), settings, `tagsHTML`.

**Your scope:** `makeLedger` and everything inside it (mirror, textarea or its replacement, caret, gutter, bullets, guides, answers layout, zoom header, structural edits, link/tag chip and `[[`/`#` suggestion UI), `charBox`, `hlLine`/`decorate` (syntax colour), the ledger CSS, and `tests/`. The `#` suggestion list must keep getting its items from one function outside `makeLedger` (today `tagIndex()` at the call around `app.js:2148`); session 10 changes that function, so call it, don't inline it. Don't change roll-up maths, the parser's meaning, storage or `migrate()`. New settings go in `DEFAULT_SETTINGS` (not a shape change).

Rules: commit to your branch as you go (small commits, the attribution trailer from your system reminder). Don't push or merge. **Don't run `./build.sh --install`**; the lead installs after merging. `./build.sh` is fine. Never touch `~/Library/Application Support/Tempo/` or the pages folder; for native tests use a scratch `CFFIXED_USER_HOME` (ARCHITECTURE, "Updates → Testing") and quit it. Browser testing: `python3 -m http.server 4381 -d .` from your worktree. WKWebView is Safari's engine: test in Playwright **WebKit** as well as Chromium, and avoid Chromium-only behaviour.

## The owner's requests, in their words
1. "Keyboard functionality while editing. This really feels broken. (Not the shortcuts) but the way the text responds, moving things around using the keyboard should be a functionality we have. We can check Dynalist to see how it works. I feel that is tuned just right. Small things I notice: when I do cmd + left it goes to the start of the line instead of the start of the bullet."
2. "The lines wrap and make a mess, we need to maintain indentation." Their screenshot (a ~350px-wide editor): `• Mark as done and` / `compete with the progress` / `bar - time saved?`. The wrapped lines go to the left edge, under the bullets and indent guides of the levels above, and even under the parent's row. It looks broken.
4. "Linked stuff still shows as `[[linked]]`. We should be able to hide the `[[ ]]`."

North star: the user's psychology and how good it feels to use. Writing in Tempo should feel calm, exact and a little delightful, never fiddly. You have creative freedom.

## The lead's diagnosis (check it, then build on it)
All three come from one constraint. The ledger is a transparent `<textarea>` laid over `.lg-mirror`, and the two must lay out text character for character the same:
- A textarea can't give each line its own hanging indent, so a wrapped line can't sit under its own text (the "known gap" in PRODUCT.md).
- The mirror can't hide `[[`/`]]` without the textarea's text drifting out of line.
- Caret movement is the browser's textarea movement over a *view* full of leading tabs, so ⌘← goes to the visual line start (before the indent), Home/End, ⌥←/→, ↑/↓ across wrapped lines and the hidden fold/zoom structure feel off.

So this is the session where the editing surface can change shape. Options, roughly from smallest to largest; choose one with evidence:
- **A. Keep the textarea; fix the keys.** Handle ⌘←/⌘→/Home/End/⌘⇧←/⌥⇧ etc. ourselves. Cheap, but it fixes only part of item 1 and neither 2 nor 4.
- **B. One `contenteditable` root holding one element per line** (line div with `padding-left` per depth, so wraps hang under their text; text-indent tricks for the bullet). Native multi-line selection, IME, spellcheck-off, up/down still work. Markup can be collapsed on lines the caret isn't on (Obsidian live preview: `[[Page]]` shows as `Page` styled as a link; brackets appear when the caret enters the link, so editing stays honest). You'd own: mapping DOM selection ↔ text offsets, re-rendering a line without moving the caret, paste (plain text only), an undo stack (re-rendering breaks the browser's undo, so ⌘Z/⌘⇧Z must be ours; batch typing, one step per structural edit, which also fixes the WebKit "Tab then ⇧Tab undoes both" gap), composition (don't re-render mid-IME), and ⌘A/copy giving the page text with two-space indents.
- **C. Dynalist's own model:** each item renders as rich text, the focused item becomes raw text, and selecting across items switches to item selection. Closest to Dynalist; most to build.

The lead leans to **B**: it fixes all three properly, and the drawn caret, `charBox` measurement, `mapEdit` view mapping and the structural ops (`indentOp`/`moveOp`/`checkOp` computing a new page) carry over. But spike it first (a few hours at most, in `prototypes/editor-ce/`), in **WebKit**, on the owner's real-sized page (300+ lines, generate one): typing latency, IME (Japanese and dictation, or at least the composition events), selection across lines and folds, ⌘Z, paste, a 360px panel. If B doesn't hold up, fall back to A plus whatever of 2 and 4 you can do honestly, and say why in the report. Don't ship a half-converted editor.

The text stays the source of truth (`doc.text`), and every editor (main window, timer drawer if it survives session 09, menu bar panel at 360px) is the same component.

## Study Dynalist first
Open https://dynalist.io (its demo, or the help docs and keyboard reference at https://help.dynalist.io; use Playwright) and write down how it behaves, as a table in your report: Enter (mid-text splits, at start inserts above), Backspace at a line start (joins with the previous line, or outdents first?), Delete at the end, Tab/⇧Tab, ⌘↑/⌘↓ (fold/unfold in Dynalist), ⌘⇧↑/↓ or ⌥⇧↑/↓ (move item), ⌘←/⌘→ and Home/End (to the start of the item's text, not before the bullet), ↑/↓ across wrapped and hidden lines, ⇧↑/↓ (select across items), ⌘A (item then everything), ⌘. / ⌘[ (zoom), Esc, ⌘↵ (complete in Dynalist; Tempo uses ⌘⇧↵ for check and ⌘↵ for start: don't break those). Then decide, line by line, what Tempo copies. Where Tempo already decided something (PRODUCT.md "Outlining", OUTLINE.md "Interactions"), keep it unless it fights the feel; flag any change as a question for the owner.

Things to get right whatever you choose:
- ⌘← / Home: to the start of the text (after indent and after a `✓ `?), and a second press goes to the true line start if that's useful; ⌘→ / End: end of the text. Same with ⇧.
- Backspace at the start of an indented line outdents it before joining (Dynalist/Workflowy). Backspace on an empty line removes it and lands at the end of the line above.
- Enter mid-line splits; the new line keeps the depth; Enter at the very start of a non-empty line inserts a line above and keeps the caret on the text.
- ↑/↓ move by visual line inside a wrapped line and keep the goal column.
- Moving lines (⌥⇧↑/↓, and consider ⌘⇧↑/↓ as an alias) keeps the caret on the same character, and feels instant.
- Wrapped lines hang under their own text at every depth, in all three fonts, in the 360px panel and at 75–180% zoom. Bullets, guides and the answer column stay aligned.
- Links: `[[Page]]`, `[[Page › Line]]`, `[label](url)` show as their label when the caret isn't in them (dashed when missing, as now). Clicking a link that's rendered this way can open it (Dynalist: plain click opens; with a real editable surface you can make plain click open and still put the caret inside with a click just after/before, or keep ⌘-click; choose what feels right and say why). The file still stores `[[…]]`.

## Done means
- Items 1, 2, 4 fixed in the main window, the menu bar panel and anywhere else the ledger is used, in WebKit and Chromium.
- Everything that works today still works: Tab-types-` - `, Tab again indents, ⌥Tab, Enter on a parent, ⌥⇧↑/↓ rules, ⌘⇧↵ check (and moving the check down), ⌘./⌘[/Esc zoom, folding, the editable zoom heading, `[[`/`#` suggestions, the chip, ⌘-click, split/spare buttons, play buttons on lines, the drawn caret in all four styles, theme, line/letter spacing, live edits during a running plan (1.2s debounce), outside edits arriving while typing, copy/paste with two-space indents.
- `node --check web/app.js`, `node tests/markdown.test.mjs`, `tests/outline.html` all pass. Add a `tests/editor.html` (or extend the existing one) that drives the keys above in a browser and checks the resulting text and caret offsets.
- Typing on a 300-line nested page costs no more than now (~5ms script per keystroke in Chromium); measure WebKit too.
- `./build.sh` compiles. Run a native scratch-home copy and try typing, a wrapped line and a link once; capture its window by id only.
- Docs updated: ARCHITECTURE (Ledger), PRODUCT (Editor feel: what changed, and remove the wrap "known gap"), OUTLINE (Interactions table), README keys, `site/demo.js` only if the shared behaviour it copies changed.

## When done
Write `docs/handoff/08-editor.REPORT.md`: the Dynalist behaviour table and what Tempo now does, the approach you chose and why (spike numbers), screenshots (paths), what you tested and what you didn't (especially native-only), open questions for the owner. Commit it on your branch (copy this brief in too). Writing the report is the signal you're finished, so write it last.
