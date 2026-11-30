# Session 3 of 3: release and launch page

You're preparing Tempo, a macOS timer app driven by plain text, in this directory, for launch. Read `CLAUDE.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/OUTLINE.md` and both reports in `docs/handoff/` first. Follow the working rules in `CLAUDE.md`.

The owner asked to "update the installed Tempo version and the documentation and create a webpage to launch the product."

## Do
1. Confirm the installed app (`~/Applications/Tempo.app`) matches the source; if not, `./build.sh --install` and verify it launches with existing data.
2. Make the docs final: `README.md` (what Tempo is, install/build, syntax, outline interactions, keys), `docs/*` consistent with the code.
3. Build a launch webpage in `site/` (a single static page, no build step, no external dependencies or trackers). It should make someone want Tempo in ten seconds: the core idea (write your day like a note; it runs itself), the two modes, outlining, the timer and menu bar, sound, keys. Use the app's own visual language (dark warm palette, mono text with answers on the right). Show the product working: an interactive, live-typing ledger demo built in the page is better than static screenshots; real screenshots of the app are fine too (capture the Tempo window by id only, never the whole screen). Include a download/build section that is honest: currently it's built from source with `./build.sh` and signed only for local use. Don't invent testimonials, user counts or pricing. Responsive, accessible, fast.
4. Check it in a browser at desktop and mobile widths and fix what looks off. Don't deploy or publish it anywhere; the owner will decide.

## When done
Write `docs/handoff/03-launch.REPORT.md`: what changed, where the page is and how to open it, what you tested, anything left for the owner to decide (e.g. hosting, signing/notarisation, a domain). Write it last; it signals this session is finished.
