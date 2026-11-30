# Session 3 report: release and launch page

## What changed

### 1. Installed app
- Before I changed anything, `~/Applications/Tempo.app` already matched the source: `diff -rq web …/Resources/web` showed no differences, and `Info.plist` was identical.
- `web/` and `mac/` are unchanged this session. I still finished with `./build.sh --install`, as `CLAUDE.md` asks.
- I backed up your state first: `~/Library/Application Support/Tempo/state.backup-20261130-100536-pre-launch.json`. The state shape didn't change.

### 2. Docs
- **`README.md`** is rewritten around what someone new needs:
  - what Tempo is, with an example page and its answers
  - install requirements: Apple silicon, macOS 13+, Xcode Command Line Tools
  - an honest status: ad hoc signed, not notarised, arm64 only, no download
  - where your data lives
  - a full syntax table, the outline interactions table, the keys
  - how it's built, and how to open the launch page
- I checked the keys against `web/app.js` and the menu in `mac/main.swift`, the rest words against `BREAK_RE`, and the menu bar styles and "Words" wording against `main.swift`. Everything matches.
- **`docs/PRODUCT.md`**: a "Launch page" section. The signing known gap now also says the build is arm64-only.
- **`docs/ARCHITECTURE.md`**: a "Launch page (`site/`)" section. It covers what `site/demo.js` copies from the app, what it leaves out, and that it must follow syntax changes.
- **`CLAUDE.md`**: `site/` added to Layout. That was the only edit to it.

### 3. Launch page: `site/`
`index.html`, `site.css`, `demo.js`, `icon.png`, `favicon.png` and `sounds/` (the 8 focus and break cues, copied from `web/sounds/`).
- **No build step, no external requests, no trackers, no web fonts.** I grepped for external URLs and found none. The page is about 117 KB; sounds load only when someone clicks one.
- **Hero: "Write your day like a note. It runs itself."** Under it is a live ledger in a window. It types a day plan in itself, answers each line (start times, durations, `? finish`, `? focus`), then starts the plan. The running line gets a countdown and the fill band behind it.
  - The dock has Pause/Resume and Finish block.
  - It's a real editor: change numbers, add lines, Tab after a name types ` - `, Enter keeps your depth, ⌘↵ starts or pauses, ⌘⇧↵ checks off.
  - Clicking it mid-typing finishes the text and doesn't auto-start.
- **Two jobs, one page:** an editable plan card and project card. In the project card:
  - Dots log pomodoros, and the play button starts one.
  - "Finish" logs it.
  - Finishing a branch's last step says *Launch the website is done. All of it.* and the branch glows.
  - Over-estimates show in gold.
  - Below the cards is a syntax strip.
- **Go deeper by indenting:** a nested plan with bullets, guides, rollups and the gold `of 3h` budget. "Change 3h to 4h and the gold goes away" works.
- **A calm timer, and the menu bar:** a timer mock with a live ring, breadcrumb and note. Next to it is a menu bar strip where you can switch between all eight styles; they're drawn from the same rules as `main.swift`. It also covers the ⌃⌥Space panel, the mini timer and sleep-safe timing.
- **Sound:** the four packs, each with "Into focus" and "Break" buttons that play the real cues. The descriptions are the app's own.
- **Keys:** the 12 daily ones.
- **Get Tempo:** the honest version.
  - There's no download yet.
  - It builds from source with `./build.sh --install`.
  - The build is signed for your own Mac only and isn't notarised.
  - Requirements, then "private, small, plain text".
  - No testimonials, user counts or pricing.
  - I left an HTML comment where a "Get the source" link should go once the source has a public home.
- The demo is a deliberately small copy of the app's parser and answer rules (`site/demo.js`), not the app itself. It doesn't fold, zoom or save anything.
- Accessibility:
  - Each editor is a labelled textarea, and dots and play buttons have labels.
  - Toggle buttons use `aria-pressed`.
  - There's a skip link.
  - `prefers-reduced-motion` shows the text without typing and turns off animations.

## How to open it

```bash
cd ~/Documents/Code/products/timer
python3 -m http.server 4217 -d site   # then open http://localhost:4217/
```
Opening `site/index.html` straight from Finder should also work, since it uses no modules and makes no requests, but I only tested it over HTTP.

## What I tested

- **Browser:** headless Chrome via the Playwright library; the shared Playwright browser was locked by another session again. I took screenshots at 1360px (desktop), 820px (tablet) and 375/390px (phone).
  - No horizontal overflow at any width. No console errors or page errors.
- **Scripted interactions, all behaving as intended:**
  - interrupting the typing
  - editing 45 → 60, which re-times every later block
  - Tab after a name, then a number
  - ⌘↵ to start
  - Finish block: logs ✓ and the next block starts fresh
  - ⌘⇧↵ to check off
  - project play → Finish logs a dot; finishing a branch shows the "All of it" message
  - outline 3h → 4h clears the gold
  - every menu bar style
  - the sound files load
- **What I fixed after looking:**
  - Long sample lines were cut off on phones. I shortened them and tuned the column widths, so every task line and answer fits at 375px.
  - The keys table had its descriptions pushed far right, away from the keys. They now sit next to them.
  - The syntax strip had an orphaned item.
  - The outline copy said Tab and Enter "move lines", which they don't. It's corrected.
- **Native:** `./build.sh --install` compiled with no errors.
  - The `open` at the end of the script failed with LaunchServices -600 from my sandboxed shell, as in session 1, so the script exited 1 after copying the app. A plain `open ~/Applications/Tempo.app` launched it.
  - `cmp web/app.js …/Resources/web/app.js` matches, and `diff -rq` shows no differences.
  - I captured only Tempo's window by id: it opened with your paused "Test" timer intact.
  - `state.json` is still v3 with 3 pages and the paused run.

## Left for you to decide

1. **Hosting.** Nothing is deployed or published. Any static host works (GitHub Pages, Netlify, Vercel, your own server): upload the `site/` folder as is.
2. **Where people get it.** There's no public source or download link. Once there is one, add the button where the HTML comment sits in the "Get Tempo" section, and update the "There's no download yet" copy.
3. **Signing and notarisation.** To hand Tempo to other people you'd need:
   - an Apple Developer ID (paid membership)
   - `codesign` with that identity and the hardened runtime, instead of `--sign -` in `build.sh`
   - `notarytool` submission and stapling
   - probably a universal build (`-target x86_64-apple-macos13.0` too, merged with `lipo`), since the current build is arm64-only
4. **A domain** and, if you want link previews, an Open Graph image. I didn't add one because it needs a real hosted URL. A capture of the app with sample data, never your own, would work.
5. **Real screenshots.** The page shows the product with a live demo rather than screenshots. Your app was showing your own "Test" timer, so I didn't put any capture of it on the page. If you want screenshots, load a sample state first.
6. **Copy.** The hero line is from the brief. The footer says "A page you write on. It keeps time." Change either if it doesn't sound like you.
7. **Keeping `site/demo.js` in step** with `web/app.js` if the syntax rules change. `CLAUDE.md` and `docs/ARCHITECTURE.md` both say so now.
