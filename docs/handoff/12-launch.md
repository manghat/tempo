# Session 12 brief: launch and making money

Written 2026-12-05 from a planning conversation with the owner. Nothing in the code has changed yet. Pick up from "Open decisions", then work through "Before launch".

## Where things stand
- Tempo is free and MIT-licensed at github.com/manghat/tempo. The site is on Vercel at tempo-xi-livid.vercel.app and serves `site/` plus the browser app at `/app/`.
- Builds are unsigned and not notarised, so a hand-downloaded copy needs "Open Anyway" in Privacy & Security. `install.sh` and the Homebrew tap avoid that prompt.
- There's no pricing, analytics or email signup anywhere.

## Decided with the owner
1. **Reach first, money second.** Launch free and open source, with an optional one-time **Supporter licence** (about $15–20). Collect emails on the site. About 4–8 weeks after launch, add **Tempo Pro** (one-time $19–29, or yearly) for features that only matter to daily users.
2. **Notarisation.** The owner is open to paying for the Apple Developer Program ($99 a year) and planned to look at it on 2026-12-06. Charging money mostly depends on this.

## Open decisions (owner's call)
**The name.** "Tempo" is crowded (Tempo Software and its Tempo Timesheets, the Tempo fitness app and others). That hurts search and Product Hunt, and Tempo Timesheets is close enough to this product to be a trademark risk once Tempo is sold. Do a trademark search before buying a domain (not legal advice). Domains below were checked in the registry on 2026-12-05. "Free" means unregistered; a registrar may still price some as premium.
- **A. Keep Tempo and use a distinctive domain:** `tempo.day` (free, and fits "write your day"), `tempo.how` (free). Use a descriptor everywhere, such as "Tempo, a plain-text day planner".
- **B. A lighter rename:** `tempopad.app` (free), `tempomac.app` (free). Less collision, but the collision is still there.
- **C. A new name** (recommended if charging, and cheapest before launch): **Blockpad** (`blockpad.app` free), **Stintpad** (`stintpad.app` free). Also free: `ledgerday.app`, `tempo.page`.
- Already taken: tempo.app, usetempo.app, gettempo.app, runsheet.app, stint.app, daypage.app, timepad.app, dayrun.app, plainday.app/.com, daywrite.app/.com, dayledger.app, daytext.app, marginal.app, runplan.app, clockpad.app, linetime.app, tempotext.app.

If the owner renames, do the code side in one pass: app name and bundle display name, `build.sh`/`release.sh` output names, site, README, `install.sh` and the Homebrew cask. **Keep the bundle ID, the Application Support folder and the pages folder** so existing installs, `state.json`, the update feed and the signing key keep working (see `docs/ARCHITECTURE.md` "Updates"). Back up `state.json` first.

## Before launch
1. Notarise: Developer ID signing and `notarytool` in `release.sh`. Then remove the "Open Anyway" copy from the site and README.
2. Get the domain, point Vercel at it, and keep the old URL redirecting, because installed copies read `latest.json` from it.
3. A 20–30 second demo video or GIF: type a plan, the answers appear, ⌘↵, the timer runs.
4. Cookieless analytics on the site only (for example Vercel Web Analytics). The app stays free of tracking.
5. An email signup on the site.
6. Supporter checkout through a merchant of record (Lemon Squeezy, Paddle or Polar). They handle VAT and sales tax and pay out to India.

## Pro candidates
- **Estimation history and insights** (the strongest): estimated vs actual over weeks, which tags run over, a weekly review. It builds on Tempo's second job, and nothing is taken away from free users.
- Calendar integration, and an iPhone companion that shows the running timer.
- MIT lets anyone build Pro from source. That's acceptable, since you're selling convenience. The alternative is to keep Pro in a closed module.
- Mac App Store later would need sandboxing work (the global hotkey and the iCloud/Documents pages folder). Setapp is a good fit once the app is notarised.

## Launch sequence
- **Weeks 1–2, X:** short clips of one feature each (`?` questions, focus mode, wins, Markdown in iCloud). Reply in time-blocking, Numi, Obsidian and Dynalist threads.
- **Week 3, Show HN:** Tuesday to Thursday, 8–10am US Eastern. Post the first comment straight away and answer for about 6 hours. Never ask for upvotes.
- **Same week:** r/macapps (say you're the developer), then r/productivity and r/ObsidianMD. Check each subreddit's self-promotion rules first.
- **Week 4, Product Hunt:** 12:01am Pacific, Tuesday to Thursday. No hunter needed. 4–5 gallery images plus the video.
- **Ongoing:** a one-paragraph pitch with the GIF to MacStories, Mac Power Users and Mac newsletters.

## Draft copy (update the name if it changes)
- **Show HN title:** `Show HN: Tempo – a Mac timer you drive with plain text`
- **First HN comment:** I kept writing my day in a notes file ("proposal - 20, break - 5, …") and then retyping it into a timer. Tempo cuts out the second step: you write the plan like a note, each line is answered on the right (Numi-style: start times, totals, `? finish`), and ⌘↵ runs it block by block. A second mode breaks projects into pomodoros so you can see how far off your estimates were. Pages are plain Markdown files. No account, no tracking; the only network request is an optional update check. MIT licensed. You can try it in the browser without installing. I'd love to hear where the syntax surprised you.
- **Product Hunt tagline:** `Write your day like a note. It runs itself.`
- **X launch post:** I built a timer you don't set. You write your day like a note: "proposal - 20 / break - 5 / email - 15" and it becomes a schedule that runs itself. Free for Mac, open source, and you can try it in the browser. [link + video]

## Expectations
Timers are a crowded market. A first launch usually earns hundreds to low thousands of dollars. Lead with "write your day like a note", not "a better pomodoro timer".

## When done
Write `12-launch.REPORT.md`. Record the owner's naming and pricing decisions in `docs/PRODUCT.md`, and update the distribution memory.
