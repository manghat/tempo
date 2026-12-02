# Session 6 report: pages as Markdown files, import and export

Branch `polish/markdown`. Not pushed, not merged, not installed (`./build.sh` only, as the brief asked). The owner's `state.json`, `~/Documents` and the installed app were never written to. Every native test ran on a copy in a scratch `CFFIXED_USER_HOME`, and each test copy was quit afterwards.

## What changed
- **Every page is a `.md` file** in `~/Documents/Tempo/`. Settings → Pages shows the folder and has Show in Finder, Change…, Import…, Export all…. The files are the source of truth for pages. `state.json` (shape `v: 4`) keeps settings, `current`, `pomoStreak`, the running timer and a **safety copy of every page**; when the copy and a file disagree, the file wins (written up in ARCHITECTURE).
- **File menu**: Import Markdown… (⌘O), Export Page as Markdown… (⇧⌘E), Export All Pages… (makes a `Tempo pages <date>` folder), Show Pages in Finder. Dropping `.md`/`.markdown`/`.txt` files on the window imports them. In a plain browser, pages stay in localStorage: Export downloads a `.md`, Export all downloads a `.zip` (a small stored-zip writer, no library), and Import uses a file picker. ⌘O and ⇧⌘E work there too.
- **Edits made outside Tempo** show up live (FSEvents, plus a rescan when Tempo comes to the front). New files become pages, deleted files remove their page (and end the timer if it was on that page), a rename in Finder renames the page, and a copy in Finder becomes a second page.
- **Migration** on first launch: back up `state.json`, write every page, check each reads back identically (in JS) and byte for byte (native), and only then switch. If anything fails, nothing switches, Settings → Pages says why, and it tries again next launch.
- Docs: `docs/ARCHITECTURE.md` has a new section "Pages on disk" (format, rules, storage flow, migration, import/export), plus updated State and bridge sections. Also updated: `docs/PRODUCT.md` (decisions), `README.md`, and one line in `site/index.html` "Good to know".
- Test: `tests/markdown.test.mjs` runs the real Parser/Outline/Markdown sections of `web/app.js`, with no copies.

## The format, with an example
```markdown
---
tempo: 1
id: xb3bemk8
kind: project
created: 2026-11-28T16:01:56.429Z
progress:
  development › functionality › ui/ux polish: 1
folded:
  - marketing plan
---
- [ ] Development - 2
  - [ ] functionality - 1
    - [ ] testing nesting and roll up - 1
    - # roll up already does not work as intended 
    - [ ] ui/ux polish - 2
      - cmd + / - for zoom 
- [ ] Website - 1 
- [ ] Marketing plan - 2
  - [ ] pricing strategy - 1
```
(This is the owner's real "Tempo Timer" page, as the migration wrote it in the scratch home.)

The rules per line (the full table is in ARCHITECTURE):
- Open task → `- [ ] `; checked (`✓ `) → `- [x] `; a comment at the left edge stays `# …`, which other apps show as a heading; a line that's already a numbered list or `•` stays as is; anything else (notes, `?`, `(notes)`, links, indented `#`, a line already starting with `- `) → `- ` + line. Indentation, tabs or spaces, is kept verbatim in front of the marker.
- Reading strips exactly what writing added. The writer reads back every line it writes and falls back to a `+ ` escape whenever the nice form wouldn't survive (for example a line typed as `[x] Task`). So the round trip is exact by construction, not by careful case lists.
- **Comments vs headings:** in files Tempo wrote (`tempo:` in the front matter), `#` is a comment. In any other Markdown file, `#`/`##` headings become parents with what follows indented under them, list markers go, `- [x]` becomes `✓`, and code fences are kept. A foreign file is converted once; after that it carries `tempo: 1`.
- Front matter keys Tempo doesn't know (`tags:`, `aliases:`) are kept and written back unchanged. Bad values are ignored, never fatal. The file ending with or without a final newline, and CRLF, both read the same.

## Calls I made (and where I differ from the brief)
1. **Typing vs an outside edit to the same page.** The brief said "without clobbering what the user is typing". My first version held the outside change until you paused and then applied it (or dropped it if you'd typed since). The browser test showed the cost: it either moved the text under the caret or silently threw away the other app's edit. Now, if you typed in that page in the last 2s, **your version stays and is written to the file, and theirs becomes a separate page, "Name (edited elsewhere)"**. Nothing is lost either way. Edits arriving when you're not typing apply directly.
2. **state.json keeps a safety copy of the pages.** The files win. The copy is used only when the folder can't be read, or for a page whose last write wasn't confirmed (`S.unsynced`). If *every* file disappears at once (an unmounted sync folder, say), Tempo treats it as a hiccup and writes the pages back rather than deleting them all.
3. **Deleting a page moves its file to the Trash**, never `rm`. Native also never overwrites a file whose `id` belongs to another page: it picks `Name 2.md`.
4. **Before Tempo first rewrites a file it didn't write** (adding front matter and list markers), the original is copied to `~/Library/Application Support/Tempo/originals/`.
5. **Only the main window writes** what it found on disk at boot; the menu bar panel just reads (one writer, no races). Both send their own edits through the normal `save`.
6. **Files without front matter** get a stable id derived from the file name until the first write, so both views agree on it.

## What I tested, and how
**Round trip** (`node tests/markdown.test.mjs [state.json…]`), all with zero differences:
```
samples: 6/6 pages identical                 (sample plan/project, placeholders, empty page)
docs and site: 77/77 pages identical         (the OUTLINE.md example, every multi-line text in site/demo.js)
edge cases: 6/6 pages identical
edge lines alone and indented: 76/76         (each tricky line on its own, and under a parent)
names and keys: 16/16 pages identical        (/ : in names, leading dot, 120 chars, 70 emoji, YAML words,
                                              quotes, progress keys with : # " ' › emoji, 0 and 0.5 values)
state real/state.json: 3/3 pages identical   (a copy of the owner's live state)
All 525 checks passed
```
The edge lines cover `#`/`##`/`#nospace`/`//`, indented `#`, `?`, `(notes)`, URLs with `#` and `?`, `- findings - /Users/...`, `- [ ]`/`- [x]`/`*`/`+` already in the text, `[x]`/`[X]`/`[ ]`, `✓`/`✔`/`✓` without a space, `1.`/`2)`/`10.`/`•`, `---`/`***`/`>`/fences, 3-space and 4-space indents, tabs, mixed indents, trailing spaces, whitespace-only lines, nbsp, emoji units, unicode dashes. I also ran the test against every page in the owner's five `state.backup-*.json` files (read-only): 3/3 identical in each. To check the test can actually fail, I ran it against a copy of `app.js` with the `+ ` fallback removed, and it fails on `[x] bracket done - 2`.

**Native app** (built with `./build.sh`, run as a copy under a scratch `CFFIXED_USER_HOME`, captured by window id):
- Migration on a copy of the real `state.json`: the backup `state.backup-…-pre-markdown.json` is byte-identical to the original; 3 files written; reading each file back with `fromMarkdown` matches its page exactly; `v: 4`, `onDisk: true`, `unsynced: []`; the paused timer was kept.
- An outside edit (appending lines, one without a bullet) appeared within 1.5s, and Tempo didn't rewrite the file.
- Finder rename (`P0.md` → `Priorities.md`) renamed the page. A Finder copy became its own page with a new id. A new foreign file with headings became a nested project page, with its original saved in `originals/`.
- Removing a file removed its page. Removing the running timer's file ended the timer cleanly. Putting a file back brought the page back. Delete-then-recreate within 0.5s (how some editors save) didn't drop the page and applied the edit.
- A graceful quit right after an outside edit: `state.json` had it. On relaunch no file was rewritten (mtimes unchanged), no duplicates, no second backup.
- Fresh install (empty home): the sample pages were written as `Today.md` and `Launch.md`, with `onDisk: true`.
- A window capture shows the main window with the migrated and edited pages.

**Browser** (Chromium via Playwright, the real `web/` plus a stand-in for the Swift side that keeps a folder in memory, seeded with a copy of the real state):
- Migration message, typing (only the changed page is sent), renaming the page renames the file (`P0 renamed: now` → `P0 renamed- now.md`, exact name kept in front matter), an outside edit to another page, an outside edit while typing (the fork above: the editor keeps your text, `P0.md` has it, `P0 (edited elsewhere).md` has theirs), an outside edit after a pause (applied in the editor), the timer's page removed outside (run ends), a new file appearing, import (an id clash gets a fresh id, front matter kept), export page/all, delete (the file goes to the trash list), `Tempo.flush()` (returns the pending save with the page; a second call returns null).
- A running timer survives renaming its page (same `docId`, still running). The menu bar view (`?view=pop`) shows the same pages and sends no writes at boot.
- Plain browser: ⇧⌘E downloads `Tempo Timer v2.md`, and Export all downloads `Tempo pages 2026-12-01.zip`, which `unzip -t` passes; each file in it reads back as a Tempo page. Settings → Pages shows "Saved in this browser".
- `node --check web/app.js` passes. `./build.sh` builds with no warnings from my code.

## Not tested
- **The macOS privacy prompt for `~/Documents`.** Test runs used a scratch home under `/private/tmp`, which never triggers it. On the real app, macOS may ask "Tempo would like to access files in your Documents folder". If the owner says no, listing fails, nothing migrates, and Settings → Pages shows the reason. The pages stay safe in `state.json`, but the files won't appear until access is allowed. **This is the first thing to watch on install.**
- In the native app, none of these UI paths were clicked: the open and save panels (Import, Export, Export All, Change folder), drag-and-drop onto the window, Show in Finder, the menu bar popover. I only drove the web side of each in the browser. I didn't type into the native app (to keep the owner's other windows out of it), so typing then ⌘Q was tested in the browser plus a native graceful quit, not as one native run.
- iCloud placeholder files (`.Name.md.icloud`), a folder on a removable or network disk going away mid-run, a read-only folder.
- A plan page edited outside Tempo *while its plan is running* (the code calls the same `scheduleRunSync` as typing, but I didn't run it).

## Risks
- **Merging with 04 and 05.** I touched `onDocText` (one line), `deleteDoc` (one line), `external()` (two lines), the keys handler (two browser-only lines), Boot, Settings (`openSettings` + the new group in `index.html`), and `buildMainMenu` (File menu). 05 adds a View menu next to it, so expect a small textual conflict there. The new code lives in new sections (`// Markdown`, `// Pages on disk` in app.js; `// MARK: - Pages on disk` in main.swift). The test extracts sections by their banner names, so renaming `Parser`, `Outline`, `Syntax colour` or `Markdown` breaks it loudly.
- **Parser changes from 04** only change whether a line is written as `- [ ] ` or `- `. The round trip stays exact, because the writer verifies every line.
- The owner's `- findings - /Users/...` line is written as `- - findings - …`, which some viewers render as a nested bullet. It reads back exactly.
- A foreign `.md` dropped into the folder is converted (front matter added, list markers normalised) the first time Tempo sees it. The original is kept in `originals/`, but pointing Tempo's folder at an existing notes vault would convert every Markdown file in it.
- Page ids that start with a digit are written quoted (`id: "0ox082dk"`). This is harmless, just less tidy.

## Questions for the owner
1. When a page is edited in another app while you're typing in it, is a separate "(edited elsewhere)" page the right outcome? The alternative is to merge them line by line, which is more magic and riskier.
2. Should pointing Tempo at a folder with existing Markdown notes (an Obsidian vault, say) convert them all into pages, or only show files Tempo made plus ones you import?
3. Should plans and projects go in subfolders (`Plans/`, `Projects/`)? Today it's one flat folder, and the kind is in front matter.
4. Is `~/Documents/Tempo` the right default, or would you rather have it in iCloud Drive (`~/Library/Mobile Documents/…`) so the pages sync out of the box?
