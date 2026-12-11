# Outlining in Dynadoro

The owner asked for Dynalist-style depth: indent to go deeper into any line and flesh it out, while keeping the Numi-style ledger, the timer and the pomodoros. This doc is the design. It is the reference for `web/app.js` (`// Outline` section) and `prototypes/outline/`.

## The one rule: indentation is the structure

The page stays a notepad. There is no hidden tree. A line belongs to the nearest line above it that is indented less. That's all.

```
Launch the website                    3:10 pm  4h 10m
  Write the copy                               1h 15m
    Hero and pricing - 45
    About page - 30
  Build - 2h
    rough is fine, ship then polish
  break (walk) - 15
  Deploy - 20
? finish                              if you start now, 7:20 pm
```

- A line with indented lines under it is a **parent**. Its children can be tasks, notes, questions, anything.
- A **step** is a task with no task under it. Steps are what the timer runs and what pomodoros are logged against.
- A **branch** is a parent that has steps somewhere under it. It runs nothing itself; it adds up what's beneath it.
- Indented notes under a step are still its notes and follow it into the timer, exactly as before.
- A level is two spaces in the page. The editor shows each leading space as a fixed-width tab, so a level looks the same width in every font; tabs pasted or typed elsewhere still count as indentation.

Existing pages keep working: a flat list has no parents, so nothing changes. The only behaviour change is that an indented *task* under a task is now a step inside it, not a separate block after it.

## How numbers relate up the tree

**A parent's own number is its size until it's broken down.** A parent counts the larger of its own number and what its children add up to: `max(own, children)`. (Decided Dec 2026, replacing "budget, never an override"; the reasoning is in "Why this model" below.)

- **No number of its own:** it adds up its children.
- **Children add up to less (`Marketing plan - 2` with one step of 1):** it still counts 2. The part not split into steps yet shows as a quiet **`1 spare`** next to it. Click it to open a line for the next step at the end of the branch.
- **Children add up to more (`functionality - 1` with steps of 1, 2, 2):** it counts 5, and **`4 over`** shows in gold. Gold, never red: information, not failure.
- **The same:** it counts its number and nothing extra shows.

In the text, a parent's own number is drawn as an **estimate**: muted with a dotted underline, or gold with a dotted underline when the steps add up to more. It never looks like the total. The total is always in the answer column, so the column and the text can't seem to disagree.

Totals are recursive: in a project each parent counts `max(own, children)` of its direct children's sizes, so a middle level's spare time is counted once, at that level. The page total (dock, sidebar, `? left`, `? done`) is exactly what the top-level lines show in the column.

**Projects and plans differ in one place: what spare time counts for.**
- **Project** (a backlog): spare pomodoros count in the totals and in `? left`, but there's nothing to start for them. Pomodoros attach to specific work. A branch with spare pomodoros isn't done until you add the steps or check it off.
- **Plan** (a schedule): only steps run. A parent's spare time is shown on its row (`2h 15m spare`) but isn't scheduled, so a plan parent counts what its steps add up to, and later start times move up as you split (owner's call, Dec 2026: an earlier build ran spare time as its own block). A plan branch is done when its steps are.

**Pomodoros logged before a split are kept.** If `Research - 3` had 2 logged and you indent steps under it, those 2 count toward the branch's done and toward what its children add up to. Indent `summarize - 1` under it and it adds up to exactly 3; indent two steps of 1 and it's `1 over`.

**Progress keys.** Logged pomodoros are keyed by the step's name, prefixed by its parents' names (`build › auth`). Top-level keys are unchanged, so existing progress carries over with no migration. Renaming or restructuring by typing carries progress along by matching lines; moving a line with ⌥⇧↑/↓ carries it along exactly. Nothing is ever deleted from `progress`.

### Why this model

The old rule ("a parent's number is a budget, never an override") produced two visible bugs on the owner's own page:
- `Development - 2` showed `of 2` and `1/5` next to it. The text said 2, the column said 5, and "of 2" was too small to explain the gap.
- `Marketing plan - 2` with one step of 1 showed `0/1`. The 2 the owner wrote **vanished**, and the page total (7) didn't match the top-level numbers in the text (5).

`max(own, children)` fixes both, and fits how people actually plan:
1. **Starting to split never shrinks the plan.** You write `Marketing plan - 2`, then the first piece you can see, `pricing strategy - 1`. Under the old rule the project lost a pomodoro the moment you started being specific, which punishes exactly the behaviour we want. Now the total stays honest and the rest is visibly spare.
2. **The spare part is a nudge, not a nag.** It's quiet, in the parent's own row, and one click opens a line for the next step. It is the "smallest next step?" question from `first step?`, asked at the moment it matters: when a branch still has room but nothing runnable.
3. **Going over is still the estimate-vs-actual moment.** Gold `4 over`, with the original guess still visible (and gold) in the text, so you learn how you estimate without being told off.
4. **Nothing celebrates early.** In a project, a branch with spare pomodoros isn't done when its last written step is. The page doesn't say "Marketing plan is done. All of it." while half of it was never written down. Check it off when you decide it's finished; that records the honest `1/2`.
5. **One number per line, and they add up.** The column for each top-level line adds up to the dock and the sidebar. A reader never has to reconcile two totals.

## Roll-up, case by case

"Counts" is what the line contributes to its parent and to the page totals (dock, sidebar, `? left` / `? done`). A bare number is pomodoros in a project and minutes in a plan; `p`, `m` and `h` mean the same on both. A parent counts its children **in its own unit** (its own number's, else the page's default): one pomodoro is `pomo` minutes of focus, and the breaks between pomodoros aren't effort. The exception is a plan parent in `h`/`m`: it's a box of clock time, so breaks count in it. Each case is checked in `tests/outline.html`.

### Projects

| Case | Text | Answer column | Counts | Done means | Timer runs | Fold / zoom |
|---|---|---|---|---|---|---|
| Parent without a number | `Launch` / `  Copy - 2` / `  Build - 3` | bar, `0/5` | 5 | every step done | its steps, in order | folded: same row. Zoomed: heading `0 / 5 pomodoros` |
| Parent number = steps | `Launch - 5` + steps of 2, 3 | bar, `0/5`; `5` drawn as an estimate | 5 | every step done | its steps | same |
| Parent number > steps | `Marketing plan - 2` / `  pricing - 1` | `1 spare` (click: new step line), bar, `0/2` | 2 | its steps done **and** nothing spare, or checked off | its steps; nothing for the spare part. When they're done the dock says *Add a step to start*, and the ready screen says the rest isn't split yet | heading `0 / 2 pomodoros · 1 spare` |
| Parent number < steps | `functionality - 1` + steps of 1, 2, 2 | gold `4 over`, bar, `1/5`; `1` in gold | 5 | every step done | its steps | heading `1 / 5 pomodoros · 4 over` |
| Number and only notes under it | `ui/ux polish - 2` / `  cmd + / - for zoom` | dots, `1/2` (it's a step; its notes follow it into the timer) | 2 | dots full or checked | itself | it has a bullet because it has children. Zoomed: heading `1 / 2 pomodoros`, the notes are the page |
| Numbered and un-numbered children | `Launch - 6` / `  Copy - 2` / `  Build` / `    api - 2` / `  ideas for later` | Launch: `2 spare`, `0/6`. Build: `0/2` | Launch 6; Build 2; the note nothing | as above | Copy, then api | — |
| Deep nesting, numbers on some levels | `A - 10` / `  B` / `    C - 6` / `      D` / `        e - 1` / `        f - 2` | D `0/3`; C `3 spare` `0/6`; B `0/6`; A `4 spare` `0/10` | page 10 (7 spare in all) | as above, at each level | e, f | each level's heading uses its own numbers |
| Pomodoros logged before it got children | `Research - 3` (2 logged) then `  read - 1`, `  summarize - 1` | `1 over`, `2/4` | 4 (the 2 logged + 2) | steps done | read, summarize | — |
| Progress on a child of a checked parent | `✓ A` / `  b - 2` (1 logged) / `  c - 2` | A `✓ 1/4`; b `1/2 ✓` | 4, all counted | it's checked | nothing in it | — |
| Checking a parent | ⌘⇧↵ on `A - 3` | `✓ 0/3` (logged / size) | 3, all counted (`? left` drops it) | checked | skips it | — |
| Unchecking one child of a checked parent | ⌘⇧↵ on `d` in `✓ A` / `  b` / `  c` / `    d` / `    e` | — | — | the check moves down: `A`, `✓ b`, `c`, `d`, `✓ e`. Only d and the branches around it reopen | d | — |
| All steps done, parent not checked | `A` + two full steps | `✓ 2/2`, line dims and glows once | 2 | yes | — | — |
| ... but the parent's number is bigger | `A - 3` + two full steps | `1 spare`, bar, `2/3` | 3 | **not yet**: add a step or check it off | nothing left to start in it | `? next` under it: *no step planned yet* |
| Comments, questions, blank lines in a branch | `A - 4` / `  b - 1` / blank / `  # later` / `  ? left` / `  c - 1` | A `2 spare`, `0/4`; `? left` → `4 pomodoros (2 spare) · …` | 4 | as above | b, c | blank lines and comments never count; a question answers for the branch it's in |
| Folded parent | any of the above, folded | the same row as unfolded (filled ring bullet) | the same | the same | the same | — |
| Mixed units under a pomodoro parent | `Launch - 4` / `  copy - 2` / `  email - 30m` | `20m spare`, bar, `0/4` | page `4 pomodoros` | as above | copy, email | heading `0 / 4 pomodoros · 20m spare` |
| ... spare that isn't whole pomodoros | `Launch - 4` / `  copy - 1` / `  email - 30m` (15m run) | `1p 20m spare`, `15m/4p` | page `4 pomodoros`, `15m of 4p` | as above | copy, email | — |
| ... over | `Launch - 1` / `  copy - 1` / `  email - 20m` | gold `20m over` | — | as above | copy, email | — |
| Mixed units under a minute parent | `Admin - 2h` / `  inbox - 20m` / `  report - 2` | `50m spare`, `0m/2h` (report counts 50m) | page `4p 20m` | as above | inbox, report | — |
| Mixed units, parent without a number | `Ops` / `  deploy - 2` / `  notes - 10m` | `0/2p 10m` (the page default: pomodoros) | page `2p 10m` | as above | deploy, notes | heading `0 / 2p 10m` |
| A break word | `Launch - 2` / `  copy - 1` / `  coffee - 10` / `  edit - 1` | coffee: `10m`, no dots | Launch 2; coffee nothing (a rest block in minutes, not effort) | coffee: once it has run, it's over (no "done?") | copy, coffee (as a break), edit | — |
| Zoomed into a parent with no steps yet | `Ideas` / `  # something` | — | nothing | — | Start is disabled | heading *no steps yet*; the empty page asks for the smallest next step |

### Plans

| Case | Text | Answer column | Counts | Done means | Timer runs | Fold / zoom |
|---|---|---|---|---|---|---|
| Parent without a number | `Copy` / `  Hero - 45` / `  About - 30` | start time, `1h 15m` | 1h 15m | every step passed or checked | Hero, About | zoomed: heading `1h 15m · 2 steps`, Start runs just them |
| Parent number = steps | `Copy - 75` + the same | start, `1h 15m` | 1h 15m | same | same | same |
| Parent number > steps | `Deep work - 3h` / `  Draft intro - 45` | start, `2h 15m spare`, `45m` | 45m; the next block starts 45m later | its steps passed, or checked | Draft intro | heading `45m · 1 step · 2h 15m spare` |
| Parent number < steps | `Copy - 1h` + 45, 30 | start, gold `15m over`, `1h 15m` | 1h 15m | same | its steps | heading `… · 15m over` |
| Running inside a branch | any branch with a step on now | `until 4:20`, minutes left in it | — | — | — | — |
| Checked steps inside a budget | `Deep - 60` / `  ✓ a - 20` / `  b - 20` | `20m spare`, `20m` (what's left to run) | 20m | — | b | — |
| Checked parent | `✓ Deep - 60` / `  a - 20` | `✓ 1h` | — (not run) | checked | nothing | — |
| Breaks nested in a plan | `Afternoon - 1h` / `  Hero - 30` / `  coffee break - 10` / `  About - 30` | gold `10m over`, `1h 10m` | 1h 10m (breaks count toward a time box) | — | all three | `? breaks` under it: `10m of breaks`; `? focus`: `1h of focus` |
| A branch with only breaks | `Recharge` / `  walk - 20` / `  coffee - 10` | `30m` | 30m, none of it focus | — | both, as breaks | — |
| Nested spare time | `A - 2h` / `  B - 1h` / `    c - 30` / `  d - 20` | B `30m spare`; A `1h 10m spare` | 50m | — | c, d | the notification after c says *B is done* |
| Pomodoros under a minute parent | `Deep - 3h` / `  draft - 2p` / `  review - 30m` | `1h 35m spare`, `1h 25m` (a box of clock time: draft takes 55m, its break included) | 1h 25m | — | draft, review | — |
| Pomodoros under a pomodoro parent | `Writing - 3p` / `  draft - 2p` / `  notes - 10m` | `15m spare` | 1h 5m | — | draft, notes | — |
| Pomodoro lines back to back | `A - 1p` / `B - 1p` / `Email - 20` / `C - 1p` | B starts 30m after A (A's focus, then a 5m break); B shows `25m` | 1h 40m: 1h 35m of focus, 5m of breaks | — | A, the break (on B's line), B, Email, C (no break before C: Email is minutes) | a checked line between two pomodoro lines leaves them back to back |

### Page totals

A project's page totals read like a parent with no number: pomodoros plus leftover minutes (`1p 20m / 10p 5m`), or plain pomodoros when it comes out whole. `? left`'s hover says how much of it runs as pomodoros and how much as minutes. `? left` and `? finish` with breaks count a break only between two pomodoros, in run order.

The dock (`1 / 8 pomodoros`, `3h 20m · 3 blocks`), the sidebar subtitle (`1 of 8 pomodoros`, `3h 20m · 3 blocks`), `? left` / `? done` / `? finish`, and the zoom heading all come from the same roll-up (`rollup()` node −1, or the zoomed branch's node; a plan's from `planSnapshot()`). On the owner's page that's 5 + 1 + 2 = **8**, the same as the three top-level rows.

## What "done" means

- **Step, project:** its dots are full, or it's checked off with `✓`.
- **Step, plan:** the timer has passed it (as before), or it's checked off.
- **Branch:** nothing in it is open: every step done **and**, in a project, no spare part left, or it's checked off. It dims and shows ✓ with logged / size (`✓ 7/6`).
- **`✓` in the text** marks anything done by hand: `✓ Research - 3`. ⌘⇧↵ toggles it on the lines under the caret. Checking a branch checks the whole branch (the timer skips it). Unchecking a line that's only done because its parent is checked moves the check down: the parent loses its ✓ and every other line under it gets its own, so just that line reopens. In a project, checking a step that's 2 of 3 shows `2/3 ✓`: finished under estimate, recorded honestly. `[x]` also works if that's what your fingers type.

## How the timer walks a nested plan

- **Steps in reading order, depth first.** Branches are only context. Breaks are steps too. Checked steps are skipped. A parent's spare time doesn't run (see above).
- **Zoom scopes the run.** Zoomed into a branch, Start runs only that branch: "only this exists" applies to the timer too. Zoomed into a single step, Start runs that step. The run remembers its branch (`run.scope`), so zooming out while it runs doesn't change what runs.
- **The timer shows where you are:** a quiet breadcrumb (`Launch › Write the copy`) above the step's title, and the step's notes as before.
- **Projects** pick the next open step in reading order (within the zoomed branch if zoomed), and stay on the same step until it's full, as before.

## Interactions (Dynalist's, adapted to a text page)

| | |
|---|---|
| **Enter** | New line at the same depth (a sibling); mid-line it splits the line there. On a parent with its children showing, the new line is its first child. On an empty indented line, Enter steps it out a level instead. At the very start of a line it opens a line above and leaves the caret on the text. |
| **Backspace / Delete** | Backspace at the start of a line joins it to the line above, at any depth (as in Dynalist). On an empty line it removes it and lands at the end of the line above. Delete at the end of a line joins the next. Hidden (folded) lines stay attached to the line they were under. |
| **⌘← / Home, ⌘→ / End** | To where the words start (after indentation and `✓ `; again for before the `✓`) / to the end. On a wrapped line, the start or end of that row. ⇧ selects. |
| **↑ / ↓** | By visual row inside a wrapped line, keeping the column; folded lines are skipped. |
| **Tab / ⇧Tab** | Indent / outdent the line *and everything under it*. Works on a selection. Tab at the end of a name with no number still types ` - ` (decided earlier; the fastest way to write `Task - 20`). Press Tab again straight away and the ` - ` turns into an indent instead. ⌥Tab always indents. (⌘] is taken by Finish Block in the Mac menu.) |
| **⌥⇧↑ / ⌥⇧↓** | Move the line with its children past the sibling above or below. At the first (or last) child it leaves its parent: into the end of the branch above (or the start of the branch below) when that one has children, otherwise out, next to its parent. It never turns a plain step into a branch (Tab does that), and it never leaves a zoomed branch. Logged pomodoros move with it. |
| **Drag the grip** (it takes the bullet's place on hover; the bullet drags too) | Move the line with its children anywhere on the page. Left or right sets the depth (shown by the drop line's left edge), within one level under the line above. Inside a selection, every selected block moves together, as siblings. Esc cancels, ⌘Z undoes. Works while searching. |
| **Click a bullet, or ⌘.** | Open that line as its own page (zoom in), like following a link in Dynalist. Only what's under it is on the page; its name sits above as an editable heading with its total, with breadcrumbs back up. Nested lines and parents have bullets; top-level lines with nothing under them don't. |
| **⌘[, ⌘⇧., Esc (when not typing), ‹ or the breadcrumbs** | Go back up a level. |
| **Chevron beside a parent's bullet** (shows on hover), or ⌥-click a bullet | Fold or unfold. A folded parent's bullet gets a ring and still shows its total. |
| **⌘⇧↵** | Check off / uncheck. |
| **⌘Z / ⌘⇧Z** | Undo / redo: a run of typing is one step, each structural edit its own. |

Folding and zoom are view state, not plan data (`doc.folded`, `doc.zoom`), so they persist per page but never touch the text. Every editor of a page (main window, menu bar panel) shares them. Edits made while folded or zoomed are mapped back onto the full text: hidden lines always stay attached to the line they were under, and never get deleted by typing over their parent. Hide done (⇧⌘H, `settings.hideDone`; docs/PRODUCT.md "Hide done") leaves done lines out of the view the same way (`projectView`'s `hide`), with the same guarantee.

## The psychology

The point of depth isn't tidiness. It's to get from "I should launch the website" to "I'm doing the hero copy for the next 25 minutes" with as little dread as possible, and then to keep going.

1. **A vague goal is allowed, but it asks for a step.** Write a goal as a line with no number. If a parent has nothing runnable under it yet, its answer column says *first step?* quietly (when the caret or pointer is on it, so a list of plain notes isn't nagged). Zoom into it and the empty page asks: *What's the smallest next step? Give it a number.* Turning fog into a concrete, timed action is the single biggest lever on procrastination.
2. **Zoom in = only this exists.** Zooming hides the rest of the plan and scopes the timer to the branch. Big plans cause dread because you see all of them at once. A zoomed branch is a small, finishable world.
3. **Big leaves get a nudge, not a lecture.** A step bigger than 4 pomodoros (or 4 pomodoros' worth of minutes in a plan) shows a small *split* in its answer. Clicking it opens a line under it, already indented, with the caret there. The guide already said "5+ is probably several tasks"; now the page helps you do it at the moment it matters. Splitting doesn't throw away the estimate: it stays the parent's size, and whatever you haven't split yet shows as *spare* (one click opens the next line).
4. **The next action is always obvious.** In a project, the next open step shows its play button all the time (others show it on hover), and the dock says *Start · Hero and pricing*. While it runs, the menu bar panel's breadcrumb (and the dock card's tooltip) tells you why this step matters.
5. **Progress rolls up.** Every pomodoro on a step fills the bar of every branch above it. Small wins become visible as movement on the big thing, which is what keeps people going on long projects.
6. **Finishing a branch is a moment.** When the last step in a branch completes, the notification and the dock say so (*Write the copy is done. All of it.*), the branch's line glows once on the page, and finishing a whole project or plan still gets confetti. Celebrate the branch, not every pomodoro: rarer rewards feel earned.
7. **Estimate vs actual, honestly and without judgement.** A parent's own number stays in the text as the estimate; the column shows the real size and, in gold, how far over it went. Projects show `2/3 ✓` and `4/3` (gold, over). Plans now log how long each block really took (+5 min, early finishes), show it on done lines, and the done screen says *Planned 2h · took 2h 10m*. Gold, not red: information, not failure.
8. **Questions answer for their branch.** `? left` indented under a branch answers for that branch. A top-level question answers for the page.

## Not doing (yet)

- Mirrors and search. (Links and tags were built in Dec 2026 at the owner's request: see `docs/PRODUCT.md`, "Tags and links".)
- Writing ✓ into the text automatically when a plan's timer passes a block. Plans are re-run daily; run state stays separate.
