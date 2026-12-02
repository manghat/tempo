# Outlining in Tempo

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

**A parent adds up its children unless it has its own number.** If it has one, that number becomes a *budget* and the sum is compared against it.

| | Plan (minutes) | Project (pomodoros) |
|---|---|---|
| Branch without a number | start time + sum of steps | done / total of steps, with a thin bar |
| Branch with a number | sum, plus `of 1h` in gold when the steps add up to more | the same, `of 6` in gold when over |
| Step | start time + duration (unchanged) | dots, play, done/total (unchanged) |

Why budgets instead of "explicit wins": the most common way a branch is born is writing `Write proposal - 60`, then indenting the pieces under it. The 60 was your first guess. Keeping it visible next to the real sum is the honest estimate-vs-actual signal, at the moment you're planning, without overriding what you wrote. The steps are always what runs.

**Pomodoros logged before a split are kept.** If `Research - 3` had 2 logged and you indent steps under it, those 2 still count toward the branch's done and total.

**Progress keys.** Logged pomodoros are keyed by the step's name, prefixed by its parents' names (`build › auth`). Top-level keys are unchanged, so existing progress carries over with no migration. Renaming or restructuring by typing carries progress along by matching lines; nothing is ever deleted from `progress`.

## What "done" means

- **Step, project:** its dots are full, or it's checked off with `✓`.
- **Step, plan:** the timer has passed it (as before), or it's checked off.
- **Branch:** every step under it is done. It dims and shows ✓ with the honest total (`✓ 7 for 6`).
- **`✓` in the text** marks anything done by hand: `✓ Research - 3`. ⌘⇧↵ toggles it on the lines under the caret. Checking a branch checks the whole branch (the timer skips it). In a project, checking a step that's 2 of 3 shows `2/3 ✓`: finished under estimate, recorded honestly. `[x]` also works if that's what your fingers type.

## How the timer walks a nested plan

- **Steps in reading order, depth first.** Branches are only context. Breaks are steps too. Checked steps are skipped.
- **Zoom scopes the run.** Zoomed into a branch, Start runs only that branch: "only this exists" applies to the timer too. Zoomed into a single step, Start runs that step. The run remembers its branch (`run.scope`), so zooming out while it runs doesn't change what runs.
- **The timer shows where you are:** a quiet breadcrumb (`Launch › Write the copy`) above the step's title, and the step's notes as before.
- **Projects** pick the next open step in reading order (within the zoomed branch if zoomed), and stay on the same step until it's full, as before.

## Interactions (Dynalist's, adapted to a text page)

| | |
|---|---|
| **Enter** | New line at the same depth (a sibling). On a parent with its children showing, the new line is its first child. On an empty indented line, Enter steps it out a level instead. |
| **Tab / ⇧Tab** | Indent / outdent the line *and everything under it*. Works on a selection. Tab at the end of a name with no number still types ` - ` (decided earlier; the fastest way to write `Task - 20`). Press Tab again straight away and the ` - ` turns into an indent instead. ⌥Tab always indents. (⌘] is taken by Finish Block in the Mac menu.) |
| **⌥⇧↑ / ⌥⇧↓** | Move the line with its children past the sibling above or below. |
| **Click a bullet, or ⌘.** | Open that line as its own page (zoom in), like following a link in Dynalist. Only what's under it is on the page; its name sits above as an editable heading with its total, with breadcrumbs back up. Nested lines and parents have bullets; top-level lines with nothing under them don't. |
| **⌘[, ⌘⇧., Esc (when not typing), ‹ or the breadcrumbs** | Go back up a level. |
| **Chevron beside a parent's bullet** (shows on hover), or ⌥-click a bullet | Fold or unfold. A folded parent's bullet gets a ring and still shows its total. |
| **⌘⇧↵** | Check off / uncheck. |

Folding and zoom are view state, not plan data (`doc.folded`, `doc.zoom`), so they persist per page but never touch the text. Every editor of a page (main window, timer drawer, menu bar panel) shares them. Edits made while folded or zoomed are mapped back onto the full text: hidden lines always stay attached to the line they were under, and never get deleted by typing over their parent.

## The psychology

The point of depth isn't tidiness. It's to get from "I should launch the website" to "I'm doing the hero copy for the next 25 minutes" with as little dread as possible, and then to keep going.

1. **A vague goal is allowed, but it asks for a step.** Write a goal as a line with no number. If a parent has nothing runnable under it yet, its answer column says *first step?* quietly (when the caret or pointer is on it, so a list of plain notes isn't nagged). Zoom into it and the empty page asks: *What's the smallest next step? Give it a number.* Turning fog into a concrete, timed action is the single biggest lever on procrastination.
2. **Zoom in = only this exists.** Zooming hides the rest of the plan and scopes the timer to the branch. Big plans cause dread because you see all of them at once. A zoomed branch is a small, finishable world.
3. **Big leaves get a nudge, not a lecture.** A step bigger than 4 pomodoros (or 4 pomodoros' worth of minutes in a plan) shows a small *split* in its answer. Clicking it opens a line under it, already indented, with the caret there. The guide already said "5+ is probably several tasks"; now the page helps you do it at the moment it matters. Splitting doesn't throw away the estimate; it becomes the budget.
4. **The next action is always obvious.** In a project, the next open step shows its play button all the time (others show it on hover), and the dock says *Start · Hero and pricing*. In the timer, the breadcrumb tells you why this step matters.
5. **Progress rolls up.** Every pomodoro on a step fills the bar of every branch above it. Small wins become visible as movement on the big thing, which is what keeps people going on long projects.
6. **Finishing a branch is a moment.** When the last step in a branch completes, the notification and the timer say so (*Write the copy is done. All of it.*), the branch's line glows once on the page, and finishing a whole project or plan still gets confetti. Celebrate the branch, not every pomodoro: rarer rewards feel earned.
7. **Estimate vs actual, honestly and without judgement.** Budgets sit next to sums. Projects show `2/3 ✓` and `4/3` (gold, over). Plans now log how long each block really took (+5 min, early finishes), show it on done lines, and the done screen says *Planned 2h · took 2h 10m*. Gold, not red: information, not failure.
8. **Questions answer for their branch.** `? left` indented under a branch answers for that branch. A top-level question answers for the page.

## Not doing (yet)

- Moving a line across parents with ⌥⇧↑/↓ (it stops at the first or last sibling). Tab/⇧Tab does the rest.
- Mirrors/links between pages, tags, search. Dynalist has them; Tempo's job is the next 25 minutes.
- Writing ✓ into the text automatically when a plan's timer passes a block. Plans are re-run daily; run state stays separate.
