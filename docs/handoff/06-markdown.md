# Session 6 (parallel with 04 and 05): pages as Markdown files, import and export

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md` (State, Native bridge, Updates), `docs/OUTLINE.md` and the `docs/handoff/*.REPORT.md` files first.

**You are in a git worktree on branch `polish/markdown`.** Two other sessions are working in parallel: 04 (roll-up semantics: parser, `rollup`, `ledgerRows`, `site/demo.js`) and 05 (editor feel: fonts, caret, zoom, indentation, bullets, the View menu). The lead session merges all three. To keep merges clean:
- Your scope: the `// State` section (`load`, `save`, `writeNow`, `migrate`), doc create/delete/rename, the native bridge for storage, a **File** menu (Import…, Export…, Show Pages in Finder) and a "Pages" or "Storage" section in Settings, in `web/app.js` and `mac/main.swift`. Don't change the parser's meaning, roll-ups, the ledger's rendering or the View menu.
- Commit to your branch as you go (small commits, the attribution trailer from your system reminder). Don't push, don't merge into main.
- **Don't run `./build.sh --install`** (the lead installs once after merging). `./build.sh` without flags is fine.
- **The owner's data is sacred.** Never read-modify-write `~/Library/Application Support/Tempo/state.json` or anything in the owner's real Documents folder from a test. Test the native app only with `CFFIXED_USER_HOME=<scratch dir>` (see ARCHITECTURE "Updates → Testing") and quit that copy afterwards. You may *copy* the real `state.json` into your scratch home to test the migration on real data. Never `rm -rf`.
- Browser testing: `python3 -m http.server 4303 -d .` from the worktree, open `http://localhost:4303/web/`. If the shared Playwright browser is locked by another session, drive headless Chrome yourself.

## The owner's request, in their words
"We should be able to export and import as markdown files (and everything should be saved ideally as markdown files)."

## The lead's calls (push back in your report if you find they're wrong)
- **Each page is a `.md` file**, and the files are the source of truth for page text. Default folder: `~/Documents/Tempo/` (visible, easy to back up or sync, and openable in any Markdown editor). Settings shows the folder, "Show in Finder", and lets the owner choose another folder.
- **What isn't text goes in YAML front matter** at the top of each file: `id`, `kind` (plan/project), `progress` (pomodoros logged per line key), `folded`, `zoom`, `created`. Keep it small and readable; a human editing the body in another app must not break anything. File name = page name (sanitised, unique); renaming the page renames the file.
- `state.json` keeps settings, `current`, `pomoStreak` and the running timer `run` (which refers to a page by `id`). Decide whether it also keeps a copy of the docs as a safety net; if it does, the files win on conflict, and say so in ARCHITECTURE.
- **Migration:** on first launch of this build, write every existing page to a `.md` file, verify each one reads back identically (text, progress, folds), and only then switch. Back up `state.json` first (`state.backup-<date>-pre-markdown.json`). Never delete the old data. Bump the shape version and extend `migrate()`.
- **Edits made outside Tempo** (in another editor, or a sync service): native watches the folder and pushes changes into the web views through the existing `Tempo.external(state)` path, without clobbering what the user is typing. New `.md` files dropped into the folder appear as pages; deleted files disappear (with the running timer handled sanely if it was on that page). A file with no front matter is a new project page (or plan if obvious), and gets an id on first save.
- **Writes are atomic** (write temp + rename) and debounced like `save()`; ⌘Q still flushes (`Tempo.flush()`).
- **The body format: readable as Markdown, lossless round trip.** This is the hard part; design it carefully and write the rules in ARCHITECTURE:
  - Tempo's page text is indented lines. Plain indented lines render as mush in Markdown viewers, so consider writing an outline as a Markdown list: each non-blank line becomes `- ` at its indent, tasks as `- [ ] Task - 2`, checked lines (`✓ `/`[x] `) as `- [x] Task - 2`. Reading strips exactly what writing added, so a line that already started with `- ` (the owner has `- findings - /Users/...` in a page) survives.
  - `#` starts a **comment** in Tempo but a **heading** in Markdown. Writing must preserve comments losslessly; reading a foreign Markdown file should treat `#`/`##` headings as parents (top-level lines with what follows indented under them), not as comments. Find a rule that does both and document it.
  - `?` questions, `(notes)`, links, blank lines, tabs vs spaces, trailing spaces, 3-space indents and numbered lists must all round-trip. Write a test that round-trips every page in the sample data and the owner's real pages (copied) and fails on any difference.
- **Import / export:** File → Import Markdown… (one or more `.md`/`.txt` files become new pages; dropping files on the window does the same), File → Export Page as Markdown…, and Export All (a folder or zip of `.md`). In a plain browser, export downloads a `.md` and import uses a file picker. With the folder storage, "export" is mostly "here's the file", but keep it: it's how people share one page.

## Do
1. Design the format and storage, write it into `docs/ARCHITECTURE.md` (new section "Pages on disk") before building.
2. Implement native storage, watching, migration, import/export, settings; and the browser fallback (localStorage, plus download/upload for import/export).
3. Test: round trip on every page (sample + copies of the owner's real pages); migration on a copy of the real `state.json` in a scratch home; external edit while the app is open; rename, delete, new page; ⌘Q flush; a running timer surviving all of it; the menu bar popover seeing the same pages. `node --check web/app.js`; `./build.sh`.
4. Update `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `README.md`. The launch site's "how it works"/FAQ (`site/index.html`) may mention pages are Markdown files if it has a natural place; keep it short.

## When done
Write `docs/handoff/06-markdown.REPORT.md`: the format with an example file, the storage and migration design, what you tested and how (with the exact round-trip results), what you didn't, risks, open questions for the owner. Commit it on your branch. Writing it is the signal that you're finished, so write it last.
