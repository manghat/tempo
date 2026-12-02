# Session 5 report: how the editor feels

Branch `polish/editor`, three commits plus this report. Not installed (the lead installs after merging). `node --check web/app.js` passes and `./build.sh` compiles.

## What Rex uses, and what I matched

- **Font:** Rex draws its terminals with Ghostty's renderer. The owner's Rex has no font override (`defaults read com.superlogical.rex` has none, and `~/.config/rex/init.lua` is only key bindings), so it uses Ghostty's built-in default, **JetBrains Mono**. A capture of the Rex window (taken by window id) confirms it from the letterforms. It's OFL, so I bundled it: `web/fonts/JetBrainsMono-latin*.woff2` (56 KB) plus its licence.
- **Cursor:** Rex's cursor is a thin bar about as tall as the letters, with a calm blink. Tempo's caret is now drawn the same way:
  - a 2px bar in the accent colour, about 84% of the glyph box tall (19px on 17px text, against roughly 36px before), sitting on the letters;
  - solid while you type or move, blinking (1.1s, eased) once you pause for about half a second;
  - hidden while text is selected or the window isn't focused;
  - the native caret comes back while composing with an IME or dictation, where the browser places it best.
- Rex also has cursor-trail shaders. I didn't copy those; they'd be too busy for a calm page.

## Fonts (a): the default is Mono

Settings → Type now has three fonts. Each option shows a sample line set in that font.

- **Mono** (default): JetBrains Mono, as in Rex.
- **Allo**: the variable font from allo.joshpuckett.me (OFL, 740 KB, bundled). It gets a **Roundness** slider (Sharp to soft), shown only when Allo is picked. That's its "utmost flexibility".
- **System**: San Francisco.

Every font also gets **Size** (Small / Default / Large / Larger) and **Weight** (300–700). Nothing is fetched: the update check is still the app's only network request.

To make proportional fonts work, **every position in the ledger is now measured from the rendered text** (a Range on the mirror) instead of `column × character width`. That covers the caret, bullets, guides and fold chevrons. Kerning and ligatures are off in the editor, so the transparent textarea and the coloured mirror lay text out exactly the same way. Comments stay italic only in Mono, because an italic face has different widths from the upright text in the textarea.

## Indentation (c)

- **One level has a fixed width in every font** (about 1.6× the text size, 27px at default size). The page still stores two spaces per level, so the text on disk, the parser and the other sessions' work are untouched. The editor just shows each leading space as a fixed-width tab (`tab-size` with a length, which I checked in WebKit and Chromium).
  - Copy and cut give you spaces; pasted indentation becomes tabs.
  - Caret positions map exactly between page and view (`p2v` / `v2p`).
- **Every line of an outlined page has a bullet**, at the start of its text (Dynalist-style):
  - parents' bullets are a bit larger and brighter, and leaves get a small one;
  - a page with no nesting has no bullets and looks exactly as before;
  - top-level `?` questions stay bare.
  
  This replaces the earlier "bullets only on parents" decision; `PRODUCT.md` records the change.
- **Indent guides are a little stronger** (opacity .10 instead of .07) and line up under the parent's bullet.
- **Not done:** wrapped lines still wrap to the left edge, not under their indent. A textarea can't give each line its own hanging indent. It's visible in the 360px panel (`05-editor/popover-360.png`). The real fix would mean replacing the textarea with a contenteditable editor, which is too big and risky for this pass.

## Click to focus (d)

- **Clicking any bullet opens that line as its own page** (zoom), like a link in Dynalist:
  - breadcrumbs sit above it;
  - the line itself becomes the heading, with its total;
  - the caret goes to the first line under it;
  - the page slides in from the right (0.24s) and slides back from the left.
- **The heading is editable**: typing renames the line in the page, and the zoom stays on it. Enter, ↓ or Esc moves you into the page.
- **Going back up**: ⌘[ (new; it doesn't clash, since ⌘] is Finish Block), ⌘⇧., Esc when not typing, the ‹ button, or the breadcrumbs.
- **Folding** moved to a small chevron that appears to the left of a parent's bullet while the pointer is on that line. ⌥-click on a bullet also folds.
- It works the same in the main window, the timer drawer and the menu bar panel.
- The guide, README, `OUTLINE.md` (interactions table), `PRODUCT.md` and `ARCHITECTURE.md` are updated.

## Zoom (b)

- **Keys:** ⌘= / ⌘+ zooms in, ⌘- zooms out, ⌘0 goes back to 100%. The steps are 75 / 85 / 100 / 110 / 125 / 140 / 160 / 180%, and a small percentage pill shows briefly at each step.
- **Menu:** a new **View** menu has Zoom In / Zoom Out / Actual Size.
- **How it's applied:** natively with `WKWebView.pageZoom`, so measuring stays in ordinary CSS pixels. The level is saved in `settings.zoom`.
- **Where:** the main window only. The menu bar panel and the mini timer stay at 100%; the mini timer resets to 100% while it's open and goes back when it closes. In a plain browser, the browser's own zoom does this.
- New settings (`font`, `textSize`, `edWeight`, `alloRound`, `zoom`) have defaults in `DEFAULT_SETTINGS`, so the state shape and `migrate()` are unchanged.

## Also fixed (it was there before me)

- **Buttons in the answer column missed clicks while you were typing** (split, dots, +, play). Pressing one blurred the editor, the blur re-rendered the column, and the button was replaced before the mouse came up. The original code did this too, in both engines. Those buttons now keep the editor's focus.

## Screenshots (`docs/handoff/05-editor/`)

- `mono-1240.png`, `allo-1240.png`, `system-560.png`, `popover-360.png`: your page in each font, at 2x.
- `zoomed-into-line.png`: after clicking the `ui/ux polish` bullet.
- `fold-chevron-on-hover.png`: the fold chevron on hover.
- `settings-type.png`: Settings → Type.
- `native-app-allo-125pct.png`: a native test copy with Allo at 125%.

## What I tested

I used headless **WebKit** (Playwright's build, the same engine as WKWebView) and headless Chrome, both serving the worktree, with your page from the brief plus a long note that wraps.

- **Caret position**, measured, at the start of the text, after indentation, at line ends, and in the middle of a wrapped line, on every line.
  - Covered all three fonts at 1240px, 560px and the 360px panel, in both engines. The caret's x matches the character's edge within 0.2px, and the bar sits inside the glyph's height every time.
  - Also checked after zooming into a line, in the drawer, in the panel, and after changing font and size (still 0px off).
  - One WebKit run had the caret lag for a few steps at 560px; three reruns of that case were clean, so I put it down to headless timing.
- **Bullets**: each one's right edge touches the start of its line's text in every font and width.
- **Keys:**
  - Tab and ⇧Tab, Tab after a name (` - `), Tab again (indents), Tab on a blank line;
  - Enter on an open parent (first child), Enter on an empty indented line (steps out);
  - ⌥⇧↑, ⌘⇧↵, ⌘. then ⌘[ twice, Esc;
  - ⌘Z after Tab (Chromium and WebKit; see the undo note below).
- **Click to focus:** clicking a bullet to zoom; hover then chevron to fold and unfold; editing the heading (the line in the page changed and the zoom followed it); Enter from the heading into the page, then typing there.
- **Running timer:**
  - Started a plan, opened the drawer with E and changed `15` to `10`. The running timer's items updated (`[10, 5, 30]`).
  - Clicking a bullet in the drawer zoomed in.
- **Split, dots and +:** split now opens an indented line with the caret in it. Dots log a pomodoro and + raises the estimate.
- **Settings → Type:** switching fonts, the roundness slider appearing only for Allo, and changing size, all saved.
- **Native:**
  - `./build.sh` compiles.
  - I launched the built app with `CFFIXED_USER_HOME` pointing at a scratch folder, seeded with your page, Allo, 125% zoom and update checks off, then captured only its window by id.
  - Allo loads from the bundle, `pageZoom` applies the saved 125%, and the bullets line up.
  - I quit it afterwards. Your real `state.json` was never touched.
- **No console errors** in any run. (A ResizeObserver loop warning showed up once; the fix is to re-measure on the next frame.)

## What I didn't verify (only checkable natively, by hand)

- **Pressing ⌘= / ⌘- / ⌘0 and clicking the View menu in the app.** I couldn't send keystrokes to the native app without accessibility permission. Only the saved-zoom path (page → `zoom` message → `pageZoom`) is verified natively. If WebKit didn't pass a key to the page, the menu item would still zoom by a different route, so it shouldn't zoom twice. Please try each key once.
- **The drawn caret in the real WKWebView** while typing fast, with IME or dictation, and with the window losing and regaining focus. I captured the native window idle, not typing.
- **Undo in Safari/WKWebView after Tab then ⇧Tab** undoes both. WebKit groups back-to-back edits into one undo step (I confirmed it fires two `historyUndo`s for one ⌘Z). The pre-change code does exactly the same. Single structural edits undo on their own.
- The zoom animation with Reduce Motion on (the global rule turns animations off, so it should just switch).

## Found but left alone

- **In the 360px panel, a long Start button ("Start · Testing nesting and roll up") is clipped on both sides** rather than ending in "…". The original code does this too, and it's in the dock, outside my scope.

## Open questions for you

1. **Default font:** I kept **Mono (JetBrains Mono)**, since you asked for it "like Rex". Allo is one click away in Settings → Type. Would you rather Allo were the default?
2. **Bullets on every line** once a page has any nesting, versus no bullets on a flat page. Does a page with one nested note suddenly getting bullets everywhere feel right, or should flat lines stay bare even on an outlined page?
3. **One indent level is about 1.6× the text size.** Deeper (2×) or shallower?
4. **Zoom covers the main window only**, not the menu bar panel. Do you want ⌘+ / ⌘- in the panel too?
5. **Clicking a step's bullet** (a line with nothing under it) also opens it as its own page, like Dynalist, where Start then runs just that step. Is that useful, or should only parents open?

## Owner's answers (2 Dec 2026)

- **Default font:** Mono stays.
- **Bullets:** only nested lines get them. Parents keep theirs even at the top level, because clicking it is how you open or fold them. Top-level lines with nothing under them (`Website - 1`, `? left`) are now bare. Checked in WebKit and Chrome on your page, whole page and zoomed.
- **Indent width:** unchanged.
