# Session 5 (parallel with 04 and 06): how the editor feels — type, caret, zoom, indentation, focus

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md` (especially "Rendering → Ledger"), `docs/OUTLINE.md` and the `docs/handoff/*.REPORT.md` files first.

**You are in a git worktree on branch `polish/editor`.** Two other sessions are working in parallel: 04 (roll-up semantics: `rollup`, `ledgerRows`, parser, `site/demo.js`) and 06 (Markdown storage, import/export, `save()`/`migrate()`). The lead session merges all three. To keep merges clean:
- Your scope: `makeLedger` (mirror, textarea, gutter, bullets, guides, zoom header and breadcrumbs), the ledger CSS, the key handling for your features, the settings UI for type, and the **View** menu in `mac/main.swift`. Don't change roll-up maths, the parser's meaning, storage or `migrate()` (if you add settings, add them with defaults where settings are defaulted; that's not a shape change).
- Commit to your branch as you go (small commits, the attribution trailer from your system reminder). Don't push, don't merge into main.
- **Don't run `./build.sh --install`** (the lead installs once after merging). `./build.sh` without flags is fine for checking Swift compiles. Never touch `~/Library/Application Support/Tempo/state.json`. If you launch a native test copy, use `CFFIXED_USER_HOME` (see ARCHITECTURE "Updates → Testing") and quit it afterwards.
- Browser testing: `python3 -m http.server 4302 -d .` from the worktree, open `http://localhost:4302/web/` and `/web/?view=pop` at 360px. If the shared Playwright browser is locked by another session, drive headless Chrome yourself. Remember WKWebView is Safari's engine: avoid Chromium-only CSS.

## The owner's requests, in their words
- a. "We need to have the font and the cursor like that in Rex. Right now the cursor is a bit unaligned and too large. For font maybe we should explore https://allo.joshpuckett.me/ so that the user has utmost flexibility." (Rex is the terminal app this owner uses; you are running in it.)
- b. "cmd + / - should enable zoom."
- c. "The tab/space indentation is not quite giving the sense to me as the user that there's actually an indentation."
- d. "When the user clicks on one main heading in Dynalist it opens this particular thing as a link to focus on. This feature is not quite there."

## What the lead found (don't redo this, build on it)
- **Caret:** the ledger is a transparent `<textarea>` over a syntax-coloured `.lg-mirror`; the caret is the native one with `caret-color: var(--focus-b)`. With `--lh: 36px` on a 17px font, the native caret spans most of the 36px line, so it's tall and sits high above the text's cap height (the owner's screenshot shows it from well above the letters down to the baseline). Fix it properly: probably hide the native caret (`caret-color: transparent`) and draw your own thin bar positioned from the mirror (measure with a Range on the mirror line or a measuring span), sized to the font (roughly cap height to descender), with a calm blink that pauses while typing, like Rex's. Handle selection, IME/composition, wrapped lines, compact ledgers, the drawer and the popover, scrolling, and the caret staying put across re-renders. Find out what Rex actually uses (its cursor style and font: look in the Rex app bundle / its defaults `com.superlogical.rex` / `~/.config/rex`; you can capture a Rex window by id with `screencapture -l<id>`, never the whole screen).
- **Font:** Allo is an OFL-licensed **proportional** variable sans (derived from Inter; weight 100–900, roundness 0–100, optical size axes), `npm i allo-font` or a zip from the site/GitHub. The ledger is currently monospace, and the gutter, guides and bullets are positioned by **measured monospace column width** (`.lg-meas`), so a proportional font breaks them, and two spaces of indent become tiny. So:
  - Make the font a setting ("Type" in Settings): the Rex-like mono (default if it looks right), Allo, and the system font, plus text size. For Allo, consider exposing roundness/weight since that's its point ("utmost flexibility"). Bundle font files locally in `web/fonts/` with their licence files; no network requests (the app's only network request is the update check, by design).
  - Make every position in the ledger come from measurement of the rendered mirror, not `column × char width`, so any font works.
- **Indentation (c):** two spaces per level is too subtle, and bullets appear only on parents, so a nested leaf doesn't look nested at all (see `Development / functionality / testing…` on the owner's page: leaves sit at a deeper column with no mark). Make depth unmistakable, Dynalist-style. Options to prototype and choose between (your call, show the owner in the report): a bullet on every line inside an outline (Dynalist does this; it overrides the earlier "bullets only on parents" decision, which is fine because the owner is now asking for it, but a flat page with no indentation anywhere should stay calm); a fixed visual width per level that doesn't depend on the font (e.g. the editor view turns each level of leading whitespace into one `\t` and uses `tab-size: <length>`, with `mapEdit` restoring the page's spaces; check WebKit supports `tab-size` with a length); stronger, quieter-coloured indent guides. Wrapped lines should wrap under their indent if you can make that work (known gap).
- **Click to focus (d):** today clicking a bullet folds and ⌘-click zooms. Make it Dynalist's: **clicking a parent's bullet zooms into it** ("opens it like a link"), with breadcrumbs back up. Folding moves to a small chevron that appears on hover to the left of the bullet (and keep the keyboard shortcuts). Zoom should feel like opening a page: a short, calm transition; the zoomed branch's name sits as the heading. Consider making that heading editable (Dynalist does), Esc/⌘⇧./breadcrumbs to go back, and ⌘[ to go back a level if it doesn't clash with anything (⌘] is Finish Block in the Mac menu). Update the guide and docs where they describe clicks.
- **Zoom (b):** ⌘= / ⌘+ zooms in, ⌘- zooms out, ⌘0 resets, in the main window (and the popover if it makes sense). In the app, add View → Zoom In / Zoom Out / Actual Size in `mac/main.swift` and apply it either through `WKWebView.pageZoom` or a CSS scale variable; persist the level in settings. In a plain browser the browser's own zoom is fine.

## Do
1. Investigate Rex's cursor and font, and try Allo, in a throwaway prototype (`prototypes/editor/`) if it helps you judge. Look at it at 1x and 2x.
2. Implement a–d in the app. Keep everything working: Tab/⇧Tab/Enter/⌥⇧↑↓/⌘⇧↵, the answers column alignment (answers are positioned at each mirror line's `offsetTop`), folding and zoom across the main window, timer drawer and popover, links (⌘-click opens), the `split` nudge, live edits during a run.
3. Test in the browser at 1240px, 560px and the 360px popover, in every font, with the owner's page:
   ```
   Development - 2
     functionality - 1
       testing nesting and roll up - 1
       # roll up already does not work as intended
       updates - 2
       ui/ux polish - 2
         cmd + / - for zoom
   Website - 1
   Marketing plan - 2
     pricing strategy - 1
   ```
   Check the caret sits on the text at line starts, after indentation, at line ends, on wrapped lines and after zooming. `node --check web/app.js` after edits; `./build.sh` to check the Swift compiles.
4. Update `docs/PRODUCT.md` (decisions, including the bullet/click change), `docs/ARCHITECTURE.md`, `docs/OUTLINE.md` (interactions table), `README.md` (keys).

## When done
Write `docs/handoff/05-editor.REPORT.md`: what Rex uses and what you matched, the font options and the default you chose, how indentation and click-to-focus work now, screenshots you took (paths), what you tested, what you didn't (especially anything only checkable in the native WKWebView), open questions for the owner. Commit it on your branch. Writing it is the signal that you're finished, so write it last.
