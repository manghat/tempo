# Session 10 report: starter tags

Branch `ux/tags` (worktree `../timer-ux/tags`). Not pushed or merged. `./build.sh --install` not run (per brief).

## The starter set and why
Five tags, each answering a question you ask when picking the next block:

| Tag | Hint (shown in suggestions, sidebar tooltip, tag view) | Colour | Why it's there |
|---|---|---|---|
| `#essential` | Must happen, even if the day goes sideways | rose | The owner already uses it; first step toward "priority assignment". *What can't slip?* |
| `#quick` | Under a pomodoro. Good for low-energy moments | lime | *I have 15 minutes and no energy.* Turns a slump into a small win. |
| `#deep` | Needs a long, unbroken block. Give it your best hours | indigo | The counterpart of `#quick`; what Tempo is for. |
| `#waiting` | Stuck on someone else. Out of your head until they reply | sand | Parks open loops without deleting them; the tag view becomes a nudge list. |
| `#someday` | Not now, not forgotten | stone | Permission to park an idea, which keeps today honest. |

Left out: `#idea` (a note line already is one; overlaps `#someday`), `#urgent` (overlaps `#essential`; urgency is better as a time in a plan). Every other tag keeps the existing violet.

## Where they show up
- **Typing `#`**: tags in use first (starts-with, then contains), then unused starters with their hints; max 8; never the exact text typed. A used starter appears once, with its count and hint. Works in the main window and the menu bar panel.
- **Sidebar → Tags**: unused starters listed faintly (count 0) after the tags in use. A **Hide** button by the heading turns them off (`settings.tagStarters = false`); Settings brings them back. I chose an explicit dismiss over "hide after N uses": predictable, and five faint rows are cheap. Clicking a starter opens its tag view with the hint and *Add #someday to any line… and it shows up here.*
- **Tag view**: the title, sub-tag chips and the tags inside listed lines take the tag's colour; the hint sits under the title.
- **`?` guide**: a new row, `Rewrite onboarding #deep → tags to start with: #essential #quick #deep #waiting #someday…`, chips in colour.
- **Settings → Tags** (new group after Type): each tag with a colour dot (click to cycle), editable name and hint, ✕ to remove; *Add a tag*; *Reset to the starter set* (two-click confirm); *Show unused tags in the sidebar* switch. The intro says renaming doesn't change pages. Bad names (a space, a leading digit) or duplicates shake and revert. Enter commits a field without closing the dialog.

Using a starter tag works exactly like any tag: filter, tag view, nesting (`#deep/writing` takes `#deep`'s colour), counts. No hidden behaviour.

## Storage
`settings.tags: [{ name, hint, color }]` and `settings.tagStarters: true`, both in `DEFAULT_SETTINGS`; `migrate()` and the state shape are untouched. An existing settings file with neither key loads with the defaults (tested). `starterTags()` cleans hand-edited lists.

## For 08 (`ux/editor`): two things to keep
1. **Call site in `acItems` (inside `makeLedger`), the one-line change I made:**
   ```js
   if (kind === 'tag') return tagSuggestions(q);
   ```
   (Replaced the inline `tagIndex().filter(...).slice(0, 8).map(...)`.) Items keep the same shape (`insert`, `label`, `sub`), plus `t` and `starter: true` on unused starters, if the popup wants to style them (e.g. `.ac-it` with `data-t` for a colour dot).
2. **Tag colour hook in `decorate`, not changed by me.** Today the editor's tags are all violet. To tint them, change the last `.replace` in `decorate` to:
   ```js
   .replace(TAG_RE, (m, pre, t) => `${pre}<span class="hl-tag" data-t="${t.toLowerCase()}">#${t}</span>`);
   ```
   Colour only (CSS sets `--tag` through `[data-t="…"]`), so the mirror's widths don't change. Once that's in, `tintTags()` in `// Links and tags` becomes redundant and can go (it adds the same attribute to `hlLine` output outside the editor). **Keep `.hl-tag` plus `data-t="<lowercased tag>"`.**

Also new in `// Links and tags`: `starterTags`, `starterOf`, `tagSuggestions`, `applyTagTints`, `tintTags`, `TAG_COLORS`, `TAG_NAME_RE`, `cleanTagName`. For 09: I changed only `tagsHTML()`, not `renderSide`. The *Hide* action is `ACTS.hideStarterTags`. In `renderHome` the guide cache key now includes the starter list (one line), so edits from the other window refresh it.

## Screenshots (`docs/handoff/10-tags/`)
`sidebar-fresh-{dark,light}.png` (new user), `suggest-{dark,light}.png` (typing `#e`), `tagview-quick-{dark,light}.png`, `tagview-someday-empty.png`, `guide-{dark,light}.png`, `settings-tags-{dark,light}.png`, `pop-360-suggest.png`.

## Tested
- `node --check web/app.js`; `node tests/markdown.test.mjs`: 525 checks pass.
- `tests/outline.html`: 38 of 38 pass in Playwright WebKit and Chromium, including the new check *tags · # suggests tags in use first, then starter tags…* (order, hints, starts-with before contains, no duplicates, defaults for an old settings file, list cleaning, sidebar on/off).
- Browser, 1240px main window and 360px `?view=pop`, both themes, WebKit and Chromium: fresh sidebar shows the five faint starters; `#e`/`#q` suggestions; picking `#quick` with Enter; sidebar moves it to "in use"; tag views for used and unused tags; title and guide colours (computed colours checked per theme); Settings → Tags rename (`#Later` → `later`), invalid and duplicate names rejected, colour cycle, add, hint edit, remove, persistence across reload, page text unchanged after rename, reset, switch off, the sidebar Hide; an old settings file without `tags`. No page errors.
- Not tested: the native app (no install, per brief); keyboard-only use of Settings → Tags beyond Enter; screen readers.

## Open questions for the owner
1. Should `#essential` do something: sort first in a page filter or the tag view, or get a mark in the dock or the timer's "next" pick? (Nothing does now.)
2. Should `#quick` and `#deep` connect to time? For example, a nudge when a `#quick` task is estimated over one pomodoro, or `? next` preferring `#quick` late in the day.
3. Are five faint rows in the sidebar right, or should they hide on their own after you've used, say, three tags?
4. Is the menu bar panel OK with suggestions only (no tag list there, as before)?
