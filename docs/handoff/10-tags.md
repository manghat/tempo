# Session 10 (parallel with 08 and 09): tags you can see before you use them

You're working on Tempo, a macOS timer driven by plain text. Read `CLAUDE.md`, `docs/PRODUCT.md` (especially "Tags and links"), `docs/ARCHITECTURE.md` ("Links and tags") and `docs/OUTLINE.md` ("The psychology") first.

**You are in a git worktree at `../timer-ux/tags` on branch `ux/tags`.** Work only here. Another agent is editing `main` in `../timer`: never touch that checkout. Two sessions run beside you:
- **08 (`ux/editor`)** is rebuilding the editor inside `makeLedger` (including the `[[`/`#` suggestion popup UI) and `hlLine`/`decorate`. **Don't edit inside `makeLedger`, `hlLine` or `decorate`.** The `#` suggestions call `tagIndex()` (around `web/app.js:2148`). To change what they offer, add a function in `// Links and tags` (e.g. `tagSuggestions(q)`) and change only that one call site, a one-line change 08 will merge around. Mention it in your report.
- **09 (`ux/shell`)** owns `renderSide`, the dock, the focus view and global keys. You own `tagsHTML()` (the sidebar's tag list) but not the sidebar around it.

**Your scope:** `// Links and tags` (outside `makeLedger`), `tagsHTML`, the tag view (`#tagView`), `DEFAULT_SETTINGS`, the Settings dialog (a Tags section), tag colours in CSS, the `?` guide's tag row, docs. Don't change the parser's meaning, roll-up, storage or `migrate()`; new settings go in `DEFAULT_SETTINGS` (not a shape change).

Rules: commit to your branch as you go (small commits, the attribution trailer from your system reminder). Don't push or merge. **Don't run `./build.sh --install`**. Never touch `~/Library/Application Support/Tempo/` or the pages folder. Browser testing: `python3 -m http.server 4401 -d .` from your worktree, `/web/` at 1240px and `/web/?view=pop` at 360px, in Playwright WebKit and Chromium.

## The owner's request
3. "Tags: we should have a predefined list to start off with so that the user knows these are available."

North star: the user's psychology and delight. Creative freedom, but keep it small: a starter set that teaches what tags are for, not a taxonomy.

## Think it through
- **What the starter tags are.** 5–7, each earning its place for someone planning focused work and projects. The owner already uses `#essential` and has "Priority assignment" on their list. Candidates to weigh: `#essential` (must happen), `#quick` (under a pomodoro, good for low-energy moments), `#deep` (needs a long uninterrupted block), `#waiting` (blocked on someone), `#someday` (not now, not forgotten), `#idea`. Pick the set and say why each is there; skip anything Tempo can't make useful.
- **Where people meet them:** typing `#` shows them even before they've been used (starter tags after the ones in use, each with a one-line hint); the sidebar's Tags section lists them faintly (count 0) so the feature is discoverable, without cluttering a sidebar for someone who never uses tags (consider: show the starters until the user has used tags a few times or dismisses them); the `?` guide.
- **Colour:** a quiet colour per starter tag (in both themes; accent text uses darker inks on light, see `:root[data-theme="light"]`), so `#essential` reads differently from `#someday` at a glance. Colour comes from CSS only (no width change: the mirror and editor must stay aligned). Coordinate the class name with how `decorate` draws tags today and note the hook 08 should keep (`.hl-tag` plus a `data-tag` or a class per tag); if `decorate` needs a change to emit it, describe the exact change in your report instead of making it.
- **Editable:** Settings → Tags lists the starter set; rename, remove, add, reset to defaults. Stored as `settings.tags` (default in `DEFAULT_SETTINGS`). Renaming a starter tag there doesn't rewrite pages (say so in the UI).
- Don't give tags hidden behaviour (sorting, scheduling) in this pass; if one tag clearly should do something (e.g. `#essential` shown first in a page filter), list it as a question for the owner.

## Done means
- New users and the owner see the starter tags in `#` suggestions, the sidebar and the guide; using one works exactly like any tag today (filter, tag view, nesting).
- Settings → Tags works and persists; existing settings files load with the defaults.
- `node --check web/app.js`, `node tests/markdown.test.mjs`, `tests/outline.html` pass. Add a check in `tests/` for the suggestion ordering.
- Docs: PRODUCT ("Tags and links": the starter set and why), ARCHITECTURE, README if it lists tags, `site/demo.js` only if its tag colouring should match.

## When done
Write `docs/handoff/10-tags.REPORT.md`: the starter set and the reasoning, where they show up, screenshots (paths), the exact call-site change for 08 to keep, what you tested, open questions for the owner. Commit it on your branch (copy this brief in too). Writing the report is the signal you're finished, so write it last.
