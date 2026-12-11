# Plans and projects: one language, two questions

Status: **agreed with the owner (Dec 2026).** Step 1 (one language, faint units, the breaks wording) **is built** (session 13, `docs/handoff/13-units.REPORT.md`), and so are the owner's answers to it, Decided 5–8 (session 14, `docs/handoff/14-units-followup.REPORT.md`); steps 2–4 are not. The owner's answers are under "Decided" at the end.

The owner (Dec 2026): "I am constantly thrown off by the need for p vs no p for pomodoro bits and I am not sure how it overlaps across plan and project. I think the initial direction was not very well thought through."

## What's wrong today

The page kind, picked once when the page is made, quietly changes what the text means:

| You write | In a plan | In a project |
|---|---|---|
| `Write intro - 2` | 2 **minutes** | 2 **pomodoros** (50 min of focus, a break between) |
| `Write intro - 20` | 20 minutes | **20 pomodoros** |
| `Write intro - 2p` | 50 minutes **in one go**: no break, no dots, nothing logged | 2 pomodoros (the `p` is redundant) |
| `Call Sam - 15m` | 15 minutes | rounded **up to 1 pomodoro** |
| `coffee - 10` | a 10 min break | 10 pomodoros of "coffee" |

Four problems come out of that:
1. **The meaning isn't on the line.** It's in the page kind, which is shown in a label under the title. That label is hidden at narrow widths and never shown in the menu bar panel. So you have to remember which kind of page you're on every time you type a number.
2. **`p` doesn't mean pomodoro.** In a plan it's only a unit of 25 minutes. Nothing about the Pomodoro method (the break, the count, the estimate vs actual) comes with it. The word promises something the plan doesn't do.
3. **Lines change meaning when they move.** Paste a line from a project into a plan, or link it, and `- 2` silently becomes two minutes.
4. **The two pages never talk to each other.** In real life a project is *what* you're working on and a day plan is *when*. "Dynadoro onboarding - 2p" in today's plan logs nothing on the Dynadoro project. You end up keeping the same work in two places, which is the double entry Dynadoro was built to remove ("I kept writing my day in a notes file … then retyping it into a timer").

## Stepping back: what each page is actually for

Productivity methods keep separating two lists, because they answer two different questions and fail in different ways.

- **What needs doing, and how big is it?** This is the inventory: GTD's project list, Cirillo's *Activity Inventory*. It's measured in **effort**, which is what you can learn to estimate. A pomodoro is a unit of effort: indivisible, the same size every time, so "this took 5, I guessed 3" is a fair comparison across weeks. The planning fallacy (we underestimate, consistently) is only corrected by comparing estimates with actuals, in the same unit, over time. That's the owner's stated goal for projects.
- **When will I do it?** This is the commitment: GTD's calendar ("the hard landscape"), Newport's time-blocking, Cirillo's *To Do Today* sheet. It's measured in **clock time**. A line in a day plan is an implementation intention ("at 2:00 I write the welcome copy"), and implementation intentions are among the best-evidenced ways to make things actually happen (Gollwitzer). Parkinson's law cuts the other way: work expands into the box you give it, so the box needs an edge.

The Pomodoro Technique itself has exactly these two sheets, and the important part is **how they connect**. Each morning you pick items from the inventory onto today's sheet. You mark a pomodoro against the item as you finish it. The marks end up on the inventory, which is where you learn from them.

So the two kinds of page are right. They're two real jobs, not an accident. What went wrong:
- The *unit* got tied to the *page*, when it should be tied to the *work*. Effort is pomodoros and appointments are minutes, wherever they're written. A day naturally mixes both: `Standup - 15m`, `Proposal - 2p`, `lunch - 45m`.
- The *bridge* between the two pages was never built, so the most useful interaction (today draws from the projects, and today's work fills the projects in) doesn't exist.

## The proposal

### 1. One language on every page
- `m`, `h` and `p` mean the same thing everywhere.
- **`p` is a real pomodoro everywhere.** In a plan, `Proposal - 2p` runs as focus, short break, focus (long breaks every N, as set). It takes 55 minutes on the schedule, shows dots, and asks "done?" at the end like a project step does. Minutes stay plain blocks: `Email - 20m` runs 20 minutes straight, in a project too (a project can hold small timed chores without pretending they're pomodoros).
- **A bare number takes the page's default unit**: minutes in a plan, pomodoros in a project, as now, so nothing written so far changes meaning. **The line shows that unit**, as quiet ghost text right after the number (`Research - 3` reads `Research - 3 pomo`; `Email - 20` reads `Email - 20 min`). The meaning is on the line, at every width, in every editor. The "numbers are minutes / pomodoros" label under the title goes away.
- **Lines moving between pages keep their meaning.** Paste, drag, link or move a line into a page whose default differs and Dynadoro writes the unit in (`- 2` becomes `- 2p`). The text stays the source of truth, and Markdown files read the same in any app.
- Break words (`lunch`, `walk`, `coffee` …) mean a rest block on any page, in minutes. (Built, session 14.)

### 2. "Done" means checked, on both
A timer running out never means done. The wins work (session 11) already moved plans this way ("Time's up on X. Done?"). Finish the job: done is `✓` on every page, and the timer only asks. A plan's checks reset when you run it again, so a plan you re-use daily stays clean. A project's checks stay.

### 3. Today draws from the projects
This is the interaction that makes the two pages one system. It uses links, which already exist.
- **In a plan, a line can be a project step:** `[[Dynadoro › Welcome copy]] - 2p`. It's scheduled like any line (start time, place in the run). The pomodoros it runs **land as dots on the project step**, and checking it off here checks it off there.
- **From a project, "Plan for today"** on a step (a key, plus the step's row action) adds that linked line to the end of today's plan, carrying its pomodoros left as the size. Today's plan is the plan you last ran, or one named Today if none.
- **The project shows what's planned:** a step that's on today's plan shows `today 2:00` in its column. So the backlog answers "is this handled?" at a glance, which is the "everything's in a trusted system" relief that GTD is built on.
- **The project's questions grow a when:** `? days` already estimates from your pace. `? next` can say "Welcome copy, planned for 2:00".

The interaction loop, which is the product in one sentence: *write what's big in a project, put what's next on today's plan, run the day, and the project fills in by itself.*

### 4. The same answers everywhere
Every question works on every page, answered in that page's terms: `? finish` on a project ("if you start now, 6:40 pm": pomodoros with their breaks), `? days` on a plan (how many days like this one it would take). One guide instead of two.

### Say when time includes breaks
A project's `? left` and `? finish` already count the breaks between pomodoros (then `remainingWithBreaks`, now `projectRunMins`), but they don't say so. `? total` and `? focus` leave breaks out, and don't say that either. So a reader can't tell which kind of time they're looking at, and the owner assumed breaks weren't counted at all. Rule for every page: **a time that includes breaks says so, and so does a time that's only focus.**
- `? left` (project): `6 pomodoros · 3h 25m with breaks`.
- `? finish` (project): `6:40 pm, with breaks, if nonstop`.
- `? total` / `? focus`: `6 pomodoros · 2h 30m of focus`, as now (it already says focus).
- A plan already writes its breaks as lines, so its times are what's written. Once `p` runs real pomodoros in a plan, the breaks between them count the same way, and `? breaks` includes them.
- Where an answer is cut short (the menu bar panel), the hover title carries the full sentence.

### Where "Plan for…" puts things: lists you choose
The owner: "one today, tomorrow and sometime might make sense but let's make it customisable".
- "Plan for today" becomes **Plan for…**, with a short list of target plans. The starter list is **Today**, **Tomorrow** and **Someday**, made on first use. Like starter tags, it's editable in Settings (rename, reorder, remove, add any plan as a target), and it's a list of ordinary plan pages, so nothing about them is special except being in the list.
- The first target in the list gets the key; the others are in the step's menu (and a number after the key, e.g. ⌘⇧T then 1/2/3, for whoever builds it to settle).
- A project step on any of these shows where it's planned: `today 2:00`, `tomorrow`, `someday`.
- Needs the owner's eye when built: whether Tomorrow rolls into Today each morning (and what happens to Today's unfinished lines), and how a **Someday** plan sits next to the `#someday` starter tag. Both park work without a time; it may be that Someday is better as the tag's view than as a plan. Build Today and Tomorrow first, then show the owner both versions of Someday.

## What stays different, on purpose
| | Plan | Project |
|---|---|---|
| Bare number | minutes | pomodoros |
| Answer column | start time, then size | dots, then size |
| Run | straight through, block after block | one step at a time, the next open one |
| Checks and progress | reset when you run it again | kept, that's the point |
| Spare time in a branch | shown, not scheduled | counts in totals |

Five rows, all following from "when" vs "what". Everything else (units, done, links, questions, wins, roll-up, outlining) is identical.

## Considered and not recommended
- **One page type, no kinds.** Tempting, but every page then needs to answer "does this run on a clock?" through some hidden setting or a magic rule, and the two jobs genuinely behave differently (a day resets, a project accumulates). Keeping two kinds while making them share one language gets the consistency without losing either job.
- **Guessing the unit from the number's size** (`3` is pomodoros, `20` is minutes). Wrong too often (`Call - 5`), and magic is the opposite of trustworthy.
- **Always requiring a unit.** Clean, but it adds typing to the most common line on each page. A ghost unit gets the clarity without the cost.
- **Logging plan pomodoros on the plan itself** (no link). Puts the record where you can't learn from it, since plans reset daily.

## Decided (owner, Dec 2026)
1. **`p` in a plan runs real pomodoros**, breaks between them included (`2p` takes 55 min). Yes. Also: make clear wherever a time includes breaks (see "Say when time includes breaks").
2. **Faint unit** after a bare number. Dynadoro writes the unit only when a line moves to a page with a different default.
3. **Plan for…** goes to a list of plans the user chooses: Today, Tomorrow and Someday to start, customisable (see "Where Plan for… puts things").
4. **Order:** (1) one language, faint units and the breaks wording, (2) done means checked, (3) the bridge and Plan for…, (4) shared questions.

After step 1 was built (session 13's questions, owner, Dec 2026). **5–8 are built** (session 14):
5. **Mixed units under a parent are counted in the parent's unit.** A parent written in pomodoros (`Launch - 4` with `copy - 2` and `email - 30m`) counts its minute children toward its estimate and reads in pomodoros plus minutes (`1p 20m spare`). A parent written in `h` or `m` reads in hours/minutes, its pomodoro children converted to minutes. A parent with no number of its own uses the page's default unit.
6. **The faint unit is the letter you'd type:** `m`, `p`, `h`.
7. **Pomodoro lines next to each other in a plan get the breaks between them**, the same as pomodoros inside one line (short, long every `longEvery`), and the schedule includes them.
8. **Breaks only come between pomodoros.** No break after a minute block, on any page; a pomodoro followed by a minute block (or a minute block by a pomodoro) has no break between them.

Settled by session 14, with the owner's go-ahead to make the calls (Dec 2026):
9. **A project's page totals read in one unit**, like a parent with no number: `1p 20m / 10p 5m`. The pomodoros/minutes split is only in `? left`'s hover.
10. **The break between two pomodoro lines runs on the second line**, not on a row of its own: every row is a line of your text.
11. **A rest block in a project runs when the run reaches it.** You wrote it there on purpose.
12. **A plan parent in `h`/`m` is a box of clock time**, so the breaks between its pomodoros count in it (`Deep - 3h` with `2p` and `30m`: `1h 35m spare`). This narrows 5 for plans.

## Where this touches the code (for whoever builds it)
- `parseLines` (`web/app.js`, Parser): units are per line, not per page. A line keeps `mins` and, when it's in pomodoros, `count`, whatever the page kind; `kind` only supplies the default unit.
- `planSnapshot` and the timer engine: a plan item with a `count` expands into focus/break segments; `segMins` and `segInfo` already know both shapes.
- `doc.progress` is keyed per page; a linked plan line writes to the target page's progress through the link's resolved key (`Links and tags`).
- `migrate()`: no state change for step 1. The bridge needs no new state either: the link is in the text, the dots are on the project.
- `site/demo.js` copies the parser rules and must follow.
