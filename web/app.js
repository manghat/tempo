/* Dynadoro — type your plan, then follow it. */
(() => {
  'use strict';
  const T_SCRIPT = performance.now(); // launch timing, sent with 'ready' (TEMPO_TRACE=1 prints it)

  // ───────────────────────── Environment ─────────────────────────
  const IS_POP = new URLSearchParams(location.search).get('view') === 'pop';
  const bridge = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.tempo;
  const isNative = !!bridge;
  // The main window owns the clock. The menu bar popover only displays and edits.
  const PRIMARY = !(isNative && IS_POP);
  document.body.classList.add(IS_POP ? 'v-pop' : 'v-main', isNative ? 'native' : 'browser');
  function native(msg) { if (isNative) { try { bridge.postMessage(msg); } catch (e) {} } }

  // ───────────────────────── State ─────────────────────────
  const SAMPLE_PLAN = `Work on proposal - 20
  start from last quarter's outline
break (call mom) - 5
Create a new pitch - 30
break (lunch) - 40

? finish
`;
  const SAMPLE_PROJECT = `Competitive research - 3
  pricing pages, app store reviews
One page pitch - 2
MVP scoping - 4
Build - 5
Marketing and planning - 3

? left
`;

  const STORE = 'tempo.v2';
  const DEFAULT_SETTINGS = {
    pomo: 25, short: 5, long: 15, longEvery: 4, autoBreak: true,
    sound: 'bowl', ambience: 'off', volume: 70, warn: true,
    barStyle: 'clock', barTitle: false, guide: false, autoUpdate: true,
    // Type (Settings → Type) and the main window's zoom (View → Zoom, ⌘+ / ⌘- / ⌘0).
    font: 'mono', edWeight: 400, alloRound: 50, zoom: 1, caret: 'block',
    // Theme (system follows macOS), line spacing and letter spacing (hundredths of an em).
    theme: 'dark', edSpacing: 'regular', edTrack: 0,
    // The menu bar panel: 'glass' lets the desktop through (macOS vibrancy), 'solid' is opaque like the window.
    popStyle: 'glass',
    // The shell: the sidebar folded into its rail (⌘\), and focus mode (⇧⌘F) dimming all but the running step.
    sideHidden: false, focusMode: false,
    // Hide done (⇧⌘H): done lines leave the page, as Dynalist hides checked items. View state, every page.
    hideDone: false,
    // Focus mode when a run starts (Settings → Timer): 'last' keeps whatever ⇧⌘F last set, 'on' always, 'off' never.
    focusStart: 'last',
    // When a plan's next focus block is due (Settings → Timer; docs/PRODUCT.md "Intentional starts"): 'ask' (the default)
    // always waits for you; 'away' starts it on its own unless you've stepped away from the Mac; 'auto' never waits.
    startNext: 'ask',
    // Starter tags (Settings → Tags; docs/PRODUCT.md "Tags and links"): offered when you type #, listed faintly in the
    // sidebar until used (unless tagStarters is off), and tinted. `color` names a --tc-* ink in styles.css.
    tags: [
      { name: 'essential', hint: 'Must happen, even if the day goes sideways', color: 'rose' },
      { name: 'quick', hint: 'Under a pomodoro. Good for low-energy moments', color: 'lime' },
      { name: 'deep', hint: 'Needs a long, unbroken block. Give it your best hours', color: 'indigo' },
      { name: 'waiting', hint: 'Stuck on someone else. Out of your head until they reply', color: 'sand' },
      { name: 'someday', hint: 'Not now, not forgotten', color: 'stone' },
    ],
    tagStarters: true,
    // Checking off the running step early (docs/PRODUCT.md, "Finishing early"): 'won' keeps the rest of its time as
    // yours (the plan keeps its times), 'roll' starts the next step now.
    earlyFinish: 'won',
  };
  const uid = () => Math.random().toString(36).slice(2, 10);
  // `file` is the page's Markdown file in the pages folder (Mac app), `meta` any front matter lines Dynadoro doesn't know.
  const blankDoc = (kind, name = '', text = '') => ({ id: uid(), kind, name, text, progress: {}, took: {}, folded: {}, zoom: null, created: Date.now(), file: null, meta: [] });

  function fresh() {
    const a = blankDoc('plan', 'Today', SAMPLE_PLAN), b = blankDoc('project', 'Launch', SAMPLE_PROJECT);
    return { v: 4, current: a.id, docs: [a, b], settings: { ...DEFAULT_SETTINGS }, pomoStreak: 0, run: null, onDisk: false, folder: null, unsynced: [], wins: { day: '', n: 0 } };
  }

  function migrate(s) {
    if (!s || typeof s !== 'object') return fresh();
    // v3 adds outlining: per-page folds and zoom (view state, never part of the text).
    // v4 keeps each page as a Markdown file (docs/ARCHITECTURE.md "Pages on disk"): `onDisk` turns true once every
    // page has been written and read back; until then the pages here are the only copy.
    // Anything with a docs list is v2 or later. A newer shape (written by a later build) is kept as is
    // rather than read as v1, which would replace the pages with samples.
    if (Array.isArray(s.docs)) {
      if (!(s.v > 4)) s.v = 4;
      s.settings = { ...DEFAULT_SETTINGS, ...s.settings };
      // A confirmed start is the default (owner, Dec 2026). Builds before 2.x defaulted to 'away'; move those over once.
      if (!s.settings.startNextSet) { if (s.settings.startNext === 'away') s.settings.startNext = 'ask'; s.settings.startNextSet = true; }
      s.onDisk = !!s.onDisk; if (typeof s.folder !== 'string' || !s.folder) s.folder = null;
      s.unsynced = Array.isArray(s.unsynced) ? s.unsynced.filter((x) => typeof x === 'string') : [];
      s.docs = s.docs.filter((d) => d && typeof d === 'object');
      s.docs.forEach((d) => {
        d.progress = d.progress || {}; d.took = d.took && typeof d.took === 'object' ? d.took : {}; d.text = d.text || ''; d.name = d.name || ''; if (!d.id) d.id = uid();
        d.folded = d.folded && typeof d.folded === 'object' ? d.folded : {}; if (d.zoom === undefined) d.zoom = null;
        if (typeof d.file !== 'string' || !d.file) d.file = null;
        d.meta = Array.isArray(d.meta) ? d.meta.filter((x) => typeof x === 'string') : [];
      });
      if (!s.docs.length) return fresh();
      if (!s.docs.some((d) => d.id === s.current)) s.current = s.docs[0].id;
      if (s.run && !s.docs.some((d) => d.id === s.run.docId)) s.run = null;
      if (s.run && s.run.kind === 'plan' && !Array.isArray(s.run.items)) s.run.items = [];
      // Steps checked off while running, per calendar day, across pages ("third win today"). Older builds ignore it.
      if (!s.wins || typeof s.wins !== 'object' || typeof s.wins.n !== 'number') s.wins = { day: '', n: 0 };
      return s;
    }
    // v1: one plan + one project
    const t = s.texts || {}, old = s.settings || {};
    const plan = blankDoc('plan', 'Today', t.plan != null ? t.plan : SAMPLE_PLAN);
    const proj = blankDoc('project', 'My project', t.project != null ? t.project : SAMPLE_PROJECT);
    proj.progress = { ...(s.progress || {}) };
    const settings = { ...DEFAULT_SETTINGS };
    ['pomo', 'short', 'long', 'longEvery', 'autoBreak'].forEach((k) => { if (old[k] != null) settings[k] = old[k]; });
    settings.sound = old.sound === false ? 'off' : 'bowl';
    const out = { v: 4, current: s.mode === 'project' ? proj.id : plan.id, docs: [plan, proj], settings, pomoStreak: s.pomoStreak || 0, run: null, onDisk: false, folder: null, unsynced: [], wins: { day: '', n: 0 } };
    const r = s.run;
    try {
      if (r && Array.isArray(r.segs) && ['running', 'paused', 'ready'].includes(r.phase)) {
        const seg = r.segs[r.index || 0] || {}, now = Date.now();
        const total = r.segTotal || (seg.mins || 0) * 60000;
        const rem = r.phase === 'paused' ? (r.remaining || 0) : r.phase === 'running' ? r.endAt - now : 0;
        const base = { phase: r.phase, segStart: now - (total - rem), pausedAt: r.phase === 'paused' ? now : null, startedAt: r.startedAt || now };
        if (r.kind === 'plan' && r.phase !== 'ready') {
          const items = r.segs.map((x, i) => ({ key: (x.title + (x.note ? ` (${x.note})` : '')).toLowerCase(), title: x.title, note: x.note || '', mins: x.mins, isBreak: !!x.isBreak, line: i }));
          out.run = { ...base, docId: plan.id, kind: 'plan', items, index: r.index || 0, curKey: items[r.index || 0].key, extra: total - (seg.mins || 0) * 60000 };
        } else if (r.kind === 'project') {
          out.run = { ...base, docId: proj.id, kind: 'project', isBreak: !!seg.isBreak, long: !!seg.long, taskKey: seg.isBreak ? null : seg.key, lastKey: r.lastKey || seg.key, title: seg.title, note: seg.note || '', pending: !!r.pending, extra: total - (seg.isBreak ? seg.mins : settings.pomo) * 60000 };
        }
      }
    } catch (e) { out.run = null; }
    return out;
  }

  // The Mac app also lists the pages folder before load: { ok, folder, display, error, files: [{ file, md, pending }] }.
  // The files are merged in at boot (bootDisk), once the parser is defined.
  let DISK = window.__TEMPO_DISK__ || null, WAS_FRESH = false;
  function load() {
    let s = null;
    try { s = window.__TEMPO_STATE__ || JSON.parse(localStorage.getItem(STORE) || localStorage.getItem('tempo.v1') || 'null'); } catch (e) {}
    WAS_FRESH = !s;
    return migrate(s);
  }
  let S = load();

  let saveT, dirty = false;
  function save() {
    clearTimeout(saveT); dirty = true;
    saveT = setTimeout(writeNow, 150);
  }
  // Also called by the Mac app just before it quits (Tempo.flush), so the last keystrokes aren't lost.
  // Returns the same message it posts; the pages that changed ride along with the state.
  function writeNow() {
    clearTimeout(saveT); if (!dirty) return null; dirty = false;
    const pages = diskPayload(), data = JSON.stringify(S); // pages first: it marks them unsynced in S
    try { localStorage.setItem(STORE, data); } catch (e) {}
    const msg = { type: 'save', data, ...pages };
    native(msg);
    return JSON.stringify(msg);
  }

  // ───────────────────────── Helpers ─────────────────────────
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
  const fmtDur = (m) => {
    m = Math.round(m); const h = Math.floor(m / 60), r = m % 60;
    return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`;
  };
  const fmtClock = (ms) => {
    const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`;
  };
  // A plan shows a clock time on every step, on every keystroke: format each minute once.
  const CLOCK = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' }), clocks = new Map();
  const timeParts = (t) => {
    const min = Math.floor(t / 60000);
    if (!clocks.has(min)) {
      const parts = CLOCK.formatToParts(new Date(min * 60000));
      if (clocks.size > 1000) clocks.clear();
      clocks.set(min, { clock: parts.filter((p) => p.type !== 'dayPeriod').map((p) => p.value).join('').trim(), period: (parts.find((p) => p.type === 'dayPeriod') || {}).value || '' });
    }
    return clocks.get(min);
  };
  const fmtTime = (t) => { const p = timeParts(t); return p.period ? `${p.clock} ${p.period}` : p.clock; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const setTextEl = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };
  const setText = (sel, v) => setTextEl($(sel), v);
  // Remembers what it wrote: reading innerHTML back would serialise the DOM, and never quite match anyway.
  const setHTML = (sel, v) => { const el = $(sel); if (el && el._html !== v) { el._html = v; el.innerHTML = v; } };

  // ───────────────────────── Parser ─────────────────────────
  const BREAK_RE = /\b(break|rest|lunch|dinner|breakfast|brunch|snack|coffee|tea|walk|nap|stretch|breather|meditat\w*|recharge)\b/i;
  const UNIT = 'hours?|hrs?|h|minutes?|mins?|m|pomodoros?|pomos?|p|🍅|x';
  // A task needs a clear separator ("Task - 20", "Task: 20") or an explicit unit ("Task 20m").
  // Everything else is a note, so the page can hold notes and links like a notepad.
  const SEP_RE = new RegExp(`^(.*?\\S)(?:\\s+[-–—:|=@]\\s*|\\s*[-–—:|=@]\\s+)(\\d+(?:\\.\\d+)?)\\s*(${UNIT})?\\.?\\s*$`, 'iu');
  const UNIT_RE = new RegExp(`^(.*?\\S)\\s+(\\d+(?:\\.\\d+)?)\\s*(${UNIT})\\.?\\s*$`, 'iu');
  const TAIL_RE = new RegExp(`^(.*?)(\\d+(?:\\.\\d+)?\\s*(?:${UNIT})?\\.?\\s*)$`, 'iu');
  const BULLET_RE = /^\s*(?:[-*•]|\d+[.)])\s+/;
  const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"')]+[^\s<>"').,;:!?]/gi;
  // `#` then a letter is a tag (#work/clients nests under #work); `#` then anything else (`# later`, `##`) is a comment.
  const isComment = (t) => /^(#(?!\p{L})|\/\/)/u.test(t);
  const TAG_RE = /(^|[\s(])#(\p{L}[\p{L}\p{N}_-]*(?:\/[\p{L}\p{N}_-]+)*)/gu;
  // [[Page]] or [[Page › Line]] links one page to another (docs/PRODUCT.md, "Tags and links"); [label](https://…) links to the web.
  const WIKI_RE = /\[\[([^[\]\n]+?)\]\]/g;
  const MDLINK_RE = /\[([^[\]\n]+)\]\(((?:https?:\/\/|www\.)[^\s)]+)\)/gi;
  const LINK_SEP_RE = /\s*›\s*/;
  const tagsOf = (t) => [...t.matchAll(TAG_RE)].map((m) => m[2].toLowerCase());
  // A tag covers itself and everything nested under it: #work matches #work/clients.
  const tagHas = (tags, tag) => !!tags && tags.some((x) => x === tag || x.startsWith(tag + '/'));
  // Markdown in the text (docs/PRODUCT.md, "Markdown in the editor"). Emphasis is found in plain text only: never inside
  // `code`, a link or a web address, so an address with underscores or stars stays whole.
  const MD_CODE_RE = /(`+)(?!`)(.*?[^`])\1(?!`)/g;
  const MD_EMPH = [
    [/\*\*(?=\S)(.*?\S)\*\*/g, '**', 'md-b'],
    [/(?<![\p{L}\p{N}_])__(?=\S)(.*?\S)__(?![\p{L}\p{N}_])/gu, '__', 'md-b'],
    [/~~(?=\S)(.*?\S)~~/g, '~~', 'md-s'],
    [/(?<![*\\])\*(?=[^\s*])(.*?[^\s*\\])\*(?!\*)/g, '*', 'md-i'],
    [/(?<![\p{L}\p{N}_\\])_(?=[^\s_])(.*?[^\s_])_(?![\p{L}\p{N}_])/gu, '_', 'md-i'],
  ];
  // The places in a line where emphasis can't start: links and web addresses, as [start, end) pairs.
  function linkSpans(s) {
    const out = [];
    for (const re of [WIKI_RE, MDLINK_RE, URL_RE]) for (const m of s.matchAll(re)) {
      const a = m.index, b = a + m[0].length;
      if (!out.some(([x, y]) => a < y && b > x)) out.push([a, b]);
    }
    return out.sort((x, y) => x[0] - y[0]);
  }
  // Plain words with their emphasis markers dropped (titles, breadcrumbs, the timer): **Write** the _copy_ → Write the copy.
  function stripEmph(s) {
    let out = '', i = 0;
    const plain = (t) => MD_EMPH.reduce((x, [re]) => x.replace(re, '$1'), t);
    for (const [a, b] of linkSpans(s)) { out += plain(s.slice(i, a)) + s.slice(a, b); i = b; }
    return out + plain(s.slice(i));
  }
  // How a line reads outside the editor (timer, breadcrumbs): links show their text, not their brackets; no Markdown marks.
  const plainText = (s) => stripEmph(s.replace(MD_CODE_RE, '$2')).replace(WIKI_RE, (_, t) => t.split(LINK_SEP_RE).pop()).replace(MDLINK_RE, '$1');
  // A code fence: ``` or ~~~ (three or more), then an optional language. Only a fence that's closed makes a code block,
  // so typing ``` never turns the rest of the page into code (and its steps out of the run) on the way.
  const FENCE_RE = /^(`{3,}|~{3,})\s*([^`\s]*)[^`]*$/;
  // The Markdown list marks a line can start with: `- `, `* `, `+ `, `1. `, and a checkbox `- [ ] ` / `- [x] `.
  const MD_BOX_RE = /^[-*+]\s+\[( |x|X)\](?=\s|$)\s*/;
  // Which lines are in a code block: index → { role: open|body|close, at: the opening line, lang }. A fence closes on a
  // line of the same character, at least as long, with nothing after it.
  function codeFences(raws) {
    const out = {};
    for (let i = 0; i < raws.length; i++) {
      const m = raws[i].trim().match(FENCE_RE); if (!m) continue;
      const ch = m[1][0], n = m[1].length;
      let j = i + 1;
      while (j < raws.length) { const c = raws[j].trim(); if (c.length >= n && c[0] === ch && new RegExp(`^\\${ch}{${n},}$`).test(c)) break; j++; }
      if (j >= raws.length) continue; // never closed: not a code block (yet)
      out[i] = { role: 'open', at: i, lang: m[2] || '' };
      for (let k = i + 1; k < j; k++) out[k] = { role: 'body', at: i };
      out[j] = { role: 'close', at: i };
      i = j;
    }
    return out;
  }
  const isQuestion = (t) => /^\?/.test(t);
  function taskMatch(line) {
    const m = line.match(SEP_RE) || line.match(UNIT_RE);
    return m && m[1].trim() && !/^[-–—:|=@]+$/.test(m[1].trim()) ? m : null;
  }
  // ─── Units (docs/MODES.md, "One language on every page") ───
  // `m`, `h` and `p` mean the same on every page; a bare number takes the page's default (plan: minutes, project:
  // pomodoros). Every task gets `mins` (how long it takes on the clock, the breaks inside it included) and `focus`
  // (its minutes of focus). A line written in pomodoros also gets `count`: `count != null` is how to tell them apart.
  // Break words (`coffee - 10`) are a rest block on any page, so their bare number is minutes everywhere (`brk`).
  const defaultUnit = (kind, brk) => (brk || kind === 'plan' ? 'm' : 'p');
  const unitOf = (u, kind, brk) => { u = (u || '').toLowerCase(); return !u ? defaultUnit(kind, brk) : /^h/.test(u) ? 'h' : /^m/.test(u) ? 'm' : 'p'; };
  // n pomodoros back to back: focus, short break, focus … (a long break every `longEvery`, counted from `from`).
  function pomoSegs(n, from = 0) {
    const { pomo, short, long, longEvery } = S.settings, out = [];
    for (let k = 0; k < n; k++) {
      if (k) { const lg = (from + k) % longEvery === 0; out.push({ mins: lg ? long : short, isBreak: true, long: lg }); }
      out.push({ mins: pomo, isBreak: false });
    }
    return out;
  }
  function measure(n, u, kind, brk) {
    const unit = unitOf(u, kind, brk);
    if (unit !== 'p') { const mins = Math.round((unit === 'h' ? n * 60 : n) * 100) / 100; return { mins, focus: mins, unit }; }
    const count = Math.max(1, Math.round(n));
    return { count, focus: count * S.settings.pomo, mins: pomoSegs(count).reduce((a, s) => a + s.mins, 0), unit };
  }
  // "6 pomodoros + 15m": a project's two kinds of size, each in its own unit. `short` drops the word.
  function pomoMins(p, m, short) {
    m = Math.round(m || 0);
    if (!m) return short ? String(p) : plural(p, 'pomodoro');
    if (!p) return fmtDur(m);
    return `${short ? p : plural(p, 'pomodoro')} + ${fmtDur(m)}`;
  }

  // ───────────────────────── Outline ─────────────────────────
  // Indentation is the structure (docs/OUTLINE.md): a line belongs to the nearest line above it that is indented less.
  const DONE_RE = /^(?:✓|✔|\[x\])\s*/i;
  const KEY_SEP = ' › ';
  const indentOf = (raw) => { let c = 0; for (const ch of raw) { if (ch === ' ') c++; else if (ch === '\t') c += 2; else break; } return c; };
  const dedent = (raw, n) => { let i = 0, c = 0; while (i < raw.length && c < n && (raw[i] === ' ' || raw[i] === '\t')) { c += raw[i] === '\t' ? 2 : 1; i++; } return raw.slice(i); };
  const reindent = (s, n) => (n && s !== '' ? ' '.repeat(n) + s : s);

  const parseMemo = new Map();
  // One entry per line: task (a step), group (a parent with steps under it), note, q, comment or blank.
  function parseLines(text, kind) {
    const st = S.settings, mk = `${kind}|${st.pomo}|${st.short}|${st.long}|${st.longEvery}|${text}`;
    if (parseMemo.has(mk)) return parseMemo.get(mk);
    const raws = (text || '').split('\n'), fences = codeFences(raws);
    const L = raws.map((raw, i) => {
      const t = raw.trim();
      const l = { line: i, ind: t ? indentOf(raw) : -1, parent: -1, end: i, depth: 0, kids: false, own: false, done: false };
      // A code block's lines are code: never a step, a tag or a link, and they ride under the fence that opens them.
      const fc = fences[i];
      if (fc) return Object.assign(l, { type: 'code', fence: fc.role, lang: fc.lang, at: fc.at, tags: [], name: t.toLowerCase(), title: fc.role === 'open' ? (fc.lang || 'code') : t });
      if (!t) return Object.assign(l, { type: 'blank' });
      l.tags = tagsOf(t);
      if (isComment(t)) {
        const h = t.match(/^(#{1,6})(?:\s|$)/);
        return Object.assign(l, { type: 'comment', heading: h ? h[1].length : 0, name: t.toLowerCase(), title: plainText(t.replace(/^(#+|\/\/)\s*/, '')) });
      }
      if (isQuestion(t)) return Object.assign(l, { type: 'q', q: t.slice(1).trim().toLowerCase(), name: t.toLowerCase(), title: t });
      // `- [x] ` is checked like `✓ `; `- [ ] ` is a checkbox not ticked yet. Either way the box isn't part of the name.
      const box = t.match(MD_BOX_RE);
      const own = box ? box[1] !== ' ' : DONE_RE.test(t), line = (box ? t.slice(box[0].length) : t.replace(DONE_RE, '').replace(BULLET_RE, '')).trim();
      // A separator still waiting for its number ("Development - ") isn't part of the name.
      const label = line.replace(/\s+[-–—:|=@]+$/, '') || line;
      Object.assign(l, { own, type: 'note', name: label.toLowerCase(), title: cap(plainText(label)) });
      const m = taskMatch(line);
      if (!m) return l;
      let name = m[1].trim(), note = '';
      // "(note)" at the end is a detail, but not the address of a [label](link).
      const pm = !/\]\([^)]*\)\s*$/.test(name) && name.match(/^(.*?)\s*\((.*)\)\s*$/);
      if (pm) { if (pm[1].trim()) { name = pm[1].trim(); note = pm[2].trim(); } else { name = pm[2].trim(); } }
      // The timer and dock show a task's name without its tags (#work belongs to the line, not the name).
      const shown = plainText(name).replace(TAG_RE, '$1').replace(/\s+/g, ' ').trim() || plainText(name);
      const item = { type: 'task', title: cap(shown), note: plainText(note), name: m[1].trim().toLowerCase(), isBreak: BREAK_RE.test(line), error: false };
      Object.assign(item, measure(parseFloat(m[2]), m[3], kind, item.isBreak));
      // A rest block in a project is only a length, even written in pomodoros (as in a plan: planPomos).
      if (item.isBreak && kind !== 'plan' && item.count != null) { delete item.count; item.focus = 0; }
      if (!(item.mins > 0)) return l;
      return Object.assign(l, item);
    });
    const stack = [];
    L.forEach((l, i) => {
      if (l.type === 'blank') return;
      // Inside a code block: a child of its opening fence, whatever its indentation, and never anyone's parent.
      if (l.type === 'code' && l.fence !== 'open') {
        const P = L[l.at];
        l.parent = l.at; l.depth = P.depth + 1; P.kids = true; l.done = P.done;
        l.path = [...P.path, P.title]; l.key = P.key + KEY_SEP + '\u0000' + (i - l.at);
        for (let a = l.at; a >= 0; a = L[a].parent) L[a].end = i;
        return;
      }
      while (stack.length && L[stack[stack.length - 1]].ind >= l.ind) stack.pop();
      const p = stack.length ? stack[stack.length - 1] : -1;
      if (p >= 0) {
        const P = L[p];
        l.parent = p; l.depth = P.depth + 1; P.kids = true; l.done = P.done;
        l.path = [...P.path, P.title]; l.key = P.key + KEY_SEP + l.name;
        for (let a = p; a >= 0; a = L[a].parent) L[a].end = i;
      } else { l.path = []; l.key = l.name; }
      l.done = l.done || l.own;
      stack.push(i);
    });
    // A line with a task anywhere under it is a branch: it adds up, the steps under it run.
    L.forEach((l) => { if (l.type === 'task') for (let a = l.parent; a >= 0; a = L[a].parent) L[a].branch = true; });
    L.forEach((l) => {
      if (!l.branch || l.type === 'q') return;
      // A project parent's own number is in its own unit: pomodoros, or minutes (`bmins`) when written in minutes.
      if (l.type === 'task') { l.budget = kind === 'plan' || l.count == null ? l.mins : l.count; l.bmins = kind !== 'plan' && l.count == null; }
      l.type = 'group';
    });
    if (parseMemo.size > 40) parseMemo.clear();
    parseMemo.set(mk, L);
    return L;
  }
  const parse = (text, kind) => parseLines(text, kind).filter((x) => x.type === 'task');

  // The lines a branch covers: [from, to, root]. The whole page when key is null; null when the branch is gone.
  function scopeRange(L, key) {
    if (!key) return [0, L.length - 1];
    const r = L.findIndex((l) => l.type !== 'blank' && l.key === key);
    // Zoomed into a single step, that step is the whole branch.
    return r < 0 ? null : [L[r].type === 'task' ? r : r + 1, L[r].end, r];
  }
  const inRange = (rg, i) => !!rg && i >= rg[0] && i <= rg[1];
  // The branch a line sits in (its parent), for questions and nudges.
  const parentKey = (L, l) => (l.parent >= 0 ? L[l.parent].key : null);

  // ─── Roll-up (docs/OUTLINE.md, "Roll-up, case by case") ───
  // A parent's own number is its size until it's broken down: it counts the larger of its own number and its children.
  // The part not broken down yet is its `gap` (shown as "spare"); children adding up to more is `over` (gold).
  // In a plan the spare time is only shown: the steps are what run, so a plan parent's size is its steps.
  // Every task and parent gets a node; the page itself is node -1, so the page total is what the top-level lines show.
  //   size     what it counts for: steps' estimate, or max(own number, children) for a parent
  //   kids     what its children add up to (plus pomodoros logged on it before it was split)
  //   gap/over own number minus kids / kids minus own number (0 when it has no number of its own)
  //   gaps     spare amount still open anywhere in it (its own gap and its children's)
  //   counted  progress (project): full steps, capped dots, everything when checked off. logged: dots, uncapped
  //   mins     minutes still to run (plan)
  //   open     open steps, plus open gaps in a project; 0 means done. steps / openSteps: steps under it (runnable ones)
  // Mixed units roll up in the parent's unit (docs/MODES.md, Decided 5). Every node also carries its effort in
  // minutes of focus (one pomodoro = `pomo` minutes; the breaks between pomodoros aren't effort), and `u`, the unit it
  // reads in: its own number's unit, else the page's default.
  //   f / fk / fb  its size / what its children add up to / its own number, in minutes of focus
  //   fc / fl      counted / logged progress (project), in minutes of focus
  //   fgap / fover / fgaps  spare, over, and spare still open anywhere in it, in minutes of focus
  //   gap / over   the same two in its own unit (pomodoros, possibly a fraction, or minutes)
  // A project's page totals keep two ledgers, by how the steps run: pomodoros (size, counted, gaps) and minutes
  // (msize, mcounted, mkids, mgaps; `mins` is what's still to run, as in a plan). A pomodoro parent's spare goes into
  // them as whole pomodoros plus the minutes left over; a minute parent's spare is minutes.
  // Memoised like parseLines: one paint asks for it from half a dozen places. Read-only for callers.
  const rollMemo = new WeakMap();
  const blankNode = () => ({ size: 0, kids: 0, budget: 0, gap: 0, over: 0, gaps: 0, counted: 0, logged: 0, mins: 0, open: 0, steps: 0, openSteps: 0, first: -1, msize: 0, mkids: 0, mcounted: 0, mgaps: 0,
    u: '', rests: 0, f: 0, fk: 0, fb: 0, fc: 0, fl: 0, fgap: 0, fover: 0, fgaps: 0 });
  function rollup(doc, L) {
    const pk = JSON.stringify(doc.progress || {}), hit = rollMemo.get(L);
    if (hit && hit.pk === pk) return hit.R;
    const R = new Map(), prog = doc.progress || {}, plan = doc.kind === 'plan', pomo = S.settings.pomo;
    const get = (i) => { let g = R.get(i); if (!g) R.set(i, (g = blankNode())); return g; };
    get(-1);
    // A plan parent in h/m is a box of clock time: what its steps take to run, the breaks between its pomodoros included.
    const all = plan ? planPomos(L.filter((l) => l.type === 'task').map(({ line, mins, focus, count, isBreak, key }) => ({ line, mins, focus, count, isBreak, key }))) : [];
    const clockMins = (l) => { const xs = all.filter((x) => x.line > l.line && x.line <= l.end); return xs.reduce((a, x) => a + x.mins, 0) - (xs.length ? xs[0].lead : 0); };
    // Bottom up: a line's children (always below it) are added up before the line itself.
    for (let i = L.length - 1; i >= 0; i--) {
      const l = L[i];
      if (l.type !== 'task' && l.type !== 'group') continue;
      const g = get(i);
      if (l.type === 'task' && !plan && l.count == null) rollMinutes(g, l, prog[l.key] || 0, i);
      else if (l.type === 'task') {
        const d = prog[l.key] || 0, complete = plan ? l.done : l.done || d >= l.count;
        g.size = g.kids = plan ? l.mins : l.count; g.logged = d; g.steps = 1;
        g.counted = plan ? 0 : complete ? l.count : Math.min(d, l.count);
        if (!complete) { g.open = g.openSteps = 1; g.first = i; if (plan) g.mins = l.mins; }
        g.u = l.count != null && !l.isBreak ? 'p' : 'm';
        g.f = g.fk = l.isBreak ? 0 : g.u === 'p' ? l.count * pomo : l.mins;
        if (!plan) { g.fc = g.counted * pomo; g.fl = d * pomo; }
      } else rollGroup(g, l, plan ? 0 : prog[l.key] || 0, doc.kind, plan ? clockMins(l) : 0);
      const p = get(l.parent);
      p.kids += g.size; p.counted += g.counted; p.logged += g.logged; p.mins += g.mins; p.gaps += g.gaps;
      p.open += g.open; p.steps += g.steps; p.openSteps += g.openSteps;
      p.mkids += g.msize; p.mcounted += g.mcounted; p.mgaps += g.mgaps;
      p.fk += g.f; p.fc += g.fc; p.fl += g.fl; p.fgaps += g.fgaps;
      p.rests += g.rests;
      if (g.first >= 0 && (p.first < 0 || g.first < p.first)) p.first = g.first;
    }
    const top = R.get(-1); top.size = top.kids; top.msize = top.mkids; top.f = top.fk;
    top.u = defaultUnit(doc.kind);
    rollMemo.set(L, { pk, R });
    return R;
  }
  // A parent: its children are added up already. `pre` is progress logged on it before it had steps (pomodoros, or
  // minutes run when it was a line in minutes).
  function rollGroup(g, l, pre, kind, clock) {
    const plan = kind === 'plan', pomo = S.settings.pomo;
    g.budget = l.budget || 0;
    g.u = g.budget ? (plan ? (l.count != null ? 'p' : 'm') : l.bmins ? 'm' : 'p') : defaultUnit(kind);
    if (pre) {
      if (l.bmins) { g.mkids += pre; g.mcounted += pre; } else { g.kids += pre; g.logged += pre; g.counted += pre; }
      const fp = l.bmins ? pre : pre * pomo; g.fk += fp; g.fc += fp; g.fl += fp;
    }
    g.fb = !g.budget ? 0 : g.u === 'p' ? (l.count != null ? l.count : g.budget) * pomo : l.mins;
    g.f = plan ? g.fk : Math.max(g.fb, g.fk);
    if (plan && g.u === 'm') g.fk = clock;
    g.fgap = g.fb ? Math.max(0, g.fb - g.fk) : 0;
    g.fover = g.fb ? Math.max(0, g.fk - g.fb) : 0;
    const inU = (x) => (g.u === 'p' ? x / pomo : x);
    g.gap = inU(g.fgap); g.over = inU(g.fover);
    // Spare, for the page's two ledgers: whole pomodoros, and the minutes left over.
    const gp = g.u === 'p' ? Math.floor(g.fgap / pomo + 1e-9) : 0, gm = Math.round((g.fgap - gp * pomo) * 100) / 100;
    g.size = plan ? g.kids : g.kids + gp;
    g.msize = g.mkids + (plan ? 0 : gm);
    if (!g.steps && g.rests) g.open++; // a branch of only rest blocks isn't done before they've run
    if (l.done) { g.rests = 0; g.counted = plan ? 0 : g.size; g.mcounted = g.msize; g.fc = g.f; g.open = g.openSteps = g.mins = g.gaps = g.mgaps = g.fgaps = 0; g.first = -1; }
    else if (g.fgap) { g.fgaps += g.fgap; if (plan) g.gaps += g.fgap; else { g.gaps += gp; g.mgaps += gm; g.open++; } }
  }
  // A project step written in minutes: one block of that length. Its progress is minutes run, so "+10 min" on it
  // (which raises the number in the text) leaves ten minutes to run.
  function rollMinutes(g, l, d, i) {
    const complete = l.done || d >= l.mins;
    // A rest block (`coffee - 10`) runs, but it isn't effort: it adds nothing, and holds nothing open next to real steps.
    if (l.isBreak) { g.u = 'm'; g.rests = complete ? 0 : 1; return; }
    g.size = g.kids = 0; g.msize = l.mins; g.mcounted = complete ? l.mins : Math.min(d, l.mins); g.steps = 1;
    if (!complete) { g.open = g.openSteps = 1; g.first = i; g.mins = Math.max(0, l.mins - d); }
    g.u = 'm'; g.f = g.fk = l.mins; g.fc = g.mcounted; g.fl = d;
  }
  // An amount of effort (minutes of focus) in a unit: `m` → "1h 20m"; `p` → "2p 10m", or a bare "2" when it's whole
  // pomodoros and `bare` is set (a pure-pomodoro branch reads as before: "2 spare", "0/4").
  function fmtP(fm, bare) {
    const pomo = S.settings.pomo; let p = Math.floor(fm / pomo + 1e-9), m = Math.round(fm - p * pomo);
    if (m >= pomo) { p++; m = 0; }
    if (!m) return bare || !p ? String(p) : `${p}p`;
    return p ? `${p}p ${fmtDur(m)}` : fmtDur(m);
  }
  const fmtU = (fm, u, bare) => (u === 'p' ? fmtP(fm, bare) : fmtDur(fm));
  const wholeP = (fm) => { const x = fm / S.settings.pomo; return Math.abs(x - Math.round(x)) < 0.02; };
  // "N pomodoros" when it's whole pomodoros, else "2p 10m" / "1h 20m": for hover titles.
  const fmtUWords = (fm, u) => (u === 'p' && wholeP(fm) ? plural(Math.round(fm / S.settings.pomo), 'pomodoro') : fmtU(fm, u));
  // done / size in a node's unit: "1/4" for whole pomodoros, else "1p 15m/3p 5m", or minutes "20m/1h".
  function fracU(g) {
    if (g.u !== 'p') return [fmtDur(g.fc), fmtDur(g.f)];
    const bare = wholeP(g.fc) && wholeP(g.f);
    return [fmtP(g.fc, bare), fmtP(g.f, bare)];
  }
  // The roll-up node for a branch (or a step, or the whole page when key is null).
  function nodeFor(doc, L, key) {
    const R = rollup(doc, L), rg = scopeRange(L, key) || scopeRange(L, null);
    if (rg[2] == null) return R.get(-1);
    // A parent with no steps under it yet adds up to nothing.
    return R.get(rg[2]) || blankNode();
  }
  // A parent's own number reads as an estimate in the text: 'over' when its steps add up to more, else 'est'.
  function budgetMarks(doc, L) {
    const R = rollup(doc, L), out = {};
    L.forEach((l) => { if (l.type === 'group' && l.budget) out[l.line] = R.get(l.line).over ? 'over' : 'est'; });
    return out;
  }

  // The editor shows leading whitespace as one tab per column, and CSS gives a tab a fixed width (`tab-size`),
  // so a level of indentation is equally wide in any font. Only leading whitespace differs between a view line
  // and its page line: view → page turns each leading character back into a space (one column each).
  const LEAD_RE = /^[ \t]*/;
  const toView = (s) => { const w = s.match(LEAD_RE)[0]; return w ? '\t'.repeat(indentOf(w)) + s.slice(w.length) : s; };
  const fromView = (s) => { const w = s.match(LEAD_RE)[0]; return w ? ' '.repeat(w.length) + s.slice(w.length) : s; };
  // Offset c on page line r ↔ offset on its view line (dedented by `base` columns).
  function toViewCol(r, base, c) {
    const w = r.match(LEAD_RE)[0];
    if (c >= w.length) return Math.max(0, indentOf(w) - base) + (c - w.length);
    return Math.max(0, indentOf(r.slice(0, c)) - base);
  }
  function toPageCol(r, base, o) {
    const w = r.match(LEAD_RE)[0], vl = Math.max(0, indentOf(w) - base);
    if (o >= vl) return w.length + (o - vl);
    let i = 0, c = 0; while (i < w.length && c < o + base) { c += w[i] === '\t' ? 2 : 1; i++; }
    return i;
  }

  // What an editor shows of a page: the zoomed branch (dedented to the left edge) with folded children hidden.
  // `vis[k]` is the page line shown on view line k; hidden lines ride along with the visible line above them.
  // `only` (a set of page lines, from a search) shows just those lines, folds ignored, as Dynalist does; when none of
  // them is in the zoomed branch the view is the usual one. Hidden lines still ride with the visible line above.
  // `hide` (page lines, from hideDoneLines) leaves those lines out with everything under them, the way a fold does:
  // they ride with the visible line above, so typing never deletes them. A search's `only` wins over it, and a view
  // that would be left empty shows everything instead (there's never an empty page to type into).
  function projectView(doc, only, hide) {
    const raws = doc.text.split('\n'), L = parseLines(doc.text, doc.kind), folded = doc.folded || {};
    let from = 0, to = raws.length - 1, base = 0, root = -1;
    if (doc.zoom) {
      root = L.findIndex((l) => l.type !== 'blank' && l.key === doc.zoom);
      if (root >= 0) {
        from = root + 1; to = L[root].end;
        let min = Infinity; for (let i = from; i <= to; i++) if (L[i].ind >= 0) min = Math.min(min, L[i].ind);
        base = min === Infinity ? L[root].ind + 2 : min;
      }
    }
    let vis = [];
    if (only) {
      for (let i = from; i <= to; i++) if (only.has(i)) vis.push(i);
      // Lines above the first one shown stay where they are (mapEdit keeps everything before `from` untouched).
      if (vis.length) from = vis[0]; else only = null;
    }
    let hidden = 0;
    if (!only && hide && hide.size) {
      for (let i = from; i <= to; i++) {
        if (hide.has(i)) { for (let j = i; j <= L[i].end; j++) if (L[j].type === 'task' || L[j].type === 'group') hidden++; i = L[i].end; continue; }
        vis.push(i); if (L[i].kids && folded[L[i].key]) i = L[i].end;
      }
      if (!vis.length || vis.every((i) => L[i].type === 'blank')) { vis = []; hidden = 0; }
      else from = vis[0];
    }
    if (!only && !vis.length) for (let i = from; i <= to; i++) { vis.push(i); if (L[i].kids && folded[L[i].key]) i = L[i].end; }
    return { root, base, from, to, vis, only: !!only, hidden, empty: !vis.length, lines: vis.length ? vis.map((i) => toView(dedent(raws[i], base))) : [''], full: doc.text };
  }
  // Map an edit of the view back onto the full page. Unchanged lines keep their hidden children;
  // lines that were replaced hand theirs to the last new line, so typing never deletes what's folded away.
  function mapEdit(view, newLines) {
    const old = view.lines, raws = view.full.split('\n');
    const chunk = (k) => (view.empty ? [''] : raws.slice(view.vis[k], k + 1 < view.vis.length ? view.vis[k + 1] : view.to + 1));
    let p = 0; while (p < old.length && p < newLines.length && old[p] === newLines[p]) p++;
    let s = 0; while (s < old.length - p && s < newLines.length - p && old[old.length - 1 - s] === newLines[newLines.length - 1 - s]) s++;
    const out = raws.slice(0, view.from), vis = [];
    const push = (lines) => { vis.push(out.length); out.push(...lines); };
    for (let k = 0; k < p; k++) push(chunk(k));
    const om = old.length - p - s, nm = newLines.length - p - s;
    if (om === nm) for (let j = 0; j < nm; j++) push([reindent(fromView(newLines[p + j]), view.base), ...chunk(p + j).slice(1)]);
    else {
      const tails = []; for (let j = 0; j < om; j++) tails.push(...chunk(p + j).slice(1));
      for (let j = 0; j < nm; j++) push([reindent(fromView(newLines[p + j]), view.base)]);
      out.push(...tails);
    }
    for (let k = old.length - s; k < old.length; k++) push(chunk(k));
    const to = out.length - 1;
    out.push(...raws.slice(view.to + 1));
    const full = out.join('\n');
    return { full, view: { ...view, lines: newLines, vis, to, empty: false, full } };
  }

  // Keep logged pomodoros, folds, zoom and the running timer attached to lines when they're renamed or re-parented.
  // Lines are matched by position around the edit; a key that still exists elsewhere is never moved.
  // A structural edit that knows where every line went (a move) passes `known` pairs of [old line, new line].
  function carryKeys(doc, oldText, newText, known) {
    if (oldText === newText) return;
    const A = parseLines(oldText, doc.kind), B = parseLines(newText, doc.kind);
    const a = oldText.split('\n'), b = newText.split('\n'), pairs = known || [];
    let p = 0; while (!known && p < a.length && p < b.length && a[p] === b[p]) p++;
    let s = 0; while (!known && s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
    for (let i = 0; i < p; i++) pairs.push([i, i]);
    if (!known && a.length === b.length) for (let i = p; i < a.length - s; i++) pairs.push([i, i]);
    for (let k = 0; k < s; k++) pairs.push([a.length - 1 - k, b.length - 1 - k]);
    const keysOf = (L) => new Set(L.filter((l) => l.type !== 'blank').map((l) => l.key));
    const oldKeys = keysOf(A), newKeys = keysOf(B), r = S.run, mine = r && r.docId === doc.id;
    doc.folded = doc.folded || {};
    pairs.forEach(([i, j]) => {
      const o = A[i], n = B[j];
      if (o.type === 'blank' || n.type === 'blank' || o.key === n.key || newKeys.has(o.key) || oldKeys.has(n.key)) return;
      if (doc.progress[o.key] && !doc.progress[n.key]) { doc.progress[n.key] = doc.progress[o.key]; delete doc.progress[o.key]; }
      if (doc.took && doc.took[o.key] && !doc.took[n.key]) { doc.took[n.key] = doc.took[o.key]; delete doc.took[o.key]; }
      if (doc.folded[o.key]) { doc.folded[n.key] = true; delete doc.folded[o.key]; }
      if (doc.zoom === o.key) doc.zoom = n.key;
      navRekey(doc, o.key, n.key);
      if (mine) {
        if (r.taskKey === o.key) { r.taskKey = n.key; r.title = n.title; r.note = n.note || ''; }
        if (r.lastKey === o.key) r.lastKey = n.key;
        if (r.curKey === o.key) r.curKey = n.key;
        if (r.subKey === o.key) r.subKey = n.key;
        if (r.scope === o.key) r.scope = n.key;
        if (r.items) r.items.forEach((it) => { if (it.key === o.key) it.key = n.key; });
      }
    });
    if (doc.zoom && !newKeys.has(doc.zoom)) doc.zoom = null;
  }

  // Runnable steps of a plan (in reading order, depth first), as the timer will walk them.
  // A parent's spare time (its own number past its steps) is shown, never run.
  // `pin` (pinOf a live run) keeps the running block's place among the run's pomodoros; see planPomos.
  // `from`: a run started at a later line ({ key, skip }) runs from that line down; the lines above it aren't in the
  // run at all (owner, Dec 2026: "start from that line and nothing happens to the ones at the top"). Its place is the
  // start line's, while that line is on the page (checked or not); after that, the keys that were above it.
  function planSnapshot(doc, scope, pin, from) {
    const L = parseLines(doc.text, 'plan'), rg = scopeRange(L, scope); if (!rg) return [];
    const cut = rg[2] != null && rg[0] !== rg[2] ? L[rg[2]].depth : 0; // the path keeps the zoomed branch's own name
    const head = from && L.find((l) => l.type === 'task' && l.key === from.key), skip = from && !head ? new Set(from.skip) : null;
    const items = L.filter((l) => l.type === 'task' && !l.done && inRange(rg, l.line) && (!head || l.line >= head.line) && (!skip || !skip.has(l.key)))
      .map(({ key, title, note, mins, isBreak, line, path, parent, count, focus }) => ({ key, title, note, mins, isBreak, line, path: path.slice(cut), up: parent, count, focus }));
    planPomos(items, pin);
    // `ends`: the branches inside the run that this block finishes, outermost first.
    const last = new Map(), mine = (a) => a >= 0 && (rg[2] == null || a > rg[2]);
    items.forEach((x, i) => { for (let a = x.up; mine(a); a = L[a].parent) last.set(a, i); });
    return items.map((x, i) => {
      const ends = []; for (let a = x.up; mine(a); a = L[a].parent) if (last.get(a) === i) ends.unshift(L[a].title);
      delete x.up; x.ends = ends; return x;
    });
  }
  // A plan line in pomodoros (`Proposal - 2p`) runs real pomodoros: its block is focus, break, focus (`segs`), and
  // its `mins` include those breaks. Long breaks come every `longEvery` pomodoros, counted across the run.
  // A break line written in pomodoros (`walk - 1p`) is only a length.
  // Pomodoro lines back to back in the run (`A - 1p`, `B - 1p`; Decided 7) get the break between them too. It belongs to
  // neither line's text: it's the first part of the second line's block (`lead`, its minutes in `x.lead`), so the
  // first line ends (and asks) when its focus does, and the second line's start time is when its focus starts.
  // Only what runs is in `items`: a checked line between two others isn't there, so they're back to back.
  // A live run remembers what came before its block (`pin`: how many pomodoros, and whether a break opens it). Checking
  // off the line before it takes that line out of `items`, and must not take the break, or shift the parts, with it.
  function planPomos(items, pin) {
    const { short, long, longEvery } = S.settings, at = pin && items.some((x) => x.key === pin.key) ? locate(items, pin.key, pin.index) : -1;
    let n = 0, prev = false;
    items.forEach((x, i) => {
      if (i === at) { n = pin.n; prev = pin.lead; }
      x.lead = 0; x.n0 = n;
      if (x.count == null || x.isBreak) { delete x.count; x.focus = x.isBreak ? 0 : x.mins; prev = false; return; }
      x.segs = pomoSegs(x.count, n);
      if (prev) { const lg = n % longEvery === 0; x.segs.unshift({ mins: lg ? long : short, isBreak: true, long: lg, lead: true }); x.lead = x.segs[0].mins; }
      n += x.count; prev = true;
      x.mins = x.segs.reduce((a, sg) => a + sg.mins, 0);
    });
    return items;
  }
  // A live run's blocks, as it sees them (its branch, and where it started).
  const runSnap = (doc, r, pin) => planSnapshot(doc, r.scope, pin, r.from);
  // The lines above where a run started: not in it, and left as they are.
  const aboveRun = (doc, l) => { const r = S.run; return !!(r && r.docId === doc.id && r.kind === 'plan' && r.from && planSnapshot(doc, r.scope).some((x) => x.key === l.key) && !runSnap(doc, r).some((x) => x.key === l.key)); };
  function pinOf(r) {
    const it = r && r.kind === 'plan' && r.curKey != null && r.items && r.items[r.index];
    return it ? { key: r.curKey, index: r.index, n: it.n0 || 0, lead: !!it.lead } : null;
  }
  // The pin for the block that follows `it` when `it` leaves the run (checked off or deleted). `ran`: it had its focus.
  const pinAfter = (it, key, index, ran) => ({ key, index, n: (it.n0 || 0) + (it.segs && ran ? it.count : 0), lead: !!it.segs && (ran || !!it.lead) });
  const onLead = (r) => { const sg = planSeg(r); return !!(sg && sg.lead); };
  // Start the block's focus straight away, without the break before it.
  const skipLead = (r) => { if (r.items[r.index].lead) Object.assign(r, { sub: 1, subKey: r.curKey, subSpent: 0, subBreaks: 0, subLead: 0 }); };
  // Pomodoros finished before part k of a block, and the cue a block starts with (its lead break, if it has one).
  const pomosBefore = (it, k) => it.segs.slice(0, k).filter((sg) => !sg.isBreak).length;
  const cueOf = (it) => (it.isBreak || (it.segs && it.segs[0].isBreak) ? 'break' : 'focus');
  // When a plan block's own time starts (after its lead break), for the start time on its line.
  const shownAt = (P, i) => P.at.get(P.tasks[i].line) + (P.tasks[i].lead || 0) * 60000;
  // ⌘⇧↵ on page lines `fs`: check them off, or uncheck them when they're all done already.
  // Unchecking a line that's only done because a parent is checked moves the check down: the parent is unchecked
  // and everything else that was done under it gets its own ✓, so only that line (and the branches around it) reopen.
  // Returns { text, delta } (characters added per line, for the caret) or null.
  function toggleChecks(text, kind, fs) {
    const raws = text.split('\n'), L = parseLines(text, kind), delta = new Map();
    fs = fs.filter((f) => L[f] && !['blank', 'q', 'comment', 'code'].includes(L[f].type));
    if (!fs.length) return null;
    const lead = (f) => raws[f].match(/^[ \t]*/)[0];
    // A Markdown checkbox (`- [ ] `) is ticked in place; any other line gets a ✓ in front.
    const box = (f, ch) => { const w = lead(f), m = raws[f].slice(w.length).match(MD_BOX_RE); if (!m) return false; const at = w.length + m[0].indexOf('[') + 1; raws[f] = raws[f].slice(0, at) + ch + raws[f].slice(at + 1); delta.set(f, 0); return true; };
    const on = (f) => { if (L[f].own || box(f, 'x')) return; const w = lead(f); raws[f] = w + '✓ ' + raws[f].slice(w.length); delta.set(f, 2); };
    const off = (f) => { if (!L[f].own || delta.has(f) || box(f, ' ')) return; const w = lead(f), m = raws[f].slice(w.length).match(DONE_RE); raws[f] = w + raws[f].slice(w.length + m[0].length); delta.set(f, -m[0].length); };
    if (!fs.every((f) => L[f].done)) { fs.forEach(on); return { text: raws.join('\n'), delta }; }
    const path = new Set(fs), above = new Set();
    fs.forEach((f) => { for (let a = L[f].parent; a >= 0; a = L[a].parent) { path.add(a); above.add(a); } });
    fs.forEach(off); above.forEach(off);
    // Everything else that was done under a reopened line keeps its own ✓.
    above.forEach((a) => {
      if (!L[a].done || fs.includes(a)) return;
      L.forEach((c) => { if (c.parent === a && !path.has(c.line) && !['blank', 'q', 'comment', 'code'].includes(c.type)) on(c.line); });
    });
    return { text: raws.join('\n'), delta };
  }

  // ⌥⇧↑ / ⌥⇧↓: move line f with its children, within page lines lo..hi (what the editor shows).
  // Past a sibling it swaps. At the first or last child it leaves its parent: into the end (↑) or the start (↓) of the
  // parent's neighbouring branch if that has children, otherwise out, next to the parent. It never turns a plain
  // step into a branch; Tab does that. Returns { text, order, at, shift, unfold } or null:
  // order[newLine] = oldLine, at = the line's new index, shift = indent change, unfold = a key to open.
  function moveBlock(text, kind, f, dir, lo, hi) {
    const raws = text.split('\n'), L = parseLines(text, kind), l = L[f];
    if (!l || l.type === 'blank') return null;
    const idx = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(i); return o; };
    const block = idx(f, l.end);
    let order = null, shift = 0, unfold = null;
    // A sibling above or below: swap.
    let g = -1;
    if (dir < 0) { for (let i = f - 1; i >= lo; i--) { if (L[i].type === 'blank') continue; if (i === l.parent || L[i].ind < l.ind) break; if (L[i].parent === l.parent) { g = i; break; } } }
    else { for (let i = l.end + 1; i <= hi; i++) { if (L[i].type === 'blank') continue; if (L[i].parent === l.parent) g = i; break; } }
    if (g >= 0) {
      order = dir < 0
        ? [...idx(0, g - 1), ...block, ...idx(L[g].end + 1, f - 1), ...idx(g, L[g].end), ...idx(l.end + 1, raws.length - 1)]
        : [...idx(0, f - 1), ...idx(g, L[g].end), ...idx(l.end + 1, g - 1), ...block, ...idx(L[g].end + 1, raws.length - 1)];
    } else {
      // Leaving the parent. Not past the edge of what's shown (a zoomed branch keeps its lines).
      const p = l.parent; if (p < lo || p > hi) return null;
      const P = L[p], kidInd = (q) => { for (let i = q + 1; i <= L[q].end; i++) if (L[i].ind >= 0) return L[i].ind; return L[q].ind + 2; };
      let q = -1;
      if (dir < 0) { for (let i = p - 1; i >= lo; i--) { if (L[i].type === 'blank') continue; if (L[i].parent === P.parent) q = i; if (L[i].ind <= P.ind) break; } }
      else { for (let i = P.end + 1; i <= hi; i++) { if (L[i].type === 'blank') continue; if (L[i].parent === P.parent) q = i; break; } }
      if (q >= 0 && L[q].kids) {
        shift = kidInd(q) - l.ind; unfold = L[q].key;
        order = dir < 0
          ? [...idx(0, L[q].end), ...block, ...idx(L[q].end + 1, f - 1), ...idx(l.end + 1, raws.length - 1)]
          : [...idx(0, f - 1), ...idx(l.end + 1, q), ...block, ...idx(q + 1, raws.length - 1)];
      } else {
        shift = P.ind - l.ind;
        order = dir < 0
          ? [...idx(0, p - 1), ...block, ...idx(p, f - 1), ...idx(l.end + 1, raws.length - 1)]
          : [...idx(0, f - 1), ...idx(l.end + 1, P.end), ...block, ...idx(P.end + 1, raws.length - 1)];
      }
    }
    const inBlock = (i) => i >= f && i <= l.end;
    const out = order.map((i) => (inBlock(i) && shift && raws[i].trim() ? (shift > 0 ? ' '.repeat(shift) + raws[i] : dedent(raws[i], -shift)) : raws[i]));
    return { text: out.join('\n'), order, at: order.indexOf(f), shift, unfold };
  }

  // ─── Drag to move (docs/PRODUCT.md "Drag to move") ───
  // A dragged line f takes its subtree along (folded and hidden-done lines too, as ⌥⇧↑↓ does). `f` can also be a list of
  // lines (the tops of a selection): each goes with its subtree, and they land together as siblings, in their order.
  // They're dropped in the gap before page line `at` (the next line shown, or the end of what's shown), at a depth
  // picked by where you let go. `above` is the line shown above the gap (default: the nearest line above it), `min` the
  // shallowest depth allowed (inside a zoom, one under the zoomed line, so a block can't leave the branch).
  const dragBlocks = (L, f) => (Array.isArray(f) ? f : [f]).filter((x) => L[x] && L[x].type !== 'blank').sort((x, y) => x - y)
    .filter((x, i, a) => !a.some((y) => y < x && x <= L[y].end)).map((x) => [x, L[x].end]);
  // The depths a drop can take there, shallowest first, each with the indentation it gets and the parent it lands under:
  // never deeper than one level under the line above, never so shallow that the line below would become its child.
  function dropDepths(text, kind, f, at, o = {}) {
    const L = parseLines(text, kind), bs = dragBlocks(L, f);
    if (!bs.length || at < 0 || at > L.length || bs.some(([a, e]) => at > a && at <= e)) return [];
    const out = (i) => !bs.some(([a, e]) => i >= a && i <= e);
    let A = o.above != null ? L[o.above] : null;
    if (o.above == null) for (let i = at - 1; i >= 0; i--) if (out(i) && L[i].type !== 'blank') { A = L[i]; break; }
    if (A && (A.type === 'blank' || !out(A.line))) A = null;
    let B = null; for (let i = at; i < L.length; i++) if (out(i) && L[i].type !== 'blank') { B = L[i]; break; }
    const lo = Math.max(o.min || 0, B ? B.depth : 0), hi = A ? A.depth + 1 : 0, res = [];
    for (let d = lo; d <= hi; d++) {
      let ind, parent = null;
      if (A && d === A.depth + 1) {
        parent = A;
        const kid = L.find((x) => x.parent === A.line && x.type !== 'blank');
        ind = kid ? kid.ind : A.ind + 2;
      } else if (A) {
        let x = A; while (x.depth > d) x = L[x.parent];
        ind = x.ind; parent = x.parent >= 0 ? L[x.parent] : null;
      } else ind = B ? B.ind : L[bs[0][0]].ind;
      res.push({ depth: d, ind, parent: parent ? parent.line : -1 });
    }
    return res;
  }
  // Drop it there: { text, order, at, shift, shiftOf, tops, parent } (order[newLine] = oldLine, as moveBlock; `at` and
  // `tops` the new lines of the moved tops; shiftOf(oldLine) its indent change), or null when the drop changes nothing.
  // The depth is clamped to what dropDepths allows. Under its new parent the block goes where the gap is, but never past
  // the end of that parent's branch: lines hidden in the gap (folded, done, not matching a search) that belong
  // elsewhere stay where they were.
  function dropBlock(text, kind, f, at, depth, o = {}) {
    const ds = dropDepths(text, kind, f, at, o); if (!ds.length) return null;
    const raws = text.split('\n'), L = parseLines(text, kind), bs = dragBlocks(L, f);
    const blockOf = (i) => bs.find(([a, e]) => i >= a && i <= e), out = (i) => !blockOf(i);
    const pick = ds.find((x) => x.depth === depth) || (depth < ds[0].depth ? ds[0] : ds[ds.length - 1]);
    let ip = at;
    if (pick.parent >= 0) {
      const pe = L[pick.parent].end + 1;
      for (let i = pe; i < at; i++) if (out(i) && L[i].type !== 'blank') { ip = pe; break; }
    }
    const kept = [], moved = [];
    raws.forEach((_, i) => (out(i) ? kept : moved).push(i));
    const order = [...kept.filter((i) => i < ip), ...moved, ...kept.filter((i) => i >= ip)];
    const shiftOf = (i) => { const b = blockOf(i); return b ? pick.ind - L[b[0]].ind : 0; };
    const outText = order.map((i) => { const sh = shiftOf(i); return sh && raws[i].trim() ? (sh > 0 ? ' '.repeat(sh) + raws[i] : dedent(raws[i], -sh)) : raws[i]; }).join('\n');
    if (outText === text) return null;
    const tops = bs.map(([a]) => order.indexOf(a));
    return { text: outText, order, at: tops[0], tops, shift: shiftOf(bs[0][0]), shiftOf, parent: pick.parent >= 0 ? L[pick.parent].key : null };
  }


  const projectTasks = (doc) => parse(doc.text, 'project');
  // A project step is open until it's checked, or its pomodoros (minutes, for a line written in minutes) have run.
  // What's left of a step, in its own unit: "2 pomodoros", "10m".
  const stepLeft = (doc, x) => (x.count != null ? plural(Math.max(0, x.count - (doc.progress[x.key] || 0)), 'pomodoro') : fmtDur(Math.max(0, x.mins - (doc.progress[x.key] || 0))));
  const isOpen = (doc, x) => !x.done && (doc.progress[x.key] || 0) < (x.count != null ? x.count : x.mins);
  // Had its time but not checked, so it asks "done?". A rest block (`coffee - 10`) that has run is simply over.
  const isDueStep = (doc, x) => !x.done && !x.isBreak && !isOpen(doc, x);

  // ─── Lines keep their meaning when they move (docs/MODES.md) ───
  // A bare number means the page's default unit, so a line moving to a page with a different default gets its unit
  // written in (`- 2` becomes `- 2p`). Only bare task numbers change; everything else is left exactly as it was.
  function writeUnits(text, from, to) {
    if (!from || from === to || !GHOST[from]) return text;
    return text.split('\n').map((raw) => {
      const t = raw.trim(); if (!t || isComment(t) || isQuestion(t)) return raw;
      const core = t.replace(DONE_RE, '').replace(BULLET_RE, '').trim(), m = taskMatch(core);
      const brk = BREAK_RE.test(core);
      if (!m || m[3] || defaultUnit(from, brk) === defaultUnit(to, brk)) return raw;
      return raw.replace(/(\d+(?:\.\d+)?)(\.?\s*)$/, `$1${defaultUnit(from, brk)}$2`);
    }).join('\n');
  }
  // The clipboard remembers which kind of page a copy came from (a private type, plus this window's memory of it).
  const CLIP_KIND = 'application/x-tempo-kind';
  let lastClip = null;
  function clipFrom(e, text, d) {
    e.clipboardData.setData('text/plain', text);
    if (!d) return;
    try { e.clipboardData.setData(CLIP_KIND, d.kind); } catch (x) {}
    lastClip = { text, kind: d.kind };
  }
  function clipInto(e, text, d) {
    let from = null; try { from = e.clipboardData.getData(CLIP_KIND) || null; } catch (x) {}
    if (!from && lastClip && lastClip.text === text) from = lastClip.kind;
    return d ? writeUnits(text, from, d.kind) : text;
  }

  // ───────────────────────── Syntax colour ─────────────────────────
  const linkify = (html) => html.replace(URL_RE, (u) => `<span class="hl-link">${u}</span>`);
  const unesc = (h) => h.replace(/&(amp|lt|gt|quot|#39);/g, (_, c) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[c]));
  // Links, web addresses and tags in escaped text. A link's markup (`[[ ]]`, and a web link's `[ ](address)`) is wrapped in
  // .hl-mk, hidden until the caret is in the link (the editor adds .open), so a link reads as its label.
  // A link to a page that doesn't exist yet is drawn dashed: opening it makes the page.
  const decorate = (html) => linkify(html
    .replace(WIKI_RE, (m, t) => `<span class="hl-wiki${resolveLink(unesc(t)) ? '' : ' missing'}"><span class="hl-mk">[[</span>${t}<span class="hl-mk">]]</span></span>`)
    .replace(MDLINK_RE, (m, a, u) => `<span class="hl-mdl"><span class="hl-mk">[</span><span class="hl-link">${a}</span><span class="hl-mk">](<span class="hl-url">${u}</span>)</span></span>`))
    .replace(TAG_RE, (m, pre, t) => `${pre}<span class="hl-tag" data-t="${t.toLowerCase()}">#${t}</span>`); // data-t: Settings → Tags tints
  // `estimate` marks a parent's own number as an estimate ('est', or 'over' when its steps add up to more), so it never
  // reads as the total, which is in the answer column.
  // Markdown inline: `code`, **bold**, *italic*, ~~struck~~. Each is a .md-tok whose markers (.md-mk) hide until the caret
  // is in it (the editor's reveal() adds .open), like a link's brackets. Every character of the text stays in the DOM, so
  // offsets, the caret and copying are untouched. Links, addresses and code are never searched for emphasis.
  const mdTok = (cls, mk, inner, mk2 = mk) => `<span class="md-tok ${cls}"><span class="md-mk">${esc(mk)}</span>${inner}<span class="md-mk">${esc(mk2)}</span></span>`;
  function mdEmph(s) {
    let best = null;
    for (const [re, mk, cls] of MD_EMPH) { re.lastIndex = 0; const m = re.exec(s); if (m && (!best || m.index < best.m.index)) best = { m, mk, cls }; }
    if (!best) return decorate(esc(s));
    const { m, mk, cls } = best;
    return decorate(esc(s.slice(0, m.index))) + mdTok(cls, mk, mdEmph(m[1])) + mdEmph(s.slice(m.index + m[0].length));
  }
  function mdInline(s) {
    const plain = (t) => { let o = '', j = 0; for (const [a, b] of linkSpans(t)) { o += mdEmph(t.slice(j, a)) + decorate(esc(t.slice(a, b))); j = b; } return o + mdEmph(t.slice(j)); };
    let out = '', i = 0;
    for (const m of s.matchAll(MD_CODE_RE)) { out += plain(s.slice(i, m.index)) + mdTok('md-code', m[1], esc(m[2])); i = m.index + m[0].length; }
    return out + plain(s.slice(i));
  }
  // `estimate` marks a parent's own number as an estimate ('est', or 'over' when its steps add up to more), so it never
  // reads as the total, which is in the answer column.
  function hlLine(raw, kind, estimate) {
    const t = raw.trim();
    if (!t) return esc(raw);
    const ws = raw.match(/^[ \t]*/)[0], body = raw.slice(ws.length);
    if (isQuestion(t)) return `<span class="hl-q">${esc(raw)}</span>`;
    if (isComment(t)) {
      // `# `…`###### ` is a heading (still never a step); `//` and `#` before a digit or symbol stay quiet comments.
      const h = body.match(/^(#{1,6})(\s+|$)/);
      if (h) return `${esc(ws)}<span class="md-tok md-h md-h${h[1].length}"><span class="md-mk">${esc(h[0])}</span>${mdInline(body.slice(h[0].length))}</span>`;
      return `<span class="hl-comment">${decorate(esc(raw))}</span>`;
    }
    if (/^(?:-{3,}|\*{3,}|_{3,})\s*$/.test(body)) return `${esc(ws)}<span class="md-tok md-hr">${esc(body)}</span>`;
    if (/^>(\s|$)/.test(body)) { const q = body.match(/^>\s?/)[0]; return `${esc(ws)}<span class="md-tok md-q"><span class="md-mk">${esc(q)}</span>${mdInline(body.slice(q.length))}</span>`; }
    // A checkbox is drawn as a box you can click; `- ` and `* ` as a bullet; `1. ` as its number. The marks stay in the text.
    const bx = body.match(MD_BOX_RE);
    if (bx) {
      const on = bx[1] !== ' ', rest = hlLine(body.slice(bx[0].length), kind, estimate);
      return `${esc(ws)}<span class="md-box${on ? ' on' : ''}" title="${on ? 'Uncheck' : 'Check off'}  ⌘⇧↵">${esc(bx[0])}</span>${on ? `<span class="hl-done">${rest}</span>` : rest}`;
    }
    const li = body.match(/^([-*+])(\s+)/) || body.match(/^(\d+[.)])(\s+)/);
    if (li) return `${esc(ws)}<span class="${/\d/.test(li[1]) ? 'md-num' : 'md-li'}">${esc(li[1])}</span>${esc(li[2])}${hlLine(body.slice(li[0].length), kind, estimate)}`;
    const dm = body.match(/^(✓|✔|\[x\])(\s*)/i);
    if (dm) return `${esc(ws)}<span class="hl-check">${esc(dm[1])}</span>${esc(dm[2])}<span class="hl-done">${hlLine(body.slice(dm[0].length), kind, estimate)}</span>`;
    const tm = taskMatch(raw.replace(BULLET_RE, '').trim());
    const m = tm && raw.match(TAIL_RE);
    if (!m || !m[1].trim()) return `<span class="hl-note">${mdInline(raw)}</span>`;
    const brk = BREAK_RE.test(raw), cls = brk ? 'hl-break' : 'hl-task';
    const pre = mdInline(m[1])
      .replace(/\(([^)]*)\)/g, '<span class="hl-paren">($1)</span>')
      .replace(/([-–—:|=@])(\s*)$/, '<span class="hl-sep">$1</span>$2');
    const est = estimate ? ` hl-est${estimate === 'over' ? ' over' : ''}` : '';
    return `<span class="${cls}">${pre}${numHTML(m[2], kind, est, brk)}</span>`;
  }
  // A line in a code block: plain text in the code font. Fences stay visible, quietly, so the block is easy to edit.
  const codeHTML = (raw, l) => (l.fence === 'body' ? `<span class="md-cl">${esc(raw)}</span>` : `<span class="md-fence">${esc(raw)}</span>`);
  // A bare number shows the page's unit as faint text after it, the letter you'd type (`3 p`, `20 m`; a break word is
  // always `m`). It's drawn by CSS from data-u, so it isn't in the text: offsets, the caret and copying never see it
  // (docs/MODES.md, "One language on every page"). The CSS keeps a space before it, so `20 m` never reads as typed `20m`.
  const GHOST = { plan: 'm', project: 'p' };
  function numHTML(tail, kind, est, brk) {
    const g = tail.match(/^(\d+(?:\.\d+)?)(\s*)$/);
    if (!g || !GHOST[kind]) return `<span class="hl-num${est}">${esc(tail)}</span>`;
    return `<span class="hl-num${est}">${g[1]}</span><span class="hl-u" data-u="${defaultUnit(kind, brk)}"></span>${g[2]}`;
  }
  // The link or tag under a text offset (for ⌘-click and the "open" chip): { kind: wiki|url|tag, value, start, end }.
  function tokenAt(text, pos) {
    const ls = text.lastIndexOf('\n', pos - 1) + 1, le = text.indexOf('\n', pos), line = text.slice(ls, le < 0 ? undefined : le), c = pos - ls;
    const scan = (re, fn) => { for (const m of line.matchAll(re)) { const t = fn(m); if (c >= t.start && c <= t.end) return { ...t, start: ls + t.start, end: ls + t.end }; } return null; };
    const web = (u) => (/^www\./i.test(u) ? 'https://' + u : u);
    return scan(WIKI_RE, (m) => ({ kind: 'wiki', value: m[1].trim(), start: m.index, end: m.index + m[0].length }))
      || scan(MDLINK_RE, (m) => ({ kind: 'url', value: web(m[2]), start: m.index, end: m.index + m[0].length }))
      || scan(URL_RE, (m) => ({ kind: 'url', value: web(m[0]), start: m.index, end: m.index + m[0].length }))
      || scan(TAG_RE, (m) => ({ kind: 'tag', value: m[2].toLowerCase(), start: m.index + m[1].length, end: m.index + m[0].length }));
  }
  // Put text on the clipboard from a click (Copy on a code block). The async API where it's allowed, else a hidden field.
  function copyText(t) {
    try { if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(t).catch(() => copyOld(t)); return; } } catch (e) {}
    copyOld(t);
  }
  function copyOld(t) {
    const a = document.activeElement, f = document.createElement('textarea');
    f.value = t; f.setAttribute('readonly', ''); f.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.append(f); f.select(); try { document.execCommand('copy'); } catch (e) {}
    f.remove(); if (a && a.focus) a.focus({ preventScroll: true });
  }
  function openURL(u) { if (isNative) native({ type: 'openURL', url: u }); else window.open(u, '_blank', 'noopener'); }

  // ───────────────────────── Docs ─────────────────────────
  const docById = (id) => S.docs.find((d) => d.id === id);
  const curDoc = () => docById(S.current) || S.docs[0];
  const docName = (d) => d.name || (d.kind === 'plan' ? 'Untitled plan' : 'Untitled project');
  const sidebarOrder = () => [...S.docs.filter((d) => d.kind === 'plan'), ...S.docs.filter((d) => d.kind === 'project')];

  function select(id) {
    if (!docById(id)) return;
    tagView = null; settingsOn = false; if (tagFilter && tagFilter.docId !== id) tagFilter = null;
    // Searching this page follows you to the next one; the every-page list steps aside for the page you picked.
    if (find && find.all) find = null; else if (find && id !== S.current) { find.cur = -1; find.from = null; }
    S.current = id; save(); renderAll();
  }
  function newDoc(kind) {
    const d = blankDoc(kind);
    S.docs.push(d); S.current = d.id; settingsOn = false; save();
    renderAll();
    setTimeout(() => { const n = $(IS_POP ? '#pName' : '#docName'); if (n) n.focus(); }, 60);
  }
  function deleteDoc(id) {
    const i = S.docs.findIndex((d) => d.id === id); if (i < 0) return;
    if (S.run && S.run.docId === id) S.run = null;
    forgetFile(S.docs[i], true);
    S.docs.splice(i, 1);
    if (!S.docs.length) S.docs.push(blankDoc('plan', 'Today', ''));
    S.current = (S.docs[Math.min(i, S.docs.length - 1)] || S.docs[0]).id;
    commit();
  }
  // Renaming or re-parenting a line keeps its logged pomodoros, fold and zoom (carryKeys).
  function onDocText(doc, text) {
    carryKeys(doc, doc.text, text);
    doc.text = text; doc.updated = Date.now();
    typedAt.set(doc.id, Date.now()); // an outside edit to a page you're typing in becomes its own page (applyDisk)
    save();
    if (S.run && S.run.docId === doc.id) { scheduleRunSync(); if (runLineChecked(doc)) flushRunSync(); }
    renderAll();
  }

  // ───────────────────────── Links and tags ─────────────────────────
  // [[Page]] opens a page, [[Page › Line]] opens that line (zoomed, like a Dynalist link), [[Line]] a line on the same
  // page. Names match ignoring case, tags and spacing. A link to nothing makes the page when you open it.
  const norm = (s) => plainText(String(s || '')).replace(TAG_RE, '$1').toLowerCase().replace(/\s+/g, ' ').trim();
  const linkable = (l) => l && l.type !== 'blank' && l.type !== 'q' && !!l.title;
  function findLine(d, segs) {
    const L = parseLines(d.text, d.kind);
    let p = -1, hit = null;
    for (const s of segs) { hit = L.find((l) => l.parent === p && linkable(l) && norm(l.title) === norm(s)); if (!hit) break; p = hit.line; }
    return hit || L.find((l) => linkable(l) && norm(l.title) === norm(segs[segs.length - 1])) || null;
  }
  const pageNamed = (name) => S.docs.find((d) => norm(docName(d)) === norm(name));
  function resolveLink(text, from) {
    const segs = String(text).split(LINK_SEP_RE).map((s) => s.trim()).filter(Boolean);
    if (!segs.length) return null;
    if (/^(?:https?:\/\/|www\.)\S+$/i.test(segs.join(''))) return { url: /^www\./i.test(text) ? 'https://' + text : text };
    const page = pageNamed(segs[0]);
    if (page) { const l = segs.length > 1 ? findLine(page, segs.slice(1)) : null; return { doc: page, line: l }; }
    for (const d of from ? [from, ...S.docs.filter((x) => x !== from)] : S.docs) { const l = findLine(d, segs); if (l) return { doc: d, line: l }; }
    return null;
  }
  // The shortest link text that still finds this line: "Line" on the same page, "Page › Line" elsewhere.
  function linkTextFor(d, l, from) {
    const L = parseLines(d.text, d.kind), label = plainText(l.title).replace(TAG_RE, '$1').trim();
    const unique = L.filter((x) => linkable(x) && norm(x.title) === norm(label)).length === 1;
    const path = unique ? [label] : [...l.path.map((p) => plainText(p).replace(TAG_RE, '$1').trim()), label];
    return d === from && !pageNamed(path[0]) ? path.join(' › ') : [docName(d), ...path].join(' › ');
  }
  function openPage(d) {
    const fromTags = !!tagView; tagView = null;
    if (S.current !== d.id) select(d.id); else if (fromTags) renderAll();
    if (d.zoom) setZoom(d, null);
  }
  function openLink(text, from) {
    const r = resolveLink(text, from);
    if (r && r.url) return openURL(r.url);
    if (r && r.line) { openPage(r.doc); setZoom(r.doc, r.line.key); return focusEditor(r.doc); }
    if (r) { openPage(r.doc); return focusEditor(r.doc); }
    // Nothing by that name yet: make the page, as a project unless the link came from a plan.
    const name = String(text).split(LINK_SEP_RE)[0].trim().slice(0, 60);
    const d = blankDoc(from ? from.kind : 'project', name);
    S.docs.push(d); save();
    openPage(d); focusEditor(d);
  }
  const editorFor = (d) => editors.find((e) => e.docId === d.id && e.ta.offsetParent !== null) || (IS_POP ? popEd : homeEd);
  function focusEditor(d, f) { const e = editorFor(d); if (!e) return; e.refresh(); if (f == null) e.focusEnd(); else { e.focusLine(f); e.flash(f); } }
  // Show a line in its context (tag lists, backlinks): zoom out until it's visible, open its folded parents.
  function jumpTo(d, f) {
    openPage(d);
    if (unhide(d, f)) focusEditor(d, f);
  }
  // Makes page line f visible: out of a zoom that hides it, its folded parents opened. False if there's no such line.
  // A searched page ignores folds, so stepping through matches (zoomOnly) leaves them as they are.
  function unhide(d, f, zoomOnly) {
    const L = parseLines(d.text, d.kind), l = L[f]; if (!l) return false;
    if (!zoomOnly) keepDone(d, f);
    const rg = scopeRange(L, d.zoom);
    if (d.zoom && !(rg && f > rg[2] && f <= rg[1])) setZoom(d, null);
    let open = false;
    if (!zoomOnly) for (let a = l.parent; a >= 0; a = L[a].parent) if (d.folded && d.folded[L[a].key]) { delete d.folded[L[a].key]; open = true; }
    if (open) viewChanged(d);
    return true;
  }
  // Every tag in use, with how many lines carry it or something nested under it.
  function tagIndex() {
    const n = new Map();
    S.docs.forEach((d) => parseLines(d.text, d.kind).forEach((l) => {
      const seen = new Set();
      (l.tags || []).forEach((t) => { const parts = t.split('/'); parts.forEach((_, i) => seen.add(parts.slice(0, i + 1).join('/'))); });
      seen.forEach((t) => n.set(t, (n.get(t) || 0) + 1));
    }));
    return [...n.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }
  // The starter tags from Settings → Tags, cleaned up (a hand-edited settings file can hold anything).
  const TAG_NAME_RE = /^\p{L}[\p{L}\p{N}_-]*(?:\/[\p{L}\p{N}_-]+)*$/u;
  const TAG_COLORS = ['violet', 'rose', 'lime', 'indigo', 'sand', 'stone', 'teal'];
  const cleanTagName = (s) => String(s || '').trim().replace(/^#+/, '').toLowerCase();
  function starterTags() {
    const raw = Array.isArray(S.settings.tags) ? S.settings.tags : DEFAULT_SETTINGS.tags, seen = new Set();
    return raw.map((x) => x && typeof x === 'object' ? { name: cleanTagName(x.name), hint: String(x.hint || '').trim(), color: TAG_COLORS.includes(x.color) ? x.color : 'violet' } : null)
      .filter((x) => x && TAG_NAME_RE.test(x.name) && !seen.has(x.name) && seen.add(x.name));
  }
  const starterOf = (t) => starterTags().find((x) => x.name === t) || null;
  // What typing #q offers: tags in use first (the ones that start with q, then the ones that contain it), then the
  // starter tags not used yet, each with its hint, so the set is visible before it's used. Never what's already typed.
  function tagSuggestions(q) {
    const lq = String(q || '').toLowerCase(), used = tagIndex(), inUse = new Set(used.map(([t]) => t));
    const rank = (t) => (t.startsWith(lq) ? 0 : 1);
    const mine = used.filter(([t]) => t !== lq && t.includes(lq)).sort((a, b) => rank(a[0]) - rank(b[0]))
      .map(([t, n]) => { const s = starterOf(t); return { insert: '#' + t, label: '#' + t, sub: plural(n, 'line') + (s && s.hint ? ` · ${s.hint}` : ''), t }; });
    const starters = starterTags().filter((s) => !inUse.has(s.name) && s.name !== lq && s.name.includes(lq))
      .sort((a, b) => rank(a.name) - rank(b.name))
      .map((s) => ({ insert: '#' + s.name, label: '#' + s.name, sub: s.hint || 'Suggested tag', t: s.name, starter: true }));
    return [...mine, ...starters].slice(0, 8);
  }
  // Tag colours: each starter tag's ink (styles.css --tc-*) for anything that carries data-t="<tag>", nested tags
  // included. Colour only, so the editor's mirror keeps the textarea's widths.
  function applyTagTints() {
    let el = document.getElementById('tagTints');
    if (!el) { el = document.createElement('style'); el.id = 'tagTints'; document.head.appendChild(el); }
    const css = starterTags().filter((s) => s.color !== 'violet')
      .map((s) => `[data-t="${s.name}"],[data-t^="${s.name}/"]{--tag:var(--tc-${s.color})}`).join('\n');
    if (el.textContent !== css) el.textContent = css;
  }
  // The lines carrying a tag, page by page.
  function tagged(tag) {
    return S.docs.map((d) => ({ doc: d, lines: parseLines(d.text, d.kind).filter((l) => tagHas(l.tags, tag)) })).filter((x) => x.lines.length);
  }
  // Filtering a page by a tag: the lines that carry it stay lit, with the lines they sit under and the lines under them.
  const litLines = (L, tag) => litFrom(L, L.filter((l) => tagHas(l.tags, tag)));
  function litFrom(L, lines) {
    const lit = new Set();
    lines.forEach((l) => {
      for (let i = l.line; i <= l.end; i++) lit.add(i);
      for (let a = l.parent; a >= 0; a = L[a].parent) lit.add(a);
    });
    return lit;
  }
  let tagFilter = null; // { docId, tag }: view state for this session, like a search
  let tagView = null; // the tag open in the main window's tag list
  function filterPage(d, tag) { tagFilter = tag ? { docId: d.id, tag } : null; editors.forEach((e) => { if (e.docId === d.id) e.layout(); }); renderAll(); }
  function openTag(tag) { if (IS_POP) { native({ type: 'openApp' }); return; } tagView = tag; find = null; settingsOn = false; renderAll(); $('#doc').scrollTop = 0; }
  // The lines elsewhere that link to this page (or into it).
  function backlinks(d) {
    const out = [];
    S.docs.forEach((o) => {
      if (o === d || !o.text.includes('[[')) return;
      parseLines(o.text, o.kind).forEach((l) => {
        const raw = o.text.split('\n')[l.line] || '';
        // matchAll works on a copy of the pattern: resolving a link uses WIKI_RE too, which would restart a shared exec loop.
        for (const m of raw.matchAll(WIKI_RE)) { const r = resolveLink(m[1], o); if (r && r.doc === d) { out.push({ doc: o, line: l, target: r.line }); break; } }
      });
    });
    return out;
  }

  // ───────────────────────── Search ─────────────────────────
  // ⌘F finds on this page: matching lines stay lit with what they sit under and what's under them, the rest dims
  // (as a tag filter does), the words glow, and ↵ / ⌘G walk the matches. ⌘F again (or ⌥⌘F) looks through every
  // page. Words match in any order, ignoring case and accents, and a word may come from a line above in the outline
  // ("launch copy" finds "Write the copy" under "Launch"); #tag matches that tag and its nested tags; "quotes" keep
  // words together. View state for this session, never saved (docs/PRODUCT.md "Search").
  // find: { q, all (every page), cur (page line of the current match, or -1), sel (chosen row in the every-page list),
  //         from: { docId, sel } (where the caret was, for Esc) }
  let find = null;
  // Folding keeps the length (one UTF-16 unit in, one out), so offsets in the folded text are offsets in the line.
  const foldCh = (c) => { const f = c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); return f.length === 1 ? f : c.toLowerCase().length === 1 ? c.toLowerCase() : c; };
  const foldMemo = new Map();
  function fold(s) {
    let v = foldMemo.get(s); if (v != null) return v;
    v = ''; for (let i = 0; i < s.length; i++) v += foldCh(s[i]);
    if (foldMemo.size > 4000) foldMemo.clear();
    foldMemo.set(s, v); return v;
  }
  // "call mom" #work later → [{ text: 'call mom' }, { tag: 'work' }, { text: 'later' }]. A tag matches by its start,
  // so results don't vanish while you type it.
  function findTerms(q) {
    const out = [];
    for (const m of String(q || '').matchAll(/"([^"]*)"?|(\S+)/g)) {
      const s = m[1] != null ? m[1].trim() : m[2]; if (!s || s === '#') continue;
      const tm = m[1] == null && s.match(/^#(\p{L}[\p{L}\p{N}_\/-]*)$/u);
      out.push(tm ? { tag: tm[1].toLowerCase() } : { text: fold(s) });
    }
    return out;
  }
  const termIn = (l, hay, t) => (t.tag ? (l.tags || []).some((x) => x.startsWith(t.tag)) : hay.includes(t.text));
  // The lines of a page that match: every word in the line or in a line it sits under, at least one in the line itself.
  const hitMemo = new Map();
  function findHits(d, q) {
    const m = hitMemo.get(d.id);
    if (m && m.text === d.text && m.q === q) return m.hits;
    const terms = findTerms(q), L = parseLines(d.text, d.kind), raw = d.text.split('\n'), hits = [];
    const hay = (i) => fold((raw[i] || '').trim());
    if (terms.length) L.forEach((l) => {
      if (l.type === 'blank') return;
      const own = terms.map((t) => termIn(l, hay(l.line), t));
      if (!own.some(Boolean)) return;
      const above = (t) => { for (let a = l.parent; a >= 0; a = L[a].parent) if (termIn(L[a], hay(a), t)) return true; return false; };
      if (terms.every((t, i) => own[i] || above(t))) hits.push(l);
    });
    hitMemo.set(d.id, { text: d.text, q, hits });
    return hits;
  }
  // Searching a page filters it, like Dynalist: only the lines that match and the lines they sit under are shown.
  // A page with no match stays whole (dimmed), so there's never an empty page to type into.
  const searchSig = () => (find && !find.all ? find.q.trim() : '');
  function searchOnly(d) {
    const q = searchSig(); if (!q) return null;
    const L = parseLines(d.text, d.kind), hits = findHits(d, q); if (!hits.length) return null;
    const only = new Set();
    hits.forEach((l) => { only.add(l.line); for (let a = l.parent; a >= 0 && !only.has(a); a = L[a].parent) only.add(a); });
    return only;
  }
  // Hide done (⇧⌘H, View → Hide Done; docs/PRODUCT.md "Hide done"), as Dynalist hides checked items: the page lines to
  // leave out, each with everything under it. Done means what the page shows as done: checked (or under a checked
  // line), or a branch with nothing left open. A line that has just become done stays for DONE_GRACE first, so its
  // check (and a win's flash) is seen; the editor settles it away after. A line you jumped to stays (doneShown).
  const DONE_GRACE = 1800, doneSeen = new Map(), doneShown = new Map();
  function hideDoneLines(d) {
    if (!S.settings.hideDone) return null;
    const L = parseLines(d.text, d.kind), branches = doneBranches(d), now = Date.now(), keep = doneShown.get(d.id);
    let seen = doneSeen.get(d.id); const first = !seen;
    if (first) doneSeen.set(d.id, (seen = new Map()));
    const done = new Set(L.filter((l) => l.type !== 'blank' && (l.done || branches.has(l.key))).map((l) => l.key));
    for (const k of seen.keys()) if (!done.has(k)) seen.delete(k);
    const hide = new Set(); let wait = 0;
    L.forEach((l) => {
      if (!done.has(l.key)) return;
      if (!seen.has(l.key)) seen.set(l.key, first ? 0 : now);
      const left = seen.get(l.key) + DONE_GRACE - now;
      if (keep && keep.has(l.key)) return;
      if (left > 0) { wait = wait ? Math.min(wait, left) : left; return; }
      hide.add(l.line);
    });
    hide.wait = wait;
    return hide;
  }
  function setHideDone(on) {
    on = on == null ? !S.settings.hideDone : !!on;
    if (on === !!S.settings.hideDone) return;
    S.settings.hideDone = on; doneSeen.clear(); doneShown.clear(); save();
    hint(on ? 'Done lines hidden' : 'Showing done lines');
    renderAll();
  }
  // Keep a done line (and what it sits under) on the page while hiding done, e.g. when a tag or link brings you to it.
  function keepDone(d, f) {
    if (!S.settings.hideDone) return;
    const L = parseLines(d.text, d.kind); if (!L[f]) return;
    const branches = doneBranches(d), done = [];
    for (let a = f; a >= 0; a = L[a].parent) if (L[a].done || branches.has(L[a].key)) done.push(L[a].key);
    if (!done.length) return;
    let k = doneShown.get(d.id); if (!k) doneShown.set(d.id, (k = new Set()));
    done.forEach((x) => k.add(x));
  }

  // Pages whose name has every word (tags don't name pages).
  function findPages(q) {
    const terms = findTerms(q);
    if (!terms.length || terms.some((t) => t.tag)) return [];
    return S.docs.filter((d) => { const n = fold(docName(d)); return terms.every((t) => n.includes(t.text)); });
  }
  // Where the words are in a line's text (after its indentation): [[start, end], …], merged.
  function hitRanges(text, terms) {
    const h = fold(text), rs = [];
    terms.forEach((t) => {
      if (t.tag) { for (const m of text.matchAll(TAG_RE)) if (m[2].toLowerCase().startsWith(t.tag)) rs.push([m.index + m[1].length, m.index + m[0].length]); return; }
      for (let i = h.indexOf(t.text); t.text && i >= 0; i = h.indexOf(t.text, i + t.text.length)) rs.push([i, i + t.text.length]);
    });
    rs.sort((a, b) => a[0] - b[0]);
    const out = [];
    rs.forEach((r) => { const p = out[out.length - 1]; if (p && r[0] <= p[1]) p[1] = Math.max(p[1], r[1]); else out.push(r.slice()); });
    return out;
  }
  // Wraps those ranges of hlLine's HTML in <mark>, split at every tag so the markup stays whole. The text (and so the
  // editor's offsets and widths) doesn't change: an entity counts as one character.
  function markHTML(html, rs) {
    if (!rs.length) return html;
    let out = '', pos = 0, r = 0, open = false;
    for (let i = 0; i < html.length;) {
      if (html[i] === '<') {
        const j = html.indexOf('>', i) + 1 || html.length;
        if (open) { out += '</mark>'; open = false; }
        out += html.slice(i, j); i = j; continue;
      }
      let len = 1;
      if (html[i] === '&') { const j = html.indexOf(';', i); if (j > i && j - i < 10) len = j - i + 1; }
      while (r < rs.length && pos >= rs[r][1]) r++;
      const want = r < rs.length && pos >= rs[r][0];
      if (want !== open) { out += want ? '<mark class="hit">' : '</mark>'; open = want; }
      out += html.slice(i, i + len); i += len; pos++;
    }
    return open ? out + '</mark>' : out;
  }

  // ───────────────────────── Markdown ─────────────────────────
  // A page as a Markdown file (docs/ARCHITECTURE.md "Pages on disk"): YAML front matter for what isn't text,
  // then the text written as a list. Reading strips exactly what writing added, so the round trip is exact.
  const MD_FORMAT = 1;
  const MD_KEEP = /^(?:\d+[.)]|•)\s/; // already a list item: written as is
  // One line of a Dynadoro file back to page text.
  function mdReadLine(line) {
    const ws = line.match(/^[ \t]*/)[0], c = line.slice(ws.length);
    if (/^[-*] \[[xX]\] /.test(c)) return ws + '✓ ' + c.slice(6);
    if (/^[-*] \[ \] /.test(c)) return ws + c.slice(6);
    if (/^[-*+] /.test(c)) return ws + c.slice(2);
    return line;
  }
  const isOpenTask = (c) => !isComment(c) && !isQuestion(c) && !DONE_RE.test(c) && !!taskMatch(c.replace(BULLET_RE, '').trim());
  // One line of page text as Markdown. Falls back to the `+ ` escape whenever the nicer form wouldn't read back exactly.
  function mdWriteLine(raw) {
    const ws = raw.match(/^[ \t]*/)[0], c = raw.slice(ws.length);
    if (!c.trim()) return raw;
    let out;
    if (!ws && isComment(c) && c[0] === '#') out = raw; // a comment at the left edge reads as a heading elsewhere
    else if (c.startsWith('✓ ')) out = `${ws}- [x] ${c.slice(2)}`;
    else if (MD_KEEP.test(c)) out = raw;
    else if (MD_BOX_RE.test(c)) out = `${ws}- ${c}`; // a checkbox typed in the text keeps its own box
    else if (isOpenTask(c)) out = `${ws}- [ ] ${c}`;
    else out = `${ws}- ${c}`;
    return mdReadLine(out) === raw ? out : `${ws}+ ${c}`;
  }
  // A code block is written as a real fence, so it reads as code in any Markdown app: at the left edge exactly as it is;
  // under a line, as a list item's fence (`- ```js`, its lines two spaces further in). The rest goes line by line. If the
  // file wouldn't read back exactly, the whole page is written line by line instead, as before code blocks.
  function textToBody(text) {
    const raws = text.split('\n'), F = codeFences(raws), out = [];
    for (let i = 0; i < raws.length; i++) {
      const f = F[i];
      if (!f || f.role !== 'open') { out.push(mdWriteLine(raws[i])); continue; }
      const ws = raws[i].match(/^[ \t]*/)[0];
      let j = i; while (F[j + 1] && F[j + 1].at === i) j++;
      const block = raws.slice(i, j + 1);
      if (!ws) out.push(...block);
      else if (block.slice(1).every((r) => !r.trim() || r.startsWith(ws))) out.push(`${ws}- ${raws[i].slice(ws.length)}`, ...block.slice(1).map((r) => (r.trim() ? `${ws}  ${r.slice(ws.length)}` : r)));
      else out.push(...block.map(mdWriteLine));
      i = j;
    }
    const body = out.join('\n') + '\n';
    return bodyToText(body) === text ? body : text.split('\n').map(mdWriteLine).join('\n') + '\n';
  }
  function bodyToText(body) {
    const ls = body.replace(/\n$/, '').split('\n'), out = [];
    for (let i = 0; i < ls.length; i++) {
      const m = ls[i].match(/^([ \t]*)(- )?((`{3,}|~{3,}).*)$/);
      // A fence at the left edge (no `- `), or a list item's fence: find its closing line, written the same way.
      const ws = m ? m[1] : '', item = m && !!m[2], pre = item ? ws + '  ' : '';
      if (m && (item ? true : !ws) && FENCE_RE.test(m[3].trim())) {
        const ch = m[4][0], n = m[4].length, close = new RegExp(`^\\${ch}{${n},}$`);
        let j = i + 1, ok = false;
        for (; j < ls.length; j++) {
          const r = ls[j];
          if (r.trim() && !r.startsWith(pre)) break;
          // (A body written line by line never has a line that is only a fence, so it can't be mistaken for one.)
          if (close.test(r.trim())) { ok = true; break; }
        }
        if (ok) {
          out.push(item ? ws + m[3] : ls[i]);
          for (let k = i + 1; k <= j; k++) out.push(item && ls[k].trim() ? ws + ls[k].slice(pre.length) : ls[k]);
          i = j; continue;
        }
      }
      out.push(mdReadLine(ls[i]));
    }
    return out.join('\n');
  }

  // Markdown that Dynadoro didn't write: headings become parents, list markers go, checkboxes become ✓.
  function foreignToText(body) {
    const out = [], heads = [];
    let fence = null;
    body.replace(/\n$/, '').split('\n').forEach((raw) => {
      const pad = ' '.repeat(heads.length * 2);
      if (fence) { out.push(raw ? pad + raw : raw); if (raw.trim().startsWith(fence)) fence = null; return; }
      const f = raw.match(/^\s*(```|~~~)/);
      if (f) { fence = f[1]; out.push(pad + raw); return; }
      const h = raw.match(/^(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/);
      if (h && h[2]) {
        while (heads.length && heads[heads.length - 1] >= h[1].length) heads.pop();
        out.push(' '.repeat(heads.length * 2) + h[2]); heads.push(h[1].length); return;
      }
      if (!raw.trim()) { out.push(''); return; }
      const ws = raw.match(/^[ \t]*/)[0]; let c = raw.slice(ws.length);
      if (/^[-*+] \[[xX]\](?:\s|$)/.test(c)) c = '✓ ' + c.slice(6);
      else if (/^[-*+] \[ \](?:\s|$)/.test(c)) c = c.slice(6);
      else if (/^[-*+]\s/.test(c)) c = c.slice(2);
      out.push(pad + ws + c);
    });
    return out.join('\n');
  }
  const PLANISH = /\b(today|tomorrow|tonight|day|daily|plan|schedule|agenda|morning|afternoon|evening|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
  // A file without front matter: a plan if it looks like one (a day-ish name, or mostly minute-sized numbers).
  function guessKind(name, text) {
    if (PLANISH.test(name || '')) return 'plan';
    const ms = text.split('\n').map((l) => taskMatch(l.trim().replace(DONE_RE, '').replace(BULLET_RE, '').trim())).filter(Boolean);
    const minutey = ms.filter((m) => /^(m|h)/i.test(m[3] || '') || (!m[3] && parseFloat(m[2]) >= 10)).length;
    return ms.length && minutey * 2 > ms.length ? 'plan' : 'project';
  }

  // Front matter: a small YAML subset, written plainly and read forgivingly.
  const YAML_WORD = /^(?:true|false|yes|no|on|off|null|y|n)$/i;
  const yamlStr = (s) => (s = String(s), /^[A-Za-z_\u00C0-\uFFFF][^:#"'\\{}[\],&*!|>%@`\t\u0000-\u001f]*$/.test(s) && s === s.trim() && !YAML_WORD.test(s) ? s : JSON.stringify(s));
  function yScalar(v) {
    v = (v || '').trim();
    let m;
    if ((m = v.match(/^"((?:[^"\\]|\\.)*)"/))) { try { return JSON.parse(`"${m[1]}"`); } catch (e) { return m[1]; } }
    if ((m = v.match(/^'((?:[^']|'')*)'/))) return m[1].replace(/''/g, "'");
    v = v.replace(/\s+#.*$/, '').trim();
    return v === '' || v === '~' || v === 'null' ? null : v;
  }
  const yKey = (k) => { k = k.trim(); return /^["']/.test(k) ? yScalar(k) : k; };
  const KEY_LINE = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s#'"][^:]*?)\s*:(?:\s+(.*))?\s*$/;
  // Returns { fields, extra }: the keys Dynadoro knows, and every other line kept verbatim.
  function readFront(lines) {
    const KNOWN = ['tempo', 'id', 'kind', 'name', 'created', 'zoom', 'progress', 'folded', 'took'];
    const fields = {}, extra = [], blocks = [];
    lines.forEach((ln) => {
      if (/^[^\s#-]/.test(ln) || /^-[^\s]/.test(ln)) blocks.push({ head: ln, kids: [] });
      else if (blocks.length) blocks[blocks.length - 1].kids.push(ln);
      else extra.push(ln);
    });
    blocks.forEach(({ head, kids }) => {
      const m = head.match(KEY_LINE), key = m && yKey(m[1]);
      if (!m || !KNOWN.includes(key)) { extra.push(head, ...kids); return; }
      const val = (m[2] || '').trim();
      if (key === 'progress') {
        const p = {};
        kids.forEach((k) => { const km = k.trim().match(KEY_LINE); if (km) { const n = parseFloat(yScalar(km[2])); if (isFinite(n)) p[yKey(km[1])] = n; } });
        fields.progress = p;
      } else if (key === 'took') {
        // A plan line's real time from its last run: `"key": [mins, planned]`.
        const t = {};
        kids.forEach((k) => { const km = k.trim().match(KEY_LINE), v = km && (km[2] || '').match(/^\[\s*([\d.]+)\s*,\s*([\d.]+)\s*\]/); if (v && isFinite(+v[1]) && isFinite(+v[2])) t[yKey(km[1])] = { mins: +v[1], planned: +v[2] }; });
        fields.took = t;
      } else if (key === 'folded') {
        fields.folded = kids.map((k) => k.match(/^\s*-\s+(.*)$/)).filter(Boolean).map((x) => yScalar(x[1])).filter((x) => typeof x === 'string' && x);
      } else fields[key] = yScalar(val);
    });
    return { fields, extra };
  }

  const PAGE_EXT = /\.(md|markdown|txt)$/i;
  // A page's file name (without .md): its name, safe for the file system.
  function stemFor(doc) {
    let s = (doc.name || '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/[/:]/g, '-').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').trim();
    // At most 80 characters and 200 bytes (file names top out at 255 bytes, and a " 12.md" may follow).
    let chars = [...s].slice(0, 80);
    while (chars.length && new TextEncoder().encode(chars.join('')).length > 200) chars.pop();
    s = chars.join('').trim();
    return s || (doc.kind === 'plan' ? 'Untitled plan' : 'Untitled project');
  }
  const stemOf = (file) => (file || '').replace(PAGE_EXT, '');
  // Does this file name belong to a page called `stem` ("Name.md", or "Name 2.md" when the name was taken)?
  const fitsStem = (file, stem) => { const s = stemOf(file); return s === stem || (s.startsWith(stem + ' ') && /^ \d+$/.test(s.slice(stem.length))); };

  // Took times worth writing (finite numbers), in a fixed order.
  const tookList = (d) => Object.entries(d.took || {}).filter(([, e]) => e && isFinite(e.mins) && isFinite(e.planned));
  function toMarkdown(doc, file) {
    file = file || stemFor(doc) + '.md';
    const fm = ['---', `tempo: ${MD_FORMAT}`, `id: ${yamlStr(doc.id)}`, `kind: ${doc.kind}`];
    if (stemOf(file) !== doc.name) fm.push(`name: ${yamlStr(doc.name || '')}`);
    if (isFinite(doc.created) && doc.created !== null) fm.push(`created: ${new Date(doc.created).toISOString()}`);
    const prog = Object.entries(doc.progress || {}).filter(([, n]) => typeof n === 'number' && isFinite(n));
    if (prog.length) fm.push('progress:', ...prog.map(([k, n]) => `  ${yamlStr(k)}: ${n}`));
    const took = tookList(doc);
    if (took.length) fm.push('took:', ...took.map(([k, e]) => `  ${yamlStr(k)}: [${e.mins}, ${e.planned}]`));
    const folds = Object.keys(doc.folded || {}).filter((k) => doc.folded[k]);
    if (folds.length) fm.push('folded:', ...folds.map((k) => `  - ${yamlStr(k)}`));
    if (doc.zoom) fm.push(`zoom: ${yamlStr(doc.zoom)}`);
    fm.push(...(doc.meta || []), '---');
    return fm.join('\n') + '\n' + textToBody(doc.text || '');
  }

  // A file's text as page fields. `tempo` says whether Dynadoro wrote it (then the body is read exactly).
  function fromMarkdown(md, file) {
    md = String(md || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const lines = md.split('\n');
    let fields = {}, extra = [], body = md, has = false;
    if (/^---[ \t]*$/.test(lines[0])) {
      const j = lines.findIndex((l, i) => i > 0 && /^(---|\.\.\.)[ \t]*$/.test(l));
      if (j > 0) { ({ fields, extra } = readFront(lines.slice(1, j))); body = lines.slice(j + 1).join('\n'); has = true; }
    }
    const tempo = has && fields.tempo != null;
    const stem = stemOf(file);
    const text = tempo ? bodyToText(body) : foreignToText(body);
    const kind = fields.kind === 'plan' || fields.kind === 'project' ? fields.kind : guessKind(typeof fields.name === 'string' ? fields.name : stem, text);
    let name = stem;
    if (typeof fields.name === 'string' && (!file || fitsStem(file, stemFor({ name: fields.name, kind })))) name = fields.name;
    const progress = fields.progress || {}, took = fields.took || {}, folded = {};
    (fields.folded || []).forEach((k) => { folded[k] = true; });
    const t = fields.created != null ? (isNaN(+fields.created) ? Date.parse(fields.created) : +fields.created) : NaN;
    return { tempo, id: typeof fields.id === 'string' && fields.id ? fields.id : null, kind, name, text, progress, took, folded,
      zoom: typeof fields.zoom === 'string' && fields.zoom ? fields.zoom : null, created: isFinite(t) ? t : null, meta: extra };
  }

  // Equal as far as a file can tell (used to verify the migration and the round-trip test).
  const pageKey = (d) => JSON.stringify([d.id, d.kind, d.name || '', d.text, d.created == null ? null : d.created,
    Object.entries(d.progress || {}).filter(([, n]) => typeof n === 'number' && isFinite(n)),
    Object.keys(d.folded || {}).filter((k) => d.folded[k]), d.zoom || null, tookList(d)]);
  const samePage = (a, b) => pageKey(a) === pageKey(b);

  // ───────────────────────── Pages on disk ─────────────────────────
  // Native owns the folder and the bytes; this side owns the format, names and merging (docs/ARCHITECTURE.md).
  const written = new Map();   // page id → its file name + Markdown as last written or read: what's on disk, as far as we know
  const typedAt = new Map();   // page id → last keystroke
  let removedFiles = [];       // files of deleted pages, to move to the Trash on the next save
  const onDiskNow = () => isNative && S.onDisk;
  const sameFile = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

  // File names for every page: a page keeps its file while the name still fits it, others get the next free name.
  function planFiles() {
    const plan = new Map(), taken = new Set();
    S.docs.forEach((d) => { if (d.file && fitsStem(d.file, stemFor(d)) && !taken.has(d.file.toLowerCase())) { plan.set(d.id, d.file); taken.add(d.file.toLowerCase()); } });
    S.docs.forEach((d) => {
      if (plan.has(d.id)) return;
      const base = stemFor(d); let n = 1, f;
      do { f = `${base}${n > 1 ? ' ' + n : ''}.md`; n++; } while (taken.has(f.toLowerCase()));
      plan.set(d.id, f); taken.add(f.toLowerCase());
    });
    return plan;
  }
  const fileText = (d, file) => file + '\n' + toMarkdown(d, file);
  // These pages match their files: nothing to write until they change. A page whose name no longer fits its file
  // isn't marked, so the next save renames it.
  function markWritten(docs) {
    const plan = planFiles();
    docs.forEach((d) => { if (d.file && plan.get(d.id) === d.file) written.set(d.id, fileText(d, d.file)); });
  }
  // The pages that changed since they were last written, and files to trash. Marks the written ones unsynced
  // until native confirms (Tempo.disk → wrote), so a failed write is never lost on the next launch.
  function diskPayload() {
    if (!onDiskNow()) return {};
    const plan = planFiles(), pages = [];
    S.docs.forEach((d) => {
      const file = plan.get(d.id), now = fileText(d, file);
      if (written.get(d.id) === now) return;
      written.set(d.id, now);
      pages.push({ id: d.id, file, prev: d.file, md: now.slice(file.length + 1) });
      if (!S.unsynced.includes(d.id)) S.unsynced.push(d.id);
    });
    const removed = removedFiles; removedFiles = [];
    return pages.length || removed.length ? { pages, removed } : {};
  }
  function forgetFile(d, trash) {
    if (!d) return;
    written.delete(d.id);
    S.unsynced = S.unsynced.filter((x) => x !== d.id);
    if (trash && onDiskNow() && d.file) removedFiles.push({ id: d.id, file: d.file });
  }
  const pageFields = (p) => ({ kind: p.kind, name: p.name, text: p.text, progress: p.progress, took: p.took || {}, folded: p.folded, zoom: p.zoom, meta: p.meta, ...(p.created != null ? { created: p.created } : {}) });
  function newDocFrom(p, file) {
    const taken = (id) => !id || S.docs.some((d) => d.id === id);
    // A file with no id yet is matched by its name until the main window writes one into it.
    const id = taken(p.id) ? uid() : p.id;
    return { ...blankDoc(p.kind), ...pageFields(p), id, file: file || null };
  }
  // Once, at boot: keys written before a dangling separator stopped counting as part of a name
  // ("development - › auth") move to the name the line has now ("development › auth"). Never drops a count.
  const tidyKey = (k) => (typeof k === 'string' ? k.split(KEY_SEP).map((x) => x.replace(/\s+[-–—:|=@]+$/, '') || x).join(KEY_SEP) : k);
  function tidyKeys(d) {
    for (const map of [d.progress || {}, d.folded || {}, d.took || {}]) for (const k of Object.keys(map)) {
      const n = tidyKey(k); if (n === k) continue;
      map[n] = typeof map[k] === 'number' ? Math.max(map[n] || 0, map[k]) : map[n] || map[k]; delete map[k];
    }
    d.zoom = tidyKey(d.zoom);
    const r = S.run; if (!r || r.docId !== d.id) return;
    ['taskKey', 'lastKey', 'curKey', 'scope'].forEach((f) => { if (r[f]) r[f] = tidyKey(r[f]); });
    (r.items || []).forEach((it) => { it.key = tidyKey(it.key); });
  }
  // After the pages changed underneath: keep `current` and the timer pointing at pages that exist.
  function settleDocs() {
    if (!S.docs.length) S.docs.push(blankDoc('plan', 'Today', ''));
    if (!S.docs.some((d) => d.id === S.current)) S.current = S.docs[0].id;
    if (S.run && !docById(S.run.docId)) S.run = null;
  }

  // The whole folder (launch, or a newly chosen folder): files win, pages without a file yet are kept.
  function mergeDisk(files) {
    const unsynced = new Set(S.unsynced), seen = new Set(), clean = new Set(), fresh = [];
    const parsed = files.map((f) => ({ f, p: f.pending ? null : fromMarkdown(f.md, f.file) }));
    // A page's own file claims its id first, so a Finder copy ("Name copy.md") becomes a page of its own.
    const owns = ({ f, p }) => p && p.id && sameFile((docById(p.id) || {}).file, f.file);
    [...parsed.filter(owns), ...parsed.filter((x) => !owns(x))].forEach(({ f, p }) => {
      if (!p) { const d = S.docs.find((x) => sameFile(x.file, f.file)); if (d) { seen.add(d.id); clean.add(d.id); } return; }
      const d = p.id ? (seen.has(p.id) ? null : docById(p.id)) : S.docs.find((x) => !seen.has(x.id) && sameFile(x.file, f.file)) || null;
      if (d) {
        seen.add(d.id);
        if (unsynced.has(d.id)) return; // written here last, never confirmed: this copy is newer
        Object.assign(d, pageFields(p), { file: f.file });
        if (p.tempo) clean.add(d.id);
      } else {
        const nd = newDocFrom(p, f.file); fresh.push(nd); seen.add(nd.id);
        if (p.tempo && nd.id === p.id) clean.add(nd.id);
      }
    });
    const hadFiles = S.docs.some((d) => d.file);
    const keep = (d) => seen.has(d.id) || unsynced.has(d.id) || !d.file;
    // Every page gone at once looks like a sync hiccup, not a decision: keep them and write them back.
    if (!fresh.length && !seen.size && hadFiles) S.docs.forEach((d) => { if (!S.unsynced.includes(d.id)) S.unsynced.push(d.id); });
    else S.docs = S.docs.filter(keep);
    S.docs.push(...fresh);
    settleDocs();
    written.clear();
    // The menu bar panel never writes what it found on disk; the main window does (one writer, no races).
    markWritten(PRIMARY ? S.docs.filter((d) => clean.has(d.id)) : S.docs);
  }

  // Files changed or removed outside Dynadoro, while it runs.
  // `diskNames` lists every file in the folder (sent with each change), to tell a rename in Finder (old file gone)
  // from a copy (both there).
  let diskNames = null;
  function applyDisk(changed, removed) {
    outsideEdits++;
    let touched = false;
    const present = diskNames ? new Set(diskNames.map((n) => n.toLowerCase())) : null;
    (changed || []).forEach((f) => {
      const p = fromMarkdown(f.md, f.file);
      let d = p.id ? docById(p.id) : S.docs.find((x) => sameFile(x.file, f.file)) || null;
      if (d && p.id && d.file && !sameFile(d.file, f.file) && (!present || present.has(d.file.toLowerCase()))) d = null; // a copy
      touched = true;
      // Changed elsewhere while you're typing in it: both versions are new. Yours stays (and is written back);
      // theirs becomes a page of its own, so nothing is lost and nothing moves under your caret.
      if (d && Date.now() - (typedAt.get(d.id) || 0) < 2000) {
        if (d.text === p.text) return;
        written.delete(d.id);
        S.docs.push({ ...newDocFrom(p, null), id: uid(), name: `${docName(d)} (edited elsewhere)` });
        return;
      }
      if (!d) { const nd = newDocFrom(p, f.file); S.docs.push(nd); if (p.tempo && nd.id === p.id) markWritten([nd]); return; }
      const before = d.text;
      // Only the text changed (the usual outside edit): pomodoros and folds follow renamed lines.
      const carry = JSON.stringify([d.progress, d.folded, d.zoom || null, tookList(d)]) === JSON.stringify([p.progress, p.folded, p.zoom, tookList(p)]);
      if (carry) carryKeys(d, before, p.text);
      Object.assign(d, pageFields(p), carry ? { progress: d.progress, took: d.took, folded: d.folded, zoom: d.zoom } : {}, { file: f.file });
      S.unsynced = S.unsynced.filter((x) => x !== d.id);
      // Matches its file: nothing to write. Otherwise (no id yet, or carried keys) it's written back.
      if (p.tempo && samePage(d, { ...p, id: d.id })) markWritten([d]); else written.delete(d.id);
      if (S.run && S.run.docId === d.id && before !== d.text) scheduleRunSync();
    });
    (removed || []).forEach((file) => {
      const i = S.docs.findIndex((d) => sameFile(d.file, file));
      if (i < 0 || S.unsynced.includes(S.docs[i].id)) return;
      touched = true; forgetFile(S.docs[i], false);
      S.docs.splice(i, 1);
    });
    if (!touched) return;
    settleDocs();
    save(); syncNative(); renderAll();
  }

  // Before the switch: write every page, check each reads back identically, and only then let the files lead.
  let diskNote = '';
  function migrateToDisk() {
    const plan = planFiles(), pages = [];
    for (const d of S.docs) {
      const file = plan.get(d.id), md = toMarkdown(d, file), back = fromMarkdown(md, file);
      if (!samePage(d, { ...back, id: back.id })) { diskNote = `“${docName(d)}” didn't read back exactly, so pages stay where they were for now.`; return; }
      pages.push({ id: d.id, file, prev: d.file, md });
    }
    native({ type: 'migrate', pages });
  }
  function bootDisk() {
    if (!isNative || !DISK || !DISK.ok) return;
    const files = DISK.files || [];
    if (Array.isArray(DISK.names)) diskNames = DISK.names;
    if (WAS_FRESH) { S.onDisk = true; if (files.length) S.docs = []; }
    if (S.onDisk) mergeDisk(files);
    else if (PRIMARY) migrateToDisk();
  }
  // Native's answers: writes confirmed or failed, the folder's state, outside edits, a migration or a new folder.
  function diskMsg(m) {
    if (!m || typeof m !== 'object') return;
    if (Array.isArray(m.names)) diskNames = m.names;
    DISK = { ...(DISK || {}), ...('ok' in m ? { ok: m.ok, error: m.error || '' } : {}), ...(m.folder ? { folder: m.folder, display: m.display } : {}) };
    let dirtyNow = false;
    if (m.migrated === true) { S.onDisk = true; diskNote = ''; dirtyNow = true; }
    else if (m.migrated === false) diskNote = m.error || 'Some pages couldn’t be written, so they stay where they were for now.';
    (m.wrote || []).forEach(({ id, file }) => {
      const d = docById(id); if (!d) return;
      if (d.file !== file) { d.file = file; dirtyNow = true; }
      if (S.unsynced.includes(id)) { S.unsynced = S.unsynced.filter((x) => x !== id); dirtyNow = true; }
    });
    (m.failed || []).forEach((id) => written.delete(id)); // tried again on the next save; still unsynced meanwhile
    if (m.switched) { S.folder = m.folder || null; S.docs.forEach((d) => { d.file = null; }); S.unsynced = []; dirtyNow = true; }
    if (m.files && (m.switched || m.migrated === true || m.full)) { mergeDisk(m.files); dirtyNow = true; }
    if (m.changed || m.removed) applyDisk(m.changed, m.removed);
    if (dirtyNow) { save(); renderAll(); }
    renderPages();
  }

  // ─── Import and export ───
  // Each file becomes a new page (a fresh id if that one's taken), front matter and all.
  function importFiles(list) {
    const added = [];
    (list || []).forEach(({ name, text }) => {
      if (typeof text !== 'string') return;
      const d = newDocFrom(fromMarkdown(text, name || 'Imported.md'), null);
      S.docs.push(d); added.push(d);
    });
    if (!added.length) return;
    S.current = added[added.length - 1].id;
    commit();
  }
  const exportName = (d) => (onDiskNow() && d.file) || planFiles().get(d.id) || stemFor(d) + '.md';
  function exportPage(d) {
    if (!d) return;
    const name = exportName(d), md = toMarkdown(d, name);
    if (isNative) native({ type: 'export', name, md }); else download(name, mdBlob(md));
  }
  function exportAll() {
    const plan = planFiles(), files = S.docs.map((d) => ({ name: plan.get(d.id), md: toMarkdown(d, plan.get(d.id)) }));
    if (isNative) native({ type: 'exportAll', files });
    else files.forEach((f, i) => setTimeout(() => download(f.name, mdBlob(f.md)), i * 250)); // a browser saves them one by one
  }
  const mdBlob = (md) => new Blob([md], { type: 'text/markdown;charset=utf-8' });
  function download(name, blob) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // Browser import: a file picker; the Mac app uses its own open panel (File → Import Markdown…).
  function pickImport() {
    if (isNative) { native({ type: 'import' }); return; }
    const inp = document.createElement('input');
    inp.type = 'file'; inp.multiple = true; inp.accept = '.md,.markdown,.txt,text/markdown,text/plain';
    inp.onchange = () => readDropped(inp.files);
    inp.click();
  }
  function readDropped(fileList) {
    const fs = [...(fileList || [])].filter((f) => PAGE_EXT.test(f.name));
    if (fs.length) Promise.all(fs.map((f) => f.text().then((text) => ({ name: f.name, text })))).then(importFiles);
  }
  // Dropping Markdown files on the window imports them.
  function bindDrop() {
    const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    let hint = null, depth = 0;
    const show = (on) => {
      if (!hint) { hint = document.createElement('div'); hint.className = 'drop-hint'; hint.textContent = 'Drop Markdown files to add them as pages'; document.body.appendChild(hint); }
      hint.classList.toggle('on', on);
    };
    document.addEventListener('dragenter', (e) => { if (hasFiles(e)) { depth++; show(true); } });
    document.addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; show(false); } });
    document.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
    document.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault(); e.stopPropagation(); depth = 0; show(false);
      readDropped(e.dataTransfer.files);
    }, true);
  }
  // File → Show Pages in Finder: the current page's file, or the folder.
  function revealPage() { const d = curDoc(); native({ type: 'reveal', file: onDiskNow() && d ? d.file : null }); }
  // Settings → Pages.
  function renderPages() {
    const el = $('#pgFolder');
    const err = diskNote || (DISK && !DISK.ok && DISK.error) || '';
    const where = DISK ? DISK.display || DISK.folder || '' : '';
    el.textContent = err || (S.onDisk ? where : `${where} (moving your pages here…)`);
    el.classList.toggle('err', !!err);
    $('#pgReveal').disabled = !S.onDisk;
  }

  // ───────────────────────── Projects ─────────────────────────
  // "+" next to a task's dots plans one more pomodoro: the number in the text goes up,
  // so the text stays the single source of truth.
  function bumpEstimate(docId, key) {
    const doc = docById(docId); if (!doc) return;
    const task = projectTasks(doc).find((x) => x.key === key); if (!task) return;
    const lines = doc.text.split('\n');
    // A line in minutes gets ten more minutes (as a plan's "+10 min"); a line in pomodoros keeps the unit it was written in.
    const mins = task.count == null, next = mins ? Math.max(task.mins, doc.progress[key] || 0) + 10 : Math.max(task.count, doc.progress[key] || 0) + 1;
    lines[task.line] = mins ? lines[task.line].replace(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:${UNIT})?\\.?(\\s*)$`, 'iu'), `${Math.round(next)}m$2`)
      : lines[task.line].replace(new RegExp(`(\\d+(?:\\.\\d+)?)(\\s*(?:${UNIT})?\\.?\\s*)$`, 'iu'), `${next}$2`);
    const text = lines.join('\n');
    // An editor showing this page re-reads it and keeps the caret where it was.
    onDocText(doc, text);
    const fresh = document.querySelector(`.dot[data-docid="${doc.id}"][data-key="${CSS.escape(key)}"][data-i="${next - 1}"]`);
    if (fresh) fresh.classList.add('pop');
  }
  // The next open step, staying on the same one until it's full. Within a branch when scope is set.
  function nextTask(doc, afterKey, scope) {
    if (!doc) return null;
    const L = parseLines(doc.text, 'project'), rg = scopeRange(L, scope) || scopeRange(L, null);
    const open = L.filter((x) => x.type === 'task' && inRange(rg, x.line) && isOpen(doc, x));
    if (afterKey) { const same = open.find((x) => x.key === afterKey); if (same) return same; }
    return open[0] || null;
  }
  // A project's numbers for the page (or a branch): the same roll-up the answer column shows, so the dock,
  // the sidebar, the zoom heading and `? left` / `? done` always agree with the top-level lines.
  function projectStats(doc, scope) {
    const L = parseLines(doc.text, 'project'), rg = scopeRange(L, scope) || scopeRange(L, null), n = nodeFor(doc, L, scope);
    // over: pomodoros logged past a step's estimate. left counts spare pomodoros too; gap is how many of them
    // aren't broken into steps yet.
    let over = 0;
    L.forEach((x) => { if (x.type === 'task' && x.count != null && inRange(rg, x.line)) over += Math.max(0, (doc.progress[x.key] || 0) - x.count); });
    // Lines written in minutes are their own ledger (m…): planned, counted, left (still to run) and spare, in minutes.
    // `any` and `open` cover both, for "is there anything here" and "is anything left".
    const mleft = n.mins + n.mgaps, left = Math.max(0, n.size - n.counted);
    return { planned: n.size, done: n.logged, counted: n.counted, over, left, gap: n.gaps,
      mplanned: n.msize, mcounted: n.mcounted, mleft, mgap: n.mgaps, any: n.size + n.msize > 0, open: left + mleft > 0,
      // The same totals in minutes of focus, for reading the page in one unit (pageFrac, fmtUWords).
      f: n.f, fc: n.fc, fleft: left * S.settings.pomo + mleft, fspare: n.fgaps };
  }
  // Branches that are finished: every step done and (in a project) nothing spare left, or checked off.
  function doneBranches(doc) {
    const L = parseLines(doc.text, doc.kind), R = rollup(doc, L), out = new Set();
    L.forEach((l) => { if (l.type === 'group' && !R.get(l.line).open) out.add(l.key); });
    return out;
  }
  // How long what's left of a project takes on the clock, run in order nonstop: its pomodoros, a break only between two
  // pomodoros (long every `longEvery`), blocks in minutes and rest blocks as written (Decided 8). The spare part, not
  // split into steps yet, is counted last, as whole pomodoros and then its minutes.
  function projectRunMins(doc, scope) {
    const L = parseLines(doc.text, 'project'), rg = scopeRange(L, scope) || scopeRange(L, null), st = projectStats(doc, scope);
    const { pomo, short, long, longEvery } = S.settings, seq = [];
    L.forEach((x) => {
      if (x.type !== 'task' || !inRange(rg, x.line) || !isOpen(doc, x)) return;
      const d = doc.progress[x.key] || 0;
      if (x.count != null) for (let k = d; k < x.count; k++) seq.push('p'); else seq.push(x.mins - d);
    });
    for (let k = 0; k < st.gap; k++) seq.push('p');
    if (st.mgap) seq.push(st.mgap);
    let t = 0, n = 0;
    seq.forEach((x, i) => {
      if (x !== 'p') { t += x; return; }
      if (i && seq[i - 1] === 'p') t += n % longEvery === 0 ? long : short;
      t += pomo; n++;
    });
    return t;
  }
  function previewBreak() {
    const isLong = ((S.pomoStreak || 0) + 1) % S.settings.longEvery === 0;
    return { long: isLong, mins: isLong ? S.settings.long : S.settings.short, title: isLong ? 'Long break' : 'Short break' };
  }

  // ───────────────────────── Timer engine ─────────────────────────
  // Timestamps, never decrements: accurate through sleep, throttling and relaunches.
  // A block's length is read live from the plan, so edits apply to the running block too.
  const isActive = (r) => !!r && (r.phase === 'running' || r.phase === 'paused');
  // Inside a plan block in pomodoros the run is on part `sub` of its `segs` (focus, break, focus …). `subKey` ties
  // that to the block, so moving to another block (or the text shifting it) starts it from its first part.
  // `subSpent` / `subBreaks`: minutes the earlier parts took (all, and the breaks among them).
  const subOf = (r) => (r.subKey != null && r.subKey === r.curKey ? r.sub || 0 : 0);
  const subSpent = (r) => (r.subKey != null && r.subKey === r.curKey ? r.subSpent || 0 : 0);
  function planSeg(r) {
    const it = r && r.kind === 'plan' && !r.won && r.items && r.items[r.index];
    if (!it || !it.segs || r.more === it.key) return null;
    return it.segs[Math.min(subOf(r), it.segs.length - 1)];
  }
  // Minutes of the running block still to come after the part that's running now (0 for a plain block).
  function segTail(r) {
    if (!planSeg(r)) return 0;
    return r.items[r.index].segs.slice(subOf(r) + 1).reduce((a, sg) => a + sg.mins, 0);
  }
  // The next part of a pomodoro block: returns its cue. The block itself carries on (no log, no "done?").
  function nextSub(r, end) {
    const k = subOf(r), it = r.items[r.index], took = segTotal() / 60000, brk = it.segs[k].isBreak && !it.segs[k].lead ? took : 0;
    // The break before the block isn't the line's own time: the log leaves it out (`subLead`).
    Object.assign(r, { subLead: it.segs[k].lead ? took : r.subKey === r.curKey ? r.subLead || 0 : 0, subBreaks: (r.subKey === r.curKey ? r.subBreaks || 0 : 0) + brk, subSpent: subSpent(r) + took, sub: k + 1, subKey: r.curKey, extra: 0, segStart: end });
    return it.segs[k + 1].isBreak ? 'break' : 'focus';
  }
  const leadSpent = (r) => (r.subKey != null && r.subKey === r.curKey ? r.subLead || 0 : 0);
  function segMins() {
    const r = S.run; if (!r) return 0;
    if (r.kind === 'plan') { if (r.won) return r.won.ms / 60000; const it = r.items[r.index], sg = planSeg(r); return sg ? sg.mins : it ? it.mins : 0; }
    return r.isBreak ? (r.long ? S.settings.long : S.settings.short) : r.mins || S.settings.pomo;
  }
  const segTotal = () => Math.max(0, segMins() * 60000 + (S.run.extra || 0));
  const elapsedMs = () => (S.run.pausedAt || Date.now()) - S.run.segStart;
  const remainingMs = () => isActive(S.run) ? Math.max(0, segTotal() - elapsedMs()) : 0;
  const fracDone = () => { const t = segTotal(); return t ? Math.min(1, Math.max(0, 1 - remainingMs() / t)) : 0; };
  function segInfo() {
    const r = S.run; if (!r) return null;
    // Won time (or a breather) is yours: it reads like a break (mint, no ambience), named after what you finished.
    if (r.won) return { title: r.won.kind === 'breather' ? 'A breather' : `${r.won.title}, done.`, note: '', isBreak: true, won: true, path: [] };
    if (r.kind === 'plan') {
      const it = r.items[r.index] || {}, sg = planSeg(r);
      if (sg && sg.isBreak) return { title: sg.long ? 'Long break' : 'Short break', note: sg.lead ? `Between pomodoros. Then ${it.title}.` : `Between pomodoros of ${it.title}.`, isBreak: true, path: sg.lead ? it.path || [] : [...(it.path || []), it.title] };
      return { title: it.title || '', note: it.note || '', isBreak: !!it.isBreak, path: it.path || [] };
    }
    if (r.isBreak) return { title: r.long ? 'Long break' : 'Short break', note: r.branchDone ? `${r.branchDone} is finished, every piece of it.` : r.long ? 'You earned it. Go further than the kitchen.' : 'Stand up, breathe, look at something far away.', isBreak: true, path: [] };
    return { title: r.title || '', note: r.note || '', isBreak: !!r.rest, path: taskPath(docById(r.docId), r.taskKey, r.scope) };
  }
  // Where a step sits ("Launch › Write the copy"), relative to the branch the run is scoped to.
  function taskPath(doc, key, scope) {
    if (!doc || !key) return [];
    const L = parseLines(doc.text, doc.kind), t = L.find((x) => x.type === 'task' && x.key === key); if (!t) return [];
    const rg = scope ? scopeRange(L, scope) : null;
    return rg && rg[0] !== rg[2] ? t.path.slice(L[rg[2]].depth) : t.path;
  }
  function locate(items, key, hint) {
    let best = -1, dist = Infinity;
    items.forEach((x, i) => { if (x.key === key && Math.abs(i - hint) < dist) { best = i; dist = Math.abs(i - hint); } });
    return best >= 0 ? best : Math.max(0, Math.min(hint, items.length - 1));
  }
  // A run that's waiting at the start of its next block (held) isn't busy: starting something else loses nothing.
  function busyRun() { const r = S.run; return isActive(r) && !r.held && !(r.kind === 'project' && r.isBreak); }

  // ─── Intentional starts (docs/PRODUCT.md, "Intentional starts") ───
  // A plan runs itself, block after block. But a focus block that starts while you're away from the Mac counts down
  // without you, and you come back already behind. So when the next focus block is due and you've stepped away, it
  // waits at its start (a pause at full time, `r.held`) until you start it. Breaks still start on their own: resting
  // while away is the point of them. Presence is the Mac's own idle time (native sends it, Tempo.presence), or input
  // on the page. A block end the clock only notices late (the Mac was asleep) counts as away.
  const AWAY_MS = 2 * 60000;
  let pageInputAt = Date.now(), macActiveAt = 0;
  ['keydown', 'pointerdown', 'wheel'].forEach((t) => addEventListener(t, () => { pageInputAt = Date.now(); }, { capture: true, passive: true }));
  addEventListener('pointermove', () => { pageInputAt = Date.now(); }, { passive: true });
  const lastActive = () => Math.max(pageInputAt, macActiveAt);
  function awayAt(end) {
    if (Date.now() - end > 90000) return true; // noticed late: asleep, or nobody was there to hear it
    if (!isNative) return false;               // a browser can't see the rest of the computer, so it doesn't guess
    return end - lastActive() >= AWAY_MS;
  }
  function holdsAt(end) {
    const m = S.settings.startNext || 'ask';
    return m === 'ask' || (m === 'away' && awayAt(end));
  }
  // Wait at the start of the block the run now points at: paused at full time, so the schedule, the line and the
  // keys all treat it as the block that's next. Starting it is a resume (cmd toggle).
  function hold(r, end) {
    Object.assign(r, { phase: 'paused', pausedAt: end, segStart: end, extra: 0, held: { at: end, away: (S.settings.startNext || 'ask') === 'away' } });
  }
  // Native reports the Mac's idle seconds now and then while a run is on, and just before a block ends. If a block
  // was held in the last few seconds because the report was stale, and the Mac was in use when it ended, let it run.
  function presence(idle) {
    macActiveAt = Date.now() - Math.max(0, +idle || 0) * 1000;
    const r = S.run;
    if (r && r.held && r.held.away && Date.now() - r.held.at < 15000 && macActiveAt >= r.held.at - AWAY_MS) {
      r.held = null; r.phase = 'running'; r.pausedAt = null; commit();
    }
  }

  function startPlan(docId, btn) {
    const doc = docById(docId); if (!doc) return;
    const r = S.run;
    if (r && r.docId === docId && r.kind === 'plan' && isActive(r)) return revealRun();
    const go = () => restartPlan(docId, doc.zoom);
    if (busyRun() && btn) return arm(btn, 'Replace the running timer?', go);
    go();
  }
  // `within` keeps a run inside the branch it started in (the next pomodoro after a break); otherwise the zoom decides.
  function startPomodoro(docId, key, btn, within) {
    const doc = docById(docId); if (!doc) return;
    const task = projectTasks(doc).find((x) => x.key === key); if (!task) return;
    const r = S.run;
    if (r && r.docId === docId && r.kind === 'project' && !r.isBreak && isActive(r) && r.taskKey === key) return revealRun();
    const go = () => {
      const now = Date.now();
      // Zoomed in, the run stays inside that branch.
      const L = parseLines(doc.text, 'project'), want = within !== undefined ? within : doc.zoom, zr = want && scopeRange(L, want);
      const scope = zr && inRange(zr, task.line) ? want : null;
      S.run = { docId, kind: 'project', phase: 'running', isBreak: false, long: false, taskKey: key, lastKey: key, title: task.title, note: task.note, scope, segStart: now, pausedAt: null, extra: 0, startedAt: now, mins: choreMins(doc, task), rest: !!task.isBreak };
      afterStart(task.isBreak ? 'break' : 'focus');
    };
    if (busyRun() && btn) return arm(btn, 'Switch?', go);
    go();
  }
  function startCurrent(btn) {
    const d = curDoc(); if (!d) return;
    if (d.kind === 'plan') return startPlan(d.id, btn);
    const n = nextTask(d, S.run && S.run.docId === d.id ? S.run.lastKey : null, d.zoom);
    if (n) startPomodoro(d.id, n.key, btn); else shake();
  }
  // The page shows the start itself (watchRun): the running line breathes out once and comes into view.
  function afterStart(cue) {
    const f = S.settings.focusStart; if (f === 'on' || f === 'off') S.settings.focusMode = f === 'on';
    unlockAudio(); cueFired(cue, true); commit();
  }

  function cmd(c) {
    const r = S.run; if (!r) return;
    const now = Date.now();
    switch (c) {
      case 'toggle':
        if (r.phase === 'running') { r.pausedAt = now; r.phase = 'paused'; }
        else if (r.phase === 'paused') {
          r.segStart += now - r.pausedAt; r.pausedAt = null; r.phase = 'running';
          // Starting a block that waited for you: it starts now, with its own cue, like any start.
          if (r.held) { r.held = null; cueFired(heldCue(r), true); }
        }
        else if (r.phase === 'ready') return readyPrimary();
        else return;
        break;
      case 'skip':
        if (!isActive(r)) return;
        if (r.phase === 'paused') { r.segStart += now - r.pausedAt; r.pausedAt = null; r.phase = 'running'; r.held = null; }
        r.extra = (r.extra || 0) - remainingMs();
        advance(true); return;
      case 'restart':
        if (!isActive(r) || r.held) return;
        r.segStart = now; r.extra = 0; if (r.phase === 'paused') r.pausedAt = now;
        settle();
        break;
      case 'add5':
        if (!isActive(r)) return;
        r.extra = (r.extra || 0) + 300000;
        break;
      case 'stop': S.run = null; break;
      default: return;
    }
    commit();
  }

  // Move past every block whose time has elapsed (catch-up safe).
  function advance(manual) {
    const r = S.run;
    if (!r || r.phase !== 'running' || (!manual && !PRIMARY)) return;
    let cue = null, n = 0;
    while (S.run === r && r.phase === 'running' && Date.now() >= r.segStart + segTotal() && n++ < 500) {
      const end = r.segStart + segTotal();
      if (r.kind === 'plan' && r.won) {
        // Won time ran out: the next block starts when it would have (its own cue). r.index already points at it.
        r.won = null; r.extra = 0;
        if (r.index >= r.items.length) { r.phase = 'done'; r.finishedAt = end; cue = 'done'; break; }
        r.curKey = r.items[r.index].key; r.segStart = end;
        cue = cueOf(r.items[r.index]);
        if (!manual && startsFocus(r) && holdsAt(end)) { hold(r, end); cue = 'held'; break; }
        continue;
      }
      if (r.kind === 'plan') {
        // How long the block really took (+5 min, early finishes), for an honest estimate vs actual.
        // Ten more minutes on a step is time spent, not more planned.
        const it = r.items[r.index];
        if (planSeg(r) && subOf(r) < it.segs.length - 1) {
          cue = nextSub(r, end);
          if (!manual && cue === 'focus' && holdsAt(end)) { hold(r, end); cue = 'held'; break; }
          continue;
        }
        if (it) logTook(r, { key: it.key, mins: segTotal() / 60000 + subSpent(r) - leadSpent(r), planned: r.more === it.key ? 0 : it.mins - (it.lead || 0), breaks: r.subKey === r.curKey ? r.subBreaks || 0 : 0 });
        r.subKey = null;
        // Time's up is not done: a focus block that ends unchecked asks (the next block still starts).
        if (it && !it.isBreak) r.ask = { key: it.key, title: it.title, stage: 'q' };
        r.more = null;
      }
      r.extra = 0;
      if (r.kind === 'plan') {
        r.index++;
        if (r.index >= r.items.length) { r.phase = 'done'; r.finishedAt = end; cue = 'done'; break; }
        r.curKey = r.items[r.index].key; r.segStart = end;
        cue = cueOf(r.items[r.index]);
        if (!manual && startsFocus(r) && holdsAt(end)) { hold(r, end); cue = 'held'; break; }
      } else if (!r.isBreak && r.mins) {
        cue = endChore(r, end);
      } else if (!r.isBreak) {
        const doc = docById(r.docId), before = doc ? doneBranches(doc) : new Set();
        // Won time already counted its pomodoro. Bonus minutes on the next step count once they reach half a pomodoro.
        const counts = doc && r.taskKey && (!r.bonus || bonusCounts(r, end - r.segStart));
        if (counts) doc.progress[r.taskKey] = (doc.progress[r.taskKey] || 0) + 1;
        S.pomoStreak = (S.pomoStreak || 0) + 1;
        r.branchDone = (doc ? finishedBranch(doc, before, r.scope) : null) || r.wonBranch || null;
        // The last planned pomodoro on a step isn't proof it's done: the break asks.
        if (counts) {
          const t = projectTasks(doc).find((x) => x.key === r.taskKey);
          if (t && !t.done && doc.progress[t.key] >= t.count) r.ask = { key: t.key, title: t.title, count: t.count, stage: 'q' };
        }
        r.lastKey = r.taskKey || r.lastKey; r.taskKey = null;
        r.won = null; r.bonus = false; r.wonBranch = null; r.toast = null;
        // The done cue means something real finished: a branch, or everything (nothing runnable and nothing spare).
        cue = doc && ((!nextTask(doc, null, r.scope) && !projectStats(doc, r.scope).open) || r.branchDone) ? 'done' : 'break';
        // A break only comes between pomodoros (Decided 8): next up is a block in minutes, so no break.
        if (!breakFollows(doc, r)) { choreReady(r, r.lastKey, r.branchDone); r.chore = 'pomo'; continue; }
        r.isBreak = true; r.long = S.pomoStreak % S.settings.longEvery === 0;
        if (S.settings.autoBreak) r.segStart = end; else { r.phase = 'ready'; r.pending = true; }
      } else {
        r.phase = 'ready'; r.pending = false; cue = 'focus';
      }
    }
    if (cue) cueFired(cue, manual);
    commit();
  }

  // Does the block the plan run now points at open with focus (not a break line, not the break before its pomodoros)?
  function startsFocus(r) {
    const it = r.kind === 'plan' && !r.won && r.items[r.index]; if (!it || it.isBreak) return false;
    const sg = planSeg(r); return !(sg && sg.isBreak);
  }
  const heldCue = (r) => (r.kind === 'plan' && r.items[r.index] && subOf(r) === 0 ? cueOf(r.items[r.index]) : 'focus');

  // ─── A project step written in minutes (docs/MODES.md): it runs as one block of its minutes (what's left of them),
  // not a rounded-up pomodoro, then asks "done?". No break after it and no pomodoro counted: `r.mins` marks the run.
  function choreMins(doc, task) {
    if (task.count != null) return null;
    const left = task.mins - (doc.progress[task.key] || 0);
    return Math.max(1, left > 0 ? left : task.mins);
  }
  function endChore(r, end) {
    const doc = docById(r.docId), before = doc ? doneBranches(doc) : new Set(), key = r.taskKey;
    if (doc && key) doc.progress[key] = Math.round(((doc.progress[key] || 0) + r.mins) * 100) / 100;
    const t = doc && key && projectTasks(doc).find((x) => x.key === key);
    if (t && !t.done && !t.isBreak && !isOpen(doc, t)) r.ask = { key: t.key, title: t.title, stage: 'q' };
    choreReady(r, key, doc ? finishedBranch(doc, before, r.scope) : null);
    return doc && (!nextTask(doc, null, r.scope) && !projectStats(doc, r.scope).open) ? 'done' : 'break';
  }
  // After a pomodoro in a project: does a break follow? Only when the step the run picks next is a pomodoro too.
  // With nothing next (the project or branch is finished, or only spare is left), the break comes as before.
  // The step the run picks after the running pomodoro, as if it had counted.
  function upNextAfter(doc, r) {
    if (!doc || !r.taskKey) return null;
    return nextTask({ ...doc, progress: { ...doc.progress, [r.taskKey]: (doc.progress[r.taskKey] || 0) + 1 } }, r.taskKey, r.scope);
  }
  function breakFollows(doc, r) {
    const n = doc && nextTask(doc, r.lastKey, r.scope);
    return !n || n.count != null;
  }
  function choreReady(r, key, branch) {
    Object.assign(r, { lastKey: key || r.lastKey, taskKey: null, mins: null, chore: r.rest ? 'rest' : true, rest: false, branchDone: branch || null, won: null, bonus: false, toast: null, wonBranch: null,
      isBreak: false, phase: 'ready', pending: false, pausedAt: null, extra: 0 });
  }

  // The outermost branch that this pomodoro just finished (inside the run's scope), if any.
  function finishedBranch(doc, before, scope) {
    const L = parseLines(doc.text, doc.kind), after = doneBranches(doc), rg = scopeRange(L, scope);
    const fresh = L.filter((l) => l.type === 'group' && after.has(l.key) && !before.has(l.key) && (!scope || inRange(rg, l.line)));
    return fresh.length ? fresh.sort((a, b) => a.depth - b.depth)[0].title : null;
  }

  // Edits to a running plan settle for a moment before the timer adopts them,
  // so typing "45" over "30" never passes through "4" and ends the block.
  let runSyncT = null;
  function scheduleRunSync() { clearTimeout(runSyncT); runSyncT = setTimeout(flushRunSync, 1200); }
  function flushRunSync() {
    if (runSyncT == null) return;
    clearTimeout(runSyncT); runSyncT = null;
    const synced = syncRunFromDoc();
    if (!synced) return;
    if (synced !== true) cueFired(synced, true);
    commit();
    if (PRIMARY) advance();
  }
  // Re-reads a running plan from its text. If the running step was checked off or deleted, it counts as
  // finished: its time is logged and the next step starts fresh (it doesn't inherit the elapsed minutes).
  // Returns false (nothing to do), true, or the cue to play when the run moved on.
  function syncRunFromDoc() {
    const r = S.run; if (!r) return false;
    const doc = docById(r.docId); if (!doc) return false;
    if (r.kind === 'plan') {
      if (r.phase === 'done') return false;
      let items = runSnap(doc, r, pinOf(r));
      const old = r.items || [];
      if (r.won) return syncWon(r, items, old, doc);
      const gone = isActive(r) && r.curKey != null && old.length && !items.some((x) => x.key === r.curKey);
      if (gone) {
        const now = Date.now(), it = old[r.index], spent = Math.max(0, (r.pausedAt || now) - r.segStart) / 60000 + subSpent(r) - leadSpent(r), resting = onLead(r);
        const left = Math.max(0, segTotal() - elapsedMs()) + segTail(r) * 60000;
        const inBreaks = r.subKey === r.curKey ? r.subBreaks || 0 : 0;
        r.subKey = null;
        // Still on the break before it: it never ran, so there's nothing to log or win, and the break carries on.
        if (it && !resting) logTook(r, { key: it.key, mins: spent, planned: r.more === it.key ? 0 : it.mins - (it.lead || 0), breaks: inBreaks });
        r.more = null;
        // Checked off (not deleted) while it ran: finishing early is a win.
        const line = it && parseLines(doc.text, 'plan').find((l) => l.type === 'task' && l.key === it.key);
        const won = !!(line && line.done && !it.isBreak && !resting);
        // Carry on with the first step after it that still exists (or after the last step already passed).
        const has = (x) => items.some((y) => y.key === x.key);
        const after = old.slice(r.index + 1).find(has), before = old.slice(0, r.index).reverse().find(has);
        const idx = after ? locate(items, after.key, r.index) : before ? locate(items, before.key, r.index - 1) + 1 : 0;
        const atEnd = idx >= items.length;
        if (it && after) items = runSnap(doc, r, pinAfter(it, items[idx].key, idx, !resting));
        if (resting && !atEnd && items[idx].lead) { r.items = items; r.index = idx; r.curKey = items[idx].key; return true; }
        r.extra = 0; r.segStart = now; if (r.phase === 'paused') r.pausedAt = now;
        if (won) {
          const nth = winTally(); celebrateKey(doc, it.key);
          // Won time: the rest of the step's box is yours, and later blocks keep their start times.
          if (left >= 60000 && S.settings.earlyFinish !== 'roll') {
            r.won = { kind: 'won', title: it.title, key: it.key, ms: left, mins: Math.round(left / 60000), nth };
            if (atEnd) { r.items = old; r.index = old.length; r.curKey = null; } else { r.items = items; r.index = idx; r.curKey = items[idx].key; }
            return 'win';
          }
          // Roll on: the next step starts now; a note offers the minutes back as a breather for a few seconds.
          if (left >= 60000 && !atEnd) r.toast = { kind: 'roll', title: it.title, mins: Math.round(left / 60000), ms: left, until: now + 9000 };
        }
        if (atEnd) { r.items = old; r.index = old.length; r.phase = 'done'; r.pausedAt = null; r.finishedAt = now; return 'done'; }
        r.items = items; r.index = idx; r.curKey = items[idx].key;
        return won ? 'win' : cueOf(items[idx]);
      }
      if (!items.length) return false;
      const idx = locate(items, r.curKey, r.index);
      r.items = items; r.index = idx; r.curKey = items[idx].key;
      return true;
    }
    if (r.taskKey) {
      const t = projectTasks(doc).find((x) => x.key === r.taskKey);
      if (t && t.done && isActive(r) && !r.isBreak) return projectEarly(r, doc, t);
      if (t) { r.title = t.title; r.note = t.note; }
    }
    return true;
  }
  // While won time runs, r.index is the block that starts after it. Follow it through edits; never log anything.
  function syncWon(r, items, old, doc) {
    if (r.curKey == null) return true;
    const end = () => { r.items = old; r.index = old.length; r.curKey = null; return true; };
    if (!items.length) return end();
    if (items.some((x) => x.key === r.curKey)) { r.index = locate(items, r.curKey, r.index); r.items = items; return true; }
    const after = old.slice(r.index + 1).find((x) => items.some((y) => y.key === x.key));
    if (!after) return end();
    const idx = locate(items, after.key, r.index);
    r.items = runSnap(doc, r, pinAfter(old[r.index], after.key, idx, false)); r.index = idx; r.curKey = after.key;
    return true;
  }

  // ─── Wins: finishing early, and time's up asking "done?" (docs/PRODUCT.md, "Finishing early") ───
  // A project step checked off mid-pomodoro: the pomodoro counts (short or not). The rest of it is won time, then the
  // break; or (roll) it carries on as bonus minutes on the next step. Bonus minutes add a pomodoro to that step once
  // they reach half of one: less than that is a head start, not a pomodoro (owner's call, Dec 2026: "you make a call").
  const bonusCounts = (r, atMs) => !!r.bonus && atMs - (r.bonusFrom || 0) >= S.settings.pomo * 30000;
  // The pomodoro is finished early and a line in minutes is next: it starts now as its own block, for its own minutes
  // (bonus minutes are for pomodoros, and no break comes before a block in minutes).
  function rollIntoMinutes(r, doc, n) {
    S.pomoStreak = (S.pomoStreak || 0) + 1;
    Object.assign(r, { taskKey: n.key, lastKey: n.key, title: n.title, note: n.note, mins: choreMins(doc, n), rest: !!n.isBreak, won: null, bonus: false, toast: null, wonBranch: null,
      phase: 'running', pausedAt: null, segStart: Date.now(), extra: 0 });
  }
  function projectEarly(r, doc, t) {
    const now = Date.now(), left = remainingMs(), nth = winTally();
    // What checking it finished: compare with the page as if it were still open.
    const un = toggleChecks(doc.text, 'project', [t.line]);
    const before = doneBranches(un ? { ...doc, text: un.text } : doc);
    if (!r.bonus || bonusCounts(r, elapsedMs())) doc.progress[t.key] = (doc.progress[t.key] || 0) + 1;
    const branch = finishedBranch(doc, before, r.scope);
    r.wonBranch = branch || r.wonBranch || null; r.lastKey = t.key; r.toast = null;
    celebrateKey(doc, t.key);
    const next = nextTask(doc, null, r.scope), whole = !next && !projectStats(doc, r.scope).open;
    const cue = branch || whole ? 'done' : 'win', mins = Math.round(left / 60000);
    // A block in minutes finished early just ends: no won time, no break (it wasn't a pomodoro).
    if (r.mins) { choreReady(r, t.key, branch); return cue; }
    if (left < 60000) { if (breakFollows(doc, { lastKey: t.key, scope: r.scope })) startBreakNow(); else { S.pomoStreak = (S.pomoStreak || 0) + 1; choreReady(r, t.key, branch); r.chore = 'pomo'; } return cue; }
    if (S.settings.earlyFinish === 'roll' && next && next.count == null) { rollIntoMinutes(r, doc, next); return cue; }
    if (S.settings.earlyFinish === 'roll' && next) {
      Object.assign(r, { taskKey: next.key, lastKey: next.key, title: next.title, note: next.note, bonus: true, bonusFrom: elapsedMs() });
      r.toast = { kind: 'roll', title: t.title, next: next.title, mins, ms: left, until: now + 9000 };
      return cue;
    }
    r.won = { kind: 'won', title: t.title, key: t.key, ms: left, mins, nth, next: next ? next.key : null };
    r.taskKey = null; r.bonus = false;
    return cue;
  }
  // The break, now (from won time, bonus minutes, or "Break now instead"). The pomodoro streak counts once.
  function startBreakNow() {
    const r = S.run; if (!r || r.kind !== 'project' || r.isBreak) return false;
    S.pomoStreak = (S.pomoStreak || 0) + 1;
    const doc = docById(r.docId);
    if (doc && r.taskKey && bonusCounts(r, elapsedMs())) doc.progress[r.taskKey] = (doc.progress[r.taskKey] || 0) + 1;
    r.branchDone = r.wonBranch || null; r.lastKey = r.taskKey || r.lastKey;
    Object.assign(r, { taskKey: null, won: null, bonus: false, toast: null, wonBranch: null, mins: null, isBreak: true, long: S.pomoStreak % S.settings.longEvery === 0,
      phase: 'running', pending: false, pausedAt: null, segStart: Date.now(), extra: 0 });
    return true;
  }
  function breakNow() { if (startBreakNow()) { cueFired('break', true); commit(); } }
  // Won time spent now: in a plan the next block starts (everything moves up); in a project, bonus minutes on the next step.
  function wonPrimary() {
    const r = S.run; if (!r || !r.won) return;
    if (r.kind === 'project') {
      const doc = docById(r.docId), n = doc && r.won.next && projectTasks(doc).find((x) => x.key === r.won.next && isOpen(doc, x));
      if (!n) return breakNow();
      if (n.count == null) { rollIntoMinutes(r, doc, n); cueFired(n.isBreak ? 'break' : 'focus', true); return commit(); }
      if (r.phase === 'paused') { r.segStart += Date.now() - r.pausedAt; r.pausedAt = null; r.phase = 'running'; }
      Object.assign(r, { won: null, taskKey: n.key, lastKey: n.key, title: n.title, note: n.note, bonus: true, bonusFrom: elapsedMs() });
      cueFired('focus', true); return commit();
    }
    const now = Date.now();
    r.won = null; r.extra = 0; r.segStart = now; r.pausedAt = null; r.phase = 'running';
    if (r.index >= r.items.length) { r.phase = 'done'; r.finishedAt = now; cueFired('done', true); return commit(); }
    r.curKey = r.items[r.index].key; skipLead(r); // "Start it now" means now, not after a break
    cueFired(r.items[r.index].isBreak ? 'break' : 'focus', true); commit();
  }
  // Roll on, then "Take 8 min off instead": the minutes become a breather before the step that just started (run only).
  function takeBreather() {
    const r = S.run, t = r && r.toast; if (!t || r.kind !== 'plan' || !isActive(r)) return;
    r.toast = null; r.won = { kind: 'breather', title: 'A breather', ms: t.ms, mins: t.mins };
    r.segStart = Date.now(); r.extra = 0; r.pausedAt = null; r.phase = 'running';
    cueFired('break', true); commit();
  }
  // The running step, checked off from anywhere (the card's ✓, ⌘D, Timer → Done): the text is the source of truth.
  function doneRun() {
    const r = S.run; if (!isActive(r) || r.won || segInfo().isBreak) return shake();
    const doc = docById(r.docId), f = runTaskLine(r, doc); if (f < 0) return shake();
    const m = toggleChecks(doc.text, doc.kind, [f]);
    if (!m || !parseLines(m.text, doc.kind)[f].done) return;
    onDocText(doc, m.text);
  }
  // Did the running line just get checked off? Then the timer reacts now, not after the usual 1.2s of quiet.
  function runLineChecked(doc) {
    const r = S.run; if (!isActive(r) || r.won || r.docId !== doc.id) return false;
    const key = r.kind === 'plan' ? r.curKey : r.taskKey; if (!key) return false;
    const l = parseLines(doc.text, doc.kind).find((x) => x.type === 'task' && x.key === key);
    return !!(l && l.done);
  }
  // Steps checked off while running, per calendar day, across pages.
  function winTally() {
    const day = new Date().toLocaleDateString('en-CA');
    if (!S.wins || S.wins.day !== day) S.wins = { day, n: 0 };
    return ++S.wins.n;
  }
  const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
  const ordinal = (n) => ORD[n - 1] || `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
  // How long a plan step really took across the run (a "10 more min" adds to it). null when it never ran.
  // A block's time this run, kept on the page too (`doc.took`), so a checked line shows it across runs and restarts.
  // A new run's first entry for a line replaces what an earlier run left.
  function logTook(r, entry) {
    (r.log = r.log || []).push(entry);
    const d = docById(r.docId), e = tookOf(r.log, entry.key); if (!d || !e) return;
    (d.took = d.took || {})[entry.key] = { mins: Math.round(e.mins * 10) / 10, planned: Math.round(e.planned * 10) / 10 };
  }
  function tookOf(log, key) {
    const es = (log || []).filter((x) => x.key === key); if (!es.length) return null;
    return { mins: es.reduce((a, x) => a + x.mins, 0), planned: es.reduce((a, x) => a + (x.planned || 0), 0) };
  }
  // The question that's open: a plan block whose time ran out unchecked, or a project step at its last planned pomodoro.
  // On the run (it survives a reload); a project's "done?" chip asked with nothing running lives in askView.
  let askView = null;
  function activeAsk() {
    const r = S.run, a = r && r.ask ? { ...r.ask, docId: r.docId } : askView; if (!a) return null;
    const doc = docById(a.docId), l = doc && parseLines(doc.text, doc.kind).find((x) => x.type === 'task' && x.key === a.key);
    return l && !l.done ? { ...a, doc, line: l, kind: doc.kind } : null;
  }
  function clearAsk() { if (S.run) S.run.ask = null; askView = null; }
  function askAct(act, el) {
    const a = activeAsk();
    if (act === 'again') {
      const doc = docById(el.dataset.docid), k = el.dataset.key; if (!doc) return;
      if (S.run && S.run.docId === doc.id) { S.run.ask = { key: k, stage: 'q' }; askView = null; } else askView = { docId: doc.id, key: k, stage: 'q' };
      return commit();
    }
    if (!a) return;
    if (act === 'notyet') { if (S.run && S.run.ask) S.run.ask.stage = 'more'; else if (askView) askView.stage = 'more'; return commit(); }
    answerLine(a.doc.id, a.key, act === 'onemore' ? 'more' : act);
  }
  const askOpenOn = (doc, key) => { const a = activeAsk(); return !!a && a.doc.id === doc.id && a.key === key; };
  // Ten more minutes on a plan block needs the run to be that plan's (it goes back to the block).
  const canMoreTime = (doc) => !!S.run && S.run.docId === doc.id && S.run.kind === 'plan';
  // Answer a line's "done?" straight from the line, whether or not the timer is asking about it right now.
  // done checks it off (with the moment); more plans one more pomodoro, or in a plan gives it 10 more minutes; later lets it be.
  function answerLine(docId, key, act) {
    const doc = docById(docId); if (!doc) return;
    const l = parseLines(doc.text, doc.kind).find((x) => x.type === 'task' && x.key === key); if (!l) return;
    const mine = askOpenOn(doc, key);
    if (act === 'ask') return askAct('again', { dataset: { docid: docId, key } });
    if (act === 'later') { if (mine) clearAsk(); return commit(); }
    if (act === 'done') {
      if (l.done) return;
      if (mine) clearAsk();
      const m = toggleChecks(doc.text, doc.kind, [l.line]);
      winTally(); cueFired('win', true); celebrateKey(doc, key);
      if (m) onDocText(doc, m.text);
      return commit();
    }
    if (act === 'more') {
      if (doc.kind === 'plan') return canMoreTime(doc) ? moreTime(doc, key) : shake();
      if (mine) clearAsk();
      bumpEstimate(doc.id, key); return commit();
    }
  }
  // A step that's had its time (a plan block that ran out, a project step at its estimate) but isn't checked: it asks.
  function isDue(doc, l) {
    if (!l || l.type !== 'task' || l.done) return false;
    if (doc.kind === 'project') return isDueStep(doc, l);
    const P = planSchedule(doc), i = P.tasks.findIndex((x) => x.line === l.line), r = S.run;
    const log = r && r.docId === doc.id && r.kind === 'plan' && r.log ? r.log : [];
    return i >= 0 && !!planDue(doc, l, i, P, log);
  }
  // ⌘T with a question open: the page goes to its line and the question takes the keys (Y, +, Esc).
  function revealAsk() {
    const a = activeAsk(); if (!a || IS_POP) return false;
    showLine(a.doc, a.line.line);
    renderAll();
    requestAnimationFrame(() => focusAsk(a.doc.id, a.key));
    return true;
  }
  function focusAsk(docId, key, which = 'done') {
    const q = document.querySelector(`#ledger .aq[data-docid="${docId}"][data-key="${CSS.escape(key)}"]`); if (!q) return;
    const b = q.querySelector(`[data-aq="${which}"]`) || q.querySelector('.aq-b'); if (!b) return;
    b.focus({ preventScroll: true });
    const rb = b.getBoundingClientRect();
    if (rb.top < 80 || rb.bottom > innerHeight - 140) b.closest('.ans-row').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  // The question on the line, from the keyboard: answer it, then the caret goes back to that line.
  function pillKey(q, act) {
    const { docid, key } = q.dataset, doc = docById(docid);
    if (act === 'more' && !q.querySelector('[data-aq="more"]')) return shake();
    answerLine(docid, key, act);
    const l = doc && parseLines(doc.text, doc.kind).find((x) => x.type === 'task' && x.key === key);
    if (l && homeEd && doc.id === S.current) homeEd.focusLine(l.line);
  }
  // A due line's answer: "done?" at rest. Hover it, or put the caret on it, and the answers slide out beside it;
  // while the timer asks, the line glows amber and they're already out. See docs/PRODUCT.md, "Answering on the line".
  function askPill(doc, l) {
    // A project step in minutes answers like a plan block ("+10 min" raises it), but it can always have more.
    const open = askOpenOn(doc, l.key), mins = doc.kind === 'plan' || l.count == null, plan = doc.kind === 'plan', more = !plan || canMoreTime(doc);
    const at = `data-docid="${doc.id}" data-key="${esc(l.key)}"`;
    const b = (act, cls, label, title, k) => `<button class="aq-b ${cls}" data-aq="${act}" ${at} title="${title}">${label}<kbd class="aq-k">${k}</kbd></button>`;
    return `<span class="aq${open ? ' open' : ''}" ${at}>`
      + `<button class="aq-q" data-aq="ask" ${at} tabindex="-1" title="${mins ? 'Time\'s up. Is it done?' : 'That was the last pomodoro you planned. Is it done?'}">${open && mins ? 'time\'s up' : 'done?'}${open && !IS_POP ? '<kbd class="aq-hint">⌘T</kbd>' : ''}</button>`
      + `<span class="aq-acts"><span class="aq-in">`
      + b('done', 'aq-yes', '✓ done', 'Done, check it off  (Y, or ⌘⇧↵ on the line)', 'Y')
      + (more ? b('more', 'aq-more', mins ? '+10 min' : '+1', plan ? 'Not yet: ten more minutes on it now  (+)' : mins ? 'Not yet: plan ten more minutes  (+)' : 'Not yet: plan one more pomodoro  (+)', '+') : '')
      + (open ? b('later', 'aq-later', 'later', 'Ask me later  (Esc)', 'esc') : '')
      + '</span></span></span>';
  }
  // "10 more min": the run goes back to that step for ten minutes; the rest of the plan waits, then carries on.
  function moreTime(doc, key) {
    const r = S.run; if (!r || r.docId !== doc.id || r.kind !== 'plan') return;
    const items = runSnap(doc, r), i = items.findIndex((x) => x.key === key); if (i < 0) return;
    Object.assign(r, { items, index: i, curKey: key, more: key, subKey: null, ask: null, won: null, toast: null, phase: 'running', pausedAt: null, finishedAt: null,
      segStart: Date.now(), extra: (10 - items[i].mins) * 60000 });
    cueFired('focus', true); commit();
  }
  // The moment (both settings): the line flashes mint once, its ✓ pops and a few sparks leave its answer.
  // CSS only, and Reduce Motion turns it off. Confetti stays for a whole plan or project.
  function celebrateKey(doc, key) {
    setTimeout(() => {
      const l = parseLines(doc.text, doc.kind).find((x) => x.type === 'task' && x.key === key); if (!l) return;
      editors.forEach((ed) => {
        if (ed.docId !== doc.id || !ed.view || ed.view.empty) return;
        const k = ed.view.vis.indexOf(l.line); if (k < 0) return;
        const host = ed.ta.closest('.ledger'), line = host && host.querySelector('.lg-mirror').children[k]; if (!line) return;
        const hb = host.getBoundingClientRect(), lb = line.getBoundingClientRect(), row = host.querySelector(`.ans-row[data-i="${k}"]`);
        const ab = row ? row.getBoundingClientRect() : lb, fx = document.createElement('div');
        fx.className = 'win-fx'; fx.style.cssText = `top:${lb.top - hb.top}px;height:${lb.height}px`;
        const cols = ['var(--break-a)', 'var(--break-b)', 'var(--focus-b)', 'var(--text)'];
        for (let i = 0; i < 12; i++) {
          const sp = document.createElement('i'), ang = (i / 12) * Math.PI * 2 + Math.random() * 0.5, dist = 16 + Math.random() * 26;
          sp.style.cssText = `left:${ab.right - hb.left - 22}px;top:${lb.height / 2}px;background:${cols[i % 4]};--dx:${Math.cos(ang) * dist}px;--dy:${Math.sin(ang) * dist}px`;
          fx.appendChild(sp);
        }
        host.appendChild(fx); setTimeout(() => fx.remove(), 1300);
        const ok = row && row.querySelector('.a-ok'); if (ok) ok.classList.add('win-pop');
      });
    }, 40);
  }

  function readyAction(act, key) {
    const r = S.run; if (!r) return;
    if (act === 'break') { r.pending = false; r.phase = 'running'; r.segStart = Date.now(); r.pausedAt = null; r.extra = 0; cueFired('break', true); commit(); }
    else if (act === 'skipbreak') { r.pending = false; commit(); }
    else if (act === 'go') startPomodoro(r.docId, key, null, r.scope || undefined);
    else if (act === 'clear') { S.run = null; commit(); }
  }
  function readyPrimary() {
    const r = S.run; if (!r || r.phase !== 'ready') return;
    if (r.pending) return readyAction('break');
    const n = nextTask(docById(r.docId), r.lastKey, r.scope); if (n) readyAction('go', n.key);
  }
  // Runs the plan from the top, or just one branch of it (scope = the zoomed line's key); `from` starts at a later block (⌥⌘↵).
  function restartPlan(docId, scope = null, from = 0) {
    const doc = docById(docId); if (!doc) return;
    const all = planSnapshot(doc, scope); if (!all[from]) return shake();
    // From a later line: only that line and the ones after it run (the pomodoros count from there too).
    const start = from ? { key: all[from].key, skip: all.slice(0, from).map((x) => x.key) } : null;
    const items = start ? planSnapshot(doc, scope, null, start) : all;
    const now = Date.now();
    S.run = { docId, kind: 'plan', phase: 'running', items, index: 0, curKey: items[0].key, scope, from: start, log: [], segStart: now, pausedAt: null, extra: 0, startedAt: now };
    // Started at a block whose break is before it (⌥⌘↵): nothing ran before it, so it starts with its focus.
    skipLead(S.run);
    afterStart(items[0].isBreak ? 'break' : 'focus');
  }

  function commit() { save(); syncNative(); renderAll(); }

  // ───────────────────────── Native bridge ─────────────────────────
  function timeline() {
    const r = S.run; if (!r || r.phase !== 'running') return [];
    const out = [];
    let end = Date.now() + remainingMs(), start = end - segTotal();
    if (r.kind === 'plan') {
      // Won time (or a breather) first: when it runs out, the next block starts as it would have, with its own cue.
      if (r.won) {
        const nx = r.items[r.index], what = r.won.kind === 'breather' ? 'The breather is over.' : 'Your won time is up.';
        out.push({ startAt: start, endAt: end, title: segInfo().title, isBreak: true, cue: nx ? cueOf(nx) : 'done', fx: nx && cueOf(nx) === 'focus' ? nx.title : null,
          nTitle: nx ? (nx.lead ? `Break · then ${nx.title}` : `Up next: ${nx.title}`) : 'Plan complete', nBody: nx ? (nx.lead ? `${what} ${fmtDur(nx.lead)} off, then ${nx.title}.` : `${what} ${nx.title}, ${fmtDur(nx.mins)}.`) : `${what} That was the whole plan.` });
      }
      for (let i = r.index; i < r.items.length; i++) {
        const it = r.items[i];
        // A block in pomodoros: its parts before the last each get their own entry (a break starts, the next pomodoro starts).
        const k0 = i === r.index && !r.won ? subOf(r) : 0, parts = it.segs && r.more !== it.key ? it.segs.length - k0 : 1;
        for (let j = 0; j < parts - 1; j++) {
          const k = k0 + j, sg = it.segs[k], nx = it.segs[k + 1];
          if (j > 0 || i > r.index || r.won) { start = end; end = start + sg.mins * 60000; }
          out.push({ startAt: start, endAt: end, title: sg.isBreak ? (sg.long ? 'Long break' : 'Short break') : it.title, isBreak: sg.isBreak, cue: nx.isBreak ? 'break' : 'focus', fx: nx.isBreak ? null : it.title,
            nTitle: nx.isBreak ? `Break · ${it.title}` : sg.lead ? `Up next: ${it.title}` : `Back to ${it.title}`,
            nBody: nx.isBreak ? `Pomodoro ${pomosBefore(it, k + 1)} of ${it.count} done. ${fmtDur(nx.mins)} off.` : `${sg.lead ? 'Break is over. ' : ''}Pomodoro ${pomosBefore(it, k + 1) + 1} of ${it.count}.` });
        }
        const lastMins = it.segs && r.more !== it.key ? it.segs[it.segs.length - 1].mins : it.mins;
        if (parts > 1 || i > r.index || r.won) { start = end; end = start + lastMins * 60000; }
        const nx = r.items[i + 1], nl = nx && nx.lead ? nx.segs[0] : null;
        out.push({
          startAt: start, endAt: end, title: it.title, isBreak: it.isBreak,
          cue: nx ? cueOf(nx) : 'done', fx: nx && cueOf(nx) === 'focus' ? nx.title : null,
          // Finishing the last step of a branch is worth saying out loud. Time's up isn't done, so a focus block says so.
          nTitle: nx ? (it.ends && it.ends.length ? `Time's up on ${it.ends[0]}` : nx.isBreak ? `Break · ${nx.title}${nx.note ? ` (${nx.note})` : ''}` : nl ? `${nl.long ? 'Long' : 'Short'} break · then ${nx.title}` : `Up next: ${nx.title}`) : 'Plan complete',
          nBody: nx ? `${it.isBreak ? `${it.title} is over. ` : `Time's up on ${it.title}. `}${nx.isBreak ? `${fmtDur(nx.mins)} to recharge.` : nl ? `${fmtDur(nl.mins)} off, then ${nx.title}.` : `Up next: ${nx.title}, ${fmtDur(nx.mins)}.`}` : `All ${plural(r.items.length, 'block')} done. Nice work.`,
        });
      }
    } else if (!r.isBreak && r.mins) {
      const doc = docById(r.docId), after = doc && r.taskKey ? { ...doc, progress: { ...doc.progress, [r.taskKey]: (doc.progress[r.taskKey] || 0) + r.mins } } : null;
      const last = !!after && !nextTask(after, null, r.scope) && !projectStats(after, r.scope).open;
      out.push({ startAt: start, endAt: end, title: r.title, isBreak: !!r.rest, cue: last ? 'done' : r.rest ? 'focus' : 'break', nTitle: r.rest ? `${r.title} is over` : `Time's up on ${r.title}`, nBody: r.rest ? 'Ready for the next step?' : 'Is it done?' });
    } else if (!r.isBreak && (r.won || r.bonus)) {
      // The pomodoro already counted; what's left is yours (won time) or a head start (bonus minutes), then the break.
      const b = previewBreak(), d = docById(r.docId), brk = breakFollows(d, { lastKey: r.taskKey || r.lastKey, scope: r.scope });
      out.push({ startAt: start, endAt: end, title: segInfo().title, isBreak: !!r.won, cue: 'break',
        nTitle: r.won ? 'Your won time is up' : 'Bonus minutes are up', nBody: !brk ? 'Ready for the next step?' : S.settings.autoBreak ? `${b.title}, ${b.mins} min.` : 'Time for a break.' });
      if (S.settings.autoBreak && brk) out.push({ startAt: end, endAt: end + b.mins * 60000, title: b.title, isBreak: true, cue: 'focus', nTitle: 'Break is over', nBody: 'Ready for the next pomodoro?' });
    } else if (!r.isBreak) {
      const doc = docById(r.docId), b = previewBreak();
      const d = doc ? (doc.progress[r.taskKey] || 0) + 1 : 1;
      // What this pomodoro will finish: the project (or zoomed branch), or a branch inside it.
      let last = false, branch = null;
      if (doc && r.taskKey) {
        const after = { ...doc, progress: { ...doc.progress, [r.taskKey]: d } };
        last = !nextTask(after, null, r.scope) && !projectStats(after, r.scope).open;
        branch = finishedBranch(after, doneBranches(doc), r.scope);
      }
      const brk = !doc || !r.taskKey || breakFollows({ ...doc, progress: { ...doc.progress, [r.taskKey]: d } }, { lastKey: r.taskKey, scope: r.scope });
      out.push({ startAt: start, endAt: end, title: r.title, isBreak: false, cue: last || branch ? 'done' : 'break',
        nTitle: last ? (r.scope ? `${scopeTitle(doc, r.scope)} is done` : 'Project complete') : branch ? `${branch} is done` : 'Pomodoro complete',
        nBody: `${r.title}: ${d} done. ${!brk ? 'No break: up next is a block in minutes.' : S.settings.autoBreak ? `${b.title}, ${b.mins} min.` : 'Time for a break.'}` });
      if (S.settings.autoBreak && brk) out.push({ startAt: end, endAt: end + b.mins * 60000, title: b.title, isBreak: true, cue: 'focus', nTitle: 'Break is over', nBody: 'Ready for the next pomodoro?' });
    } else {
      out.push({ startAt: start, endAt: end, title: segInfo().title, isBreak: true, cue: 'focus', nTitle: 'Break is over', nBody: 'Ready for the next pomodoro?' });
    }
    return heldTimeline(out);
  }
  // Intentional starts on the native side. `fx` names the focus block an entry's end would start. Always asking, the
  // timeline stops there: that end sounds the heads-up and says the block is waiting. Starting when present, native
  // checks the Mac's idle time at that end (holdAway) and stays quiet if you're away; the page holds the block.
  function heldTimeline(out) {
    const m = S.settings.startNext || 'ask', res = [];
    for (const e of out) {
      const fx = e.fx; delete e.fx; res.push(e);
      if (!fx) continue;
      if (m === 'away') { e.holdAway = true; continue; }
      if (m !== 'ask') continue;
      Object.assign(e, { cue: 'warn', nTitle: `Ready when you are: ${fx}`, nBody: `${e.isBreak ? `${e.title} is over. ` : `Time's up on ${e.title}. `}${fx} waits for you to start it.` });
      break;
    }
    return res;
  }
  const scopeTitle = (doc, key) => { const L = parseLines(doc.text, doc.kind), rg = scopeRange(L, key); return rg && rg[2] != null ? L[rg[2]].title : docName(doc); };
  function syncNative() {
    if (!isNative || !PRIMARY) return;
    const r = S.run, active = isActive(r), seg = active ? segInfo() : null, st = S.settings;
    native({
      type: 'state', phase: r ? (r.held ? 'ready' : r.phase) : 'idle',
      title: seg ? seg.title : '', isBreak: !!(seg && seg.isBreak),
      remaining: remainingMs(), total: active ? segTotal() : 0,
      timeline: timeline(),
      settings: { sound: st.sound, ambience: st.ambience, volume: st.volume, warn: st.warn, barStyle: st.barStyle, barTitle: st.barTitle, autoUpdate: st.autoUpdate, popStyle: st.popStyle || 'glass' },
    });
  }

  // Updates: the native shell checks GitHub releases and tells us where it stands (Tempo.update);
  // the buttons here only ask it to check or install.
  let UPD = null;
  function renderUpdate() {
    if (!UPD) return;
    const { status, current, latest, error } = UPD, ready = status === 'available' || status === 'downloading';
    const title = ready ? `Dynadoro ${latest} is ready` : `Dynadoro ${current}`;
    const sub = error || {
      checking: 'Checking…', current: 'You have the latest version.', downloading: 'Downloading. Dynadoro restarts by itself.',
      available: `You have ${current}. Dynadoro restarts to update; your pages and timer carry over.`,
    }[status] || '';
    setHTML('#updTitle', esc(title));
    setHTML('#updSub', esc(sub) + (ready ? ` <button type="button" class="g-link" id="updNotes">What’s new</button>` : ''));
    const btn = $('#updBtn');
    if (btn) {
      btn.textContent = status === 'downloading' ? 'Updating…' : ready ? 'Update' : 'Check now';
      btn.disabled = status === 'checking' || status === 'downloading';
      btn.className = (ready ? 'primary' : 'secondary') + ' small';
    }
  }
  function updateAction() {
    if (!UPD) return;
    native({ type: 'update', action: UPD.status === 'available' ? 'install' : 'check' });
  }

  function external(s) {
    // Only keystrokes this view hasn't sent yet are newer than the other view's state. A focused editor alone isn't
    // enough: the menu bar panel's editor stays document.activeElement after the panel closes, and it used to put its
    // older copy back over everything typed in the main window (and the main window's back, ping-pong, until the
    // main editor lost focus, e.g. on New Plan, and the old text won).
    const hadUnsent = dirty;
    outsideEdits++;
    clearTimeout(saveT); dirty = false;
    const focusedEd = hadUnsent ? editors.find((e) => document.activeElement === e.ta) : null;
    const wasRun = !!S.run;
    S = migrate(s);
    // The other view wrote these pages (or will); only what changes here from now on is ours to write.
    written.clear(); markWritten(S.docs);
    // The editor you're typing in wins (its full page text, not just the visible part).
    if (focusedEd && focusedEd.lastFull != null) { const d = docById(focusedEd.docId); if (d && d.text !== focusedEd.lastFull) { d.text = focusedEd.lastFull; save(); } }
    if (S.run && S.run.kind === 'plan' && !S.run.items.length) syncRunFromDoc();
    if (PRIMARY) { syncNative(); if (S.run && S.run.phase === 'running') advance(); }
    applyTagTints(); // the other window may have changed Settings → Tags
    renderAll();
  }

  window.Tempo = {
    presence(idle) { presence(idle); },
    command(c) {
      if (TIMER_CMDS.has(c)) return timerCommand(c);
      if (c === 'tick') { advance(); return; }
      if (c === 'settings') return openSettings();
      if (c === 'newPlan' || c === 'newProject') return newDoc(c === 'newPlan' ? 'plan' : 'project');
      if (c === 'popShown') { renderAll(); if (popEd) popEd.focusEnd(); return; }
      if (c === 'exportPage') return exportPage(curDoc());
      if (c === 'exportAll') return exportAll();
      if (c === 'reveal') return revealPage();
      // Edit → Find (the page usually handles the keys itself first).
      if (c === 'find' || c === 'findAll') return openFind(c === 'findAll');
      if (c === 'findNext' || c === 'findPrev') return findStep(c === 'findNext' ? 1 : -1);
      if (c === 'back' || c === 'forward') return navGo(c === 'back' ? -1 : 1);
      if (c === 'zoomIn' || c === 'zoomOut' || c === 'zoomReset') { if (!IS_POP) pageZoom(c === 'zoomIn' ? 1 : c === 'zoomOut' ? -1 : 0); return; }
      cmd(c);
    },
    external,
    flush: writeNow,
    disk: diskMsg,
    importFiles,
    update(info) { UPD = info; renderUpdate(); if (!IS_POP) renderSide(); },
    pip(on) {
      document.body.classList.toggle('pip', !!on);
      renderAll();
    },
  };

  // ───────────────────────── Sound ─────────────────────────
  const SOUNDS = [
    { id: 'bowl', name: 'Singing bowl', desc: 'Deep and grounding, slow to fade' },
    { id: 'kalimba', name: 'Kalimba', desc: 'Warm little plucks' },
    { id: 'glass', name: 'Glass', desc: 'Crisp, bright and clear' },
    { id: 'tide', name: 'Tide', desc: 'No attack. Just a slow breath' },
    { id: 'off', name: 'Silent', desc: 'Banners only' },
  ];
  const AMBS = [
    { id: 'off', name: 'Off' }, { id: 'brown', name: 'Brown noise' }, { id: 'rain', name: 'Rain' }, { id: 'waves', name: 'Waves' },
  ];
  // Natural block endings are voiced by the native shell (exact even when hidden);
  // here we voice the ones the person triggers.
  function cueFired(cue, manual) {
    // A block waiting for you ('held') sounds the soft heads-up, not the start of focus. The Mac app voices it from the timeline.
    if (isNative) { if (manual) native({ type: 'cue', cue: cue === 'held' ? 'warn' : cue }); }
    else { playFile(`${S.settings.sound}-${cue === 'held' ? 'warn' : cue}`); browserNotify(cue); }
    if (cue === 'done' && !IS_POP) setTimeout(confetti, 250);
  }
  function playFile(name, vol) {
    if (!name || name.startsWith('off-')) return;
    try { const a = new Audio(`sounds/${name}.m4a`); a.volume = Math.min(1, vol != null ? vol : S.settings.volume / 100); a.play().catch(() => {}); } catch (e) {}
  }
  function previewSound(id) {
    if (id === 'off') return;
    if (isNative) native({ type: 'preview', file: `${id}-focus` }); else playFile(`${id}-focus`);
    $$(`[data-snd="${id}"]`).forEach((el) => { el.classList.add('playing'); setTimeout(() => el.classList.remove('playing'), 2600); });
  }
  let amb = null, ambName = '', ambPreviewUntil = 0;
  function previewAmb(id) {
    if (id === 'off') return;
    if (isNative) native({ type: 'previewAmb', name: id }); else ambPreviewUntil = Date.now() + 6000;
  }
  // Browser fallback for ambience; the Mac app does this natively.
  function ambienceTick() {
    const s = S.settings; let target = 0;
    if (s.ambience !== 'off') {
      const r = S.run;
      if (r && r.phase === 'running' && !segInfo().isBreak) {
        target = (s.volume / 100) * 0.5 * Math.min(1, remainingMs() / 10000) * (elapsedMs() < 1500 ? 0 : 1);
      }
      if (Date.now() < ambPreviewUntil) target = Math.max(target, (s.volume / 100) * 0.5);
    }
    if (target > 0 && (!amb || ambName !== s.ambience)) {
      if (amb) amb.pause();
      amb = new Audio(`sounds/amb-${s.ambience}.m4a`); amb.loop = true; amb.volume = 0; ambName = s.ambience;
      amb.play().catch(() => {});
    }
    if (amb) {
      const step = target > amb.volume ? 0.02 : 0.04;
      amb.volume = Math.max(0, Math.min(1, amb.volume + Math.max(-step, Math.min(step, target - amb.volume))));
      if (target === 0 && amb.volume <= 0.001) { amb.pause(); amb = null; }
    }
  }
  function unlockAudio() { if (!isNative && window.Notification && Notification.permission === 'default') Notification.requestPermission(); }
  function browserNotify(kind) {
    if (kind === 'win' || isNative || !window.Notification || Notification.permission !== 'granted' || !document.hidden) return;
    const seg = isActive(S.run) ? segInfo() : null;
    const title = kind === 'held' ? 'Ready when you are' : kind === 'done' ? 'All done' : kind === 'break' ? 'Break time' : seg ? `Up next: ${seg.title}` : 'Break is over';
    try { new Notification(title, { body: kind === 'held' && seg ? `${seg.title} waits for you to start it.` : seg ? seg.title : 'Ready when you are.', silent: true }); } catch (e) {}
  }

  // ───────────────────────── Icons & copy ─────────────────────────
  const ICON = {
    play: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/></svg>',
    playS: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    pauseS: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/></svg>',
    restartS: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    unpip: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>',
    checkS: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    skipS: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l10 7-10 7z"/><path d="M19 5v14"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  };
  const COPY = {
    plan: {
      placeholder: 'Standup - 15m\nWrite proposal - 2p\n  pomodoros, with a break between. Notes go on any line\nlunch - 45m\nInbox zero - 20m\n\n? finish',
      zoomPlaceholder: "What's the smallest next step? Give it a number.\n  e.g. Outline the first section - 20m",
    },
    project: {
      placeholder: 'Research - 3p\n  competitors, pricing pages, reviews\nFirst draft - 4p\nReply to Sam - 15m\n\n? left',
      zoomPlaceholder: "What's the smallest next step? Give it a number.\n  e.g. Outline the first section - 1p",
    },
  };
  const BAR_STYLES = [
    { id: 'clock', name: 'Clock', prev: '<span class="bp-txt">12:34</span>' },
    { id: 'minutes', name: 'Minutes', prev: '<span class="bp-txt">13m</span>' },
    { id: 'pie', name: 'Pie', prev: '<svg width="14" height="14" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 8V3.5A4.5 4.5 0 1 1 3.5 8z" fill="currentColor"/></svg>' },
    { id: 'bar', name: 'Bar', prev: '<svg width="26" height="10" viewBox="0 0 26 10"><rect x=".6" y=".6" width="24.8" height="8.8" rx="3" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="2.4" y="2.4" width="14" height="5.2" rx="1.6" fill="currentColor"/></svg>' },
    { id: 'dots', name: 'Dots', prev: '<span class="bp-txt" style="font-size:8px;letter-spacing:1px">●●●○○</span>' },
    { id: 'moon', name: 'Moon', prev: '<span class="bp-emoji">🌖</span>' },
    { id: 'face', name: 'Faces', prev: '<span class="bp-emoji" data-faces>😌</span>' },
    { id: 'words', name: 'Words', prev: '<span class="bp-txt">½ left</span>' },
    { id: 'icon', name: 'Hidden', prev: '<svg width="14" height="14" viewBox="0 0 16 16"><path d="M8 2a6 6 0 1 1-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' },
  ];

  // ───────────────────────── Editors ─────────────────────────
  const editors = [];
  // Bumped when pages change outside this window (the other view, another app): ⌘Z never undoes someone else's edit.
  let outsideEdits = 0;
  function zoomOutOf(doc) {
    const L = parseLines(doc.text, doc.kind), r = L.findIndex((l) => l.type !== 'blank' && l.key === doc.zoom);
    setZoom(doc, r >= 0 && L[r].parent >= 0 ? L[L[r].parent].key : null);
  }
  // Per line classes for the ledger: done, running, and in focus mode everything off the running branch fades back.
  function lineMarks(doc) {
    const marks = runMarks(doc);
    if (focusOn(doc)) { const lit = focusLit(doc); parseLines(doc.text, doc.kind).forEach((l) => { if (!lit.has(l.line)) marks[l.line] = `${marks[l.line] || ''} ln-quiet`; }); }
    return marks;
  }
  function runMarks(doc) {
    const marks = {}, r = S.run, L = parseLines(doc.text, doc.kind);
    L.forEach((l) => { if (l.done) marks[l.line] = 'ln-done'; });
    doneBranches(doc).forEach((k) => { const l = L.find((x) => x.key === k); if (l) marks[l.line] = 'ln-done'; });
    if (doc.kind === 'plan') {
      if (!r || r.docId !== doc.id || r.kind !== 'plan' || !r.items) return marks;
      const items = runSnap(doc, r);
      const idx = r.phase === 'done' || r.curKey == null ? items.length : locate(items, r.curKey, r.index);
      items.forEach((x, i) => {
        // A block whose time ran out unchecked isn't done: it stays lit, asking.
        if (i < idx) marks[x.line] = !x.isBreak && tookOf(r.log, x.key) ? '' : 'ln-done';
        else if (i === idx && isActive(r) && !r.won) marks[x.line] = 'ln-now' + (x.isBreak ? ' b' : '');
      });
      // A branch is done once the timer has passed every step in it.
      L.forEach((l) => {
        if (l.type !== 'group') return;
        const mine = items.map((x, i) => (x.line > l.line && x.line <= l.end ? i : -1)).filter((i) => i >= 0);
        if (mine.length && mine.every((i) => i < idx)) marks[l.line] = 'ln-done';
      });
    } else {
      const liveKey = r && r.docId === doc.id && r.kind === 'project' && !r.isBreak && isActive(r) ? r.taskKey : null;
      projectTasks(doc).forEach((x) => {
        if (x.key === liveKey) marks[x.line] = 'ln-now' + (x.isBreak ? ' b' : '');
        else if (x.done || (x.isBreak && !isOpen(doc, x))) marks[x.line] = 'ln-done';
        // At its estimate but not checked: not done yet (it asks "done?"), so it stays lit.
      });
    }
    return marks;
  }

  // ───────────────────────── Ledger (the one editor, used everywhere) ─────────────────────────
  // Numi-style: you write on the left, Dynadoro answers on the same line on the right.
  // Any line without a time is a note; lines starting with ? are questions; indentation nests (docs/OUTLINE.md).
  // The editor shows a *view* of the page (zoomed branch, folded children hidden); edits are mapped back onto the full text.
  // Used by the main window, the timer's edit drawer and the menu bar panel ({ compact: true }).
  // Folding and zoom are view state shared by every editor of a page.
  function viewChanged(doc) {
    editors.forEach((e) => { if (e.docId === doc.id) e.reproject(); });
    save(); renderAll();
  }
  function toggleFold(doc, key, on) {
    doc.folded = doc.folded || {};
    if (on == null ? !doc.folded[key] : on) doc.folded[key] = true; else delete doc.folded[key];
    viewChanged(doc);
  }
  function setZoom(doc, key) {
    const was = doc.zoom || null;
    doc.zoom = key || null;
    if (key) delete (doc.folded || {})[key];
    viewChanged(doc);
    // Going deeper slides in from the right, going back up from the left: it should feel like opening a page.
    if (was !== doc.zoom) {
      const dir = doc.zoom && (!was || doc.zoom.startsWith(was + KEY_SEP)) ? 'in' : 'out';
      editors.forEach((e) => { if (e.docId === doc.id) e.animate(dir); });
    }
  }

  // Where a character of a page line is drawn: { x, y, h, w, end, ch } relative to `origin`. `off` counts the line's own
  // text (indentation is padding, not characters). Hidden markup (the [[ ]] of a closed link) has no box, so the next
  // visible character is used, or the right edge of the last one; an empty line falls back to its text start.
  let glyphH = 0;
  function charBox(el, off, origin) {
    const ts = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (n.data.length) ts.push(n);
    const r = document.createRange();
    const box = (node, at, end) => {
      if (end && at > 0 && node.data.charCodeAt(at) >= 0xdc00 && node.data.charCodeAt(at) <= 0xdfff) at--; // keep surrogate pairs whole
      const code = node.data.charCodeAt(at); let to = at + 1;
      if (code >= 0xd800 && code <= 0xdbff && to < node.data.length) to++;
      r.setStart(node, at); r.setEnd(node, to);
      const rs = r.getClientRects(), b = end ? rs[rs.length - 1] : rs[0];
      if (!b || !b.height) return null;
      glyphH = b.height;
      return { x: (end ? b.right : b.left) - origin.left, y: b.top - origin.top, h: b.height, w: end ? 0 : b.width, end, ch: end ? '' : node.data.slice(at, to) };
    };
    const shown = (node) => node.parentElement.getClientRects().length > 0;
    off = Math.max(0, off);
    let i = 0, seen = 0;
    while (i < ts.length && off >= seen + ts[i].data.length) { seen += ts[i].data.length; i++; }
    for (let j = i, at = off - seen; j < ts.length; j++, at = 0) if (shown(ts[j])) { const b = box(ts[j], at, false); if (b) return b; }
    for (let j = Math.min(i, ts.length - 1); j >= 0; j--) if (shown(ts[j])) { const b = box(ts[j], j === i ? Math.max(0, off - seen - 1) : ts[j].data.length - 1, true); if (b) return b; }
    const er = el.getBoundingClientRect(), cs = getComputedStyle(el), lh = parseFloat(cs.lineHeight) || er.height, h = glyphH || lh * 0.6;
    return { x: er.left - origin.left + parseFloat(cs.paddingLeft), y: er.top - origin.top + (lh - h) / 2, h, w: 0, end: true, ch: '' };
  }

  function makeLedger(host, getDoc, opts = {}) {
    if (!host) return null;
    host.classList.add('ledger');
    if (opts.compact) host.classList.add('compact');
    // The page itself is editable: one div per view line, its indentation drawn as padding so a wrapped line hangs
    // under its own text. The text lives in a model (`val`: the view, leading indentation as tabs, as projectView makes
    // it); the browser never edits the DOM (beforeinput is cancelled) except while composing (IME, dictation).
    host.innerHTML = `<div class="lg-bands" aria-hidden="true"></div>
      <div class="lg-text"><div class="lg-mirror" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Plan text" spellcheck="false" autocorrect="off" autocapitalize="off" translate="no"></div><div class="lg-gut"></div><div class="lg-caret" aria-hidden="true"></div></div>
      <div class="lg-ans"></div>`;
    // Above the page when zoomed: breadcrumbs, then the zoomed line as an editable heading with its total.
    const crumbs = document.createElement('div'); crumbs.className = 'lg-zoom';
    crumbs.innerHTML = `<div class="zc-path"></div><div class="zc-head"><button class="zc-out" data-zoom="" title="Up a level  ⇧⌘." aria-label="Up a level"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button><span class="zc-title" role="textbox" aria-label="Name of this part" spellcheck="false"></span><span class="zc-ans"></span></div>`;
    host.parentNode.insertBefore(crumbs, host);
    // Above the page while it's filtered by a tag.
    const filt = document.createElement('div'); filt.className = 'lg-filter';
    host.parentNode.insertBefore(filt, host);
    // Under the page while done lines are hidden: how many, and a way to see them.
    const doneBar = document.createElement('div'); doneBar.className = 'lg-donebar';
    host.after(doneBar);
    doneBar.addEventListener('mousedown', (e) => { if (e.target.closest('button') && focused()) e.preventDefault(); });
    doneBar.addEventListener('click', (e) => { if (e.target.closest('button')) setHideDone(false); });
    // Under the caret: a chip to open the link or tag it sits in, and the [[ / # suggestions.
    const chip = document.createElement('button'); chip.className = 'lg-chip'; chip.type = 'button'; chip.tabIndex = -1;
    const acEl = document.createElement('div'); acEl.className = 'lg-ac'; acEl.setAttribute('role', 'listbox');
    host.querySelector('.lg-text').append(chip, acEl);
    const zPath = crumbs.querySelector('.zc-path'), zOut = crumbs.querySelector('.zc-out'), zTitle = crumbs.querySelector('.zc-title'), zAns = crumbs.querySelector('.zc-ans');
    zTitle.setAttribute('contenteditable', 'plaintext-only');
    if (!zTitle.isContentEditable) zTitle.setAttribute('contenteditable', 'true');
    const ce = host.querySelector('.lg-mirror'), gut = host.querySelector('.lg-gut');
    const ans = host.querySelector('.lg-ans'), bands = host.querySelector('.lg-bands'), textEl = host.querySelector('.lg-text'), caretEl = host.querySelector('.lg-caret');
    let shown = [], lastAns = '', lastBands = '', lastGut = '', lastPath = '', lastTitle = '', lastSum = '', caret = -1, sig = '', hoverLine = -1;
    let prevDone = null; const glow = new Map();
    const doc = () => docById(ed.docId);
    // The main window's page shows only what a search found (searchOnly); other editors show the page as it is.
    // Hiding done lines leaves a line that has just been checked for a moment, then settles it away (doneSettle).
    const project = (d) => {
      const hide = hideDoneLines(d), v = projectView(d, opts.find ? searchOnly(d) : null, hide);
      clearTimeout(doneT); if (hide && hide.wait) doneT = setTimeout(doneSettle, hide.wait + 30);
      return v;
    };
    let doneT = 0;
    // Not mid-word: while you're typing (or composing), the line waits until you pause.
    function doneSettle() {
      const d = doc(); if (!d || !ed.view) return;
      if (composing || (focused() && Date.now() - lastAt < 1200 && (lastKind === 'type' || lastKind === 'del'))) { doneT = setTimeout(doneSettle, 600); return; }
      ed.reproject(focused()); paint();
    }
    let filterSig = '', hideSig = !!S.settings.hideDone;
    const rawLine = (view, f) => view.full.split('\n')[f] || '';

    // ─── The model: the view's text and selection. `domVal` is the text the DOM shows; until a paint catches up,
    // the DOM is never read and the selection is written once it has (selDirty). ───
    let val = '', s0 = 0, s1 = 0, back = false, starts = null, domVal = null, selDirty = false, composing = false, wantScroll = false;
    function lineStarts() { if (!starts) { starts = [0]; for (let i = val.indexOf('\n'); i >= 0; i = val.indexOf('\n', i + 1)) starts.push(i + 1); } return starts; }
    const lineOf = (pos) => { const s = lineStarts(); let lo = 0, hi = s.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (s[m] <= pos) lo = m; else hi = m - 1; } return lo; };
    const lineStart = (k) => { const s = lineStarts(); return k < s.length ? s[k] : val.length; };
    const lineEnd = (k) => { const s = lineStarts(); return k + 1 < s.length ? s[k + 1] - 1 : val.length; };
    const leadAt = (k) => { const a = lineStart(k), e = lineEnd(k); let n = 0; while (a + n < e && (val[a + n] === '\t' || val[a + n] === ' ')) n++; return n; };
    const focused = () => document.activeElement === ce;
    // The few places that think in textarea terms (selected lines, Tab after a name, suggestions) read the model through this.
    const ta = { get value() { return val; }, get selectionStart() { return s0; }, get selectionEnd() { return s1; }, setSelectionRange(a, b) { setSel(a, b); } };
    function setVal(v) { if (v !== val) { val = v; starts = null; } s0 = Math.min(s0, v.length); s1 = Math.min(s1, v.length); }
    // A caret can't sit inside indentation (there are no characters there to sit between): it goes to where the text starts.
    const clampLead = (p) => { const k = lineOf(p), t = lineStart(k) + leadAt(k); return p < t ? t : p; };
    function setSel(a, b = a, bk = false) {
      a = clampLead(Math.max(0, Math.min(val.length, a))); b = clampLead(Math.max(0, Math.min(val.length, b)));
      if (a > b) { [a, b] = [b, a]; bk = !bk; }
      s0 = a; s1 = b; back = bk && a !== b;
      if (domVal === val && focused() && !composing) writeSel();
      else { selDirty = true; if (domVal !== val) requestAnimationFrame(() => { if (domVal !== val && ed.view) paint(); }); }
      scheduleCaret();
    }
    function domPoint(p) {
      const k = lineOf(p), el = ce.children[k]; if (!el) return [ce, 0];
      const o = p - lineStart(k) - leadAt(k); if (o <= 0) return [el, 0];
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, seen = 0, last = null;
      while ((n = w.nextNode())) { if (o <= seen + n.data.length) return [n, o - seen]; seen += n.data.length; last = n; }
      return last ? [last, last.data.length] : [el, 0];
    }
    function modelPoint(node, off) {
      if (!node || !ce.contains(node)) return null;
      if (node === ce) { const n = ce.children.length; return !n ? 0 : off >= n ? val.length : lineStart(off) + leadAt(off); }
      let el = node; while (el.parentNode !== ce) el = el.parentNode;
      const k = Array.prototype.indexOf.call(ce.children, el), r = document.createRange();
      r.setStart(el, 0); r.setEnd(node, off);
      return Math.min(lineEnd(k), lineStart(k) + leadAt(k) + r.toString().length);
    }
    function writeSel() {
      selDirty = false; reveal(); // open the link first, so the caret isn't put inside text that isn't shown
      const [an, ao] = domPoint(back ? s1 : s0), [fn, fo] = domPoint(back ? s0 : s1), s = getSelection();
      if (s.rangeCount && s.anchorNode === an && s.anchorOffset === ao && s.focusNode === fn && s.focusOffset === fo) return;
      s.setBaseAndExtent(an, ao, fn, fo);
    }
    function readSel() {
      if (domVal !== val || selDirty || composing) return false;
      const s = getSelection(); if (!s.rangeCount || !ce.contains(s.anchorNode) || !ce.contains(s.focusNode)) return false;
      const a = modelPoint(s.anchorNode, s.anchorOffset), f = modelPoint(s.focusNode, s.focusOffset);
      s0 = Math.min(a, f); s1 = Math.max(a, f); back = f < a;
      return true;
    }
    // A link shows as its label; its brackets (and a web link's address) come back while the caret is in it.
    // Only a class changes, so the text nodes, and the caret in them, stay put.
    // Markdown marks work the same way (.md-tok): every token the caret touches on its line opens, nested ones included.
    let openEls = [];
    function reveal() {
      const els = [];
      if (focused() && domVal === val && !composing) {
        const p = back ? s0 : s1, k = lineOf(p), c = p - lineStart(k) - leadAt(k), line = ce.children[k];
        const toks = line ? line.querySelectorAll('.md-tok, .hl-wiki, .hl-mdl') : [];
        if (toks.length) {
          const r = document.createRange();
          toks.forEach((el) => { r.setStart(line, 0); r.setEndBefore(el); const a = r.toString().length; if (c >= a && c <= a + el.textContent.length) els.push(el); });
        }
      }
      if (els.length === openEls.length && els.every((x, i) => x === openEls[i])) return;
      openEls.forEach((x) => x.classList.remove('open'));
      openEls = els; els.forEach((x) => x.classList.add('open'));
    }

    const ed = {
      ta: ce, docId: null, view: null, lastFull: null,
      // The page line the caret is on (⌥⌘↵ starts it), or -1 when the page isn't focused.
      caretLine() { if (!focused() || !ed.view || ed.view.empty) return -1; const f = ed.view.vis[caretLine()]; return f == null ? -1 : f; },
      refresh() {
        const d = getDoc(); if (!d) return;
        // Hiding done lines also depends on logged pomodoros (a branch with nothing left open is done).
        const s = `${d.text}\u0000${d.zoom || ''}\u0000${JSON.stringify(d.folded || {})}${S.settings.hideDone ? `\u0000${JSON.stringify(d.progress || {})}\u0000${(doneShown.get(d.id) || new Set()).size}` : ''}`;
        if (d.id !== ed.docId) { ed.docId = d.id; prevDone = null; undoS = []; redoS = []; if (opts.find) filterSig = searchSig(); ed.reproject(false); }
        else {
          // The page changed in this window but not by typing (split, +, a dot): ⌘Z can take that back too.
          // A change from outside (the other view, another app) starts the history afresh instead.
          if (seenOutside !== outsideEdits) { seenOutside = outsideEdits; undoS = []; redoS = []; lastKind = ''; }
          else if (ed.lastFull != null && d.text !== ed.lastFull) { undoS.push({ text: ed.lastFull, sel: selPage() }); redoS = []; lastKind = ''; }
          // A new search (or closing it) re-filters the page even while you're in it; typing never does, so a line
          // you're editing doesn't vanish the moment it stops matching.
          const fs = opts.find ? searchSig() : '';
          // So does turning Hide done on or off (here, or in the other window).
          if (fs !== filterSig || !!S.settings.hideDone !== hideSig) { filterSig = fs; hideSig = !!S.settings.hideDone; ed.reproject(focused()); }
          else if (focused() ? d.text !== ed.lastFull : s !== sig) ed.reproject(focused());
        }
        sig = s;
        ce.dataset.ph = ed.view.root >= 0 && ed.view.empty ? COPY[d.kind].zoomPlaceholder : COPY[d.kind].placeholder;
        paint();
      },
      // Show the page again from scratch (after a fold, zoom or an edit made elsewhere), keeping the caret on its line.
      reproject(keepCaret = focused()) {
        const d = doc(); if (!d) return;
        let at = null;
        if (keepCaret && ed.view && !ed.view.empty) {
          readSel();
          const k = lineOf(s0), f = ed.view.vis[k];
          at = { f, col: toPageCol(rawLine(ed.view, f), ed.view.base, s0 - lineStart(k)) };
        }
        ed.view = project(d); ed.lastFull = d.text;
        setVal(ed.view.lines.join('\n'));
        if (at) placeCaret(at.f, at.col);
        sig = '';
      },
      focusEnd() { ce.focus({ preventScroll: true }); wantScroll = true; setSel(val.length); },
      focusLine(f, col) { ce.focus({ preventScroll: true }); wantScroll = true; placeCaret(f, col == null ? Infinity : col); },
      // The selection in page terms (page line + column), and back: search remembers where you were and lands on a match.
      selection() { if (focused()) readSel(); return selPage(); },
      focusSel(sel) {
        if (!ed.view || ed.view.empty || !sel) return ed.focusEnd();
        ce.focus({ preventScroll: true }); wantScroll = true;
        setSel(posOf(sel.f0, sel.c0), sel.f1 == null ? posOf(sel.f0, sel.c0) : posOf(sel.f1, sel.c1), sel.back);
      },
      // Brings page line f into view without taking the focus. False when it isn't in the view (folded, or outside the zoom).
      showLine(f) {
        const k = ed.view && !ed.view.empty ? ed.view.vis.indexOf(f) : -1, el = k >= 0 && ce.children[k];
        if (!el) return false;
        const b = el.getBoundingClientRect(), dock = ($('#dock') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height;
        if (b.top < 120 || b.bottom > innerHeight - dock - 12) el.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
        return true;
      },
      layout() { if (ed.view) paint(); },
      // A line you arrived at (from a link, a tag or a backlink) glows once.
      flash(f) {
        const d = doc(), l = d && parseLines(d.text, d.kind)[f]; if (!l) return;
        glow.set(l.key, Date.now() + 1700); paint(); setTimeout(paint, 1750);
      },
      animate(dir) {
        if (host.offsetParent === null) return; // hidden (e.g. the drawer while closed)
        [host, crumbs].forEach((el) => { el.classList.remove('z-in', 'z-out'); void el.offsetWidth; el.classList.add('z-' + dir); });
      },
      // tests/editor.html reads the model through this.
      model: () => (readSel(), { value: val, start: s0, end: s1, back }),
      select: (a, b = a) => setSel(a, b),
    };
    [host, crumbs].forEach((el) => el.addEventListener('animationend', (e) => { if (e.target === el) el.classList.remove('z-in', 'z-out'); }));
    // The view position of page line f (or the nearest visible line above it) at a page column.
    function posOf(f, col) {
      const v = ed.view; let k = 0; v.vis.forEach((x, i) => { if (x <= f) k = i; });
      const len = (v.lines[k] || '').length;
      return lineStart(k) + Math.max(0, Math.min(len, v.vis[k] === f ? toViewCol(rawLine(v, f), v.base, col) : len));
    }
    const placeCaret = (f, col) => setSel(posOf(f, col));

    function paint() {
      const d = doc(); if (!d || !ed.view) return;
      const v = ed.view, L = parseLines(d.text, d.kind), marks = lineMarks(d), est = budgetMarks(d, L), now = Date.now();
      // A branch that just finished glows once.
      const doneNow = new Set(L.filter((l) => l.type === 'group' && /ln-done/.test(marks[l.line] || '')).map((l) => l.key));
      if (prevDone) doneNow.forEach((k) => { if (!prevDone.has(k)) { glow.set(k, now + 1700); setTimeout(paint, 1750); } });
      prevDone = doneNow;
      // Searching this page (the main window's ⌘F) shows only what matches and what it sits under (projectView's
      // `only`); the lines above a match are context, quieter than the match. With nothing found here the page stays,
      // dimmed. Otherwise a tag filter lights its lines.
      const fq = opts.find && find && !find.all ? find.q.trim() : '', hits = fq ? findHits(d, fq) : null;
      const hitSet = hits && hits.length ? new Set(hits.map((l) => l.line)) : null, terms = hitSet ? findTerms(fq) : null;
      const tagLit = !fq && tagFilter && tagFilter.docId === d.id ? litLines(L, tagFilter.tag) : null;
      const lit = fq ? (!hitSet ? new Set() : v.only ? null : litFrom(L, hits)) : tagLit;
      // While composing the browser owns the DOM; the line is read back when it's done.
      let touched = false;
      if (!composing) {
        const ls = val.split('\n');
        touched = patchMirror(ls.map((raw, k) => {
          const f = v.empty ? -1 : v.vis[k], n = raw.match(LEAD_RE)[0].length, hit = hitSet && hitSet.has(f);
          const lc = f >= 0 && L[f] && L[f].type === 'code' ? L[f] : null, html = lc ? codeHTML(raw.slice(n), lc) : hlLine(raw.slice(n), d.kind, est[f]);
          return [`ln ${lc ? `ln-code ln-code-${lc.fence} ` : ''}${(f >= 0 && marks[f]) || ''}${lit && !lit.has(f) ? ' ln-dim' : ''}${hit ? ` ln-hit${f === find.cur ? ' ln-cur' : ''}` : v.only ? ' ln-ctx' : ''}`,
            (hit ? markHTML(html, hitRanges(raw.slice(n), terms)) : html) || '<br>', n];
        }));
        domVal = val;
        if (focused() && (touched || selDirty)) writeSel(); else reveal();
      }
      renderFilter(d, L, tagLit);
      const dk = v.hidden ? `${v.hidden}` : '';
      if (doneBar._k !== dk) {
        doneBar._k = dk; doneBar.classList.toggle('on', !!dk);
        doneBar.innerHTML = dk ? `<span>${v.hidden} done, hidden</span><button type="button" class="link-btn" title="Show done lines  ⇧⌘H">Show</button>` : '';
      }
      host.classList.toggle('empty', !val);
      // An outlined page (anything nested) gets bullets on every line, and room on the left for them.
      host.classList.toggle('outlined', !v.empty && v.vis.some((f) => L[f] && L[f].kids && L[f].type !== 'code'));
      layoutAnswers(d, L);
      renderCrumbs(d, L);
      placeGrip();
      scheduleCaret();
    }
    // Rewrites only the lines that changed ([class, html, indent] each), so a keystroke lays out one line, not the page.
    // Says whether any line's text was rewritten (which loses the DOM selection).
    function patchMirror(rows) {
      const old = shown, els = ce.children, div = ([c, h, n]) => `<div class="${c}" style="--n:${n}">${h}</div>`;
      shown = rows;
      if (els.length !== old.length) { ce.innerHTML = rows.map(div).join(''); return true; }
      if (rows.length === old.length) {
        let touched = false;
        rows.forEach(([c, h, n], k) => {
          const o = old[k];
          if (c !== o[0]) els[k].className = c;
          if (n !== o[2]) els[k].style.setProperty('--n', n);
          if (h !== o[1]) { els[k].innerHTML = h; touched = true; }
        });
        return touched;
      }
      // Lines added or removed: replace the middle, between what's unchanged above and below.
      const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
      let p = 0; while (p < old.length && p < rows.length && same(old[p], rows[p])) p++;
      let q = 0; while (q < old.length - p && q < rows.length - p && same(old[old.length - 1 - q], rows[rows.length - 1 - q])) q++;
      for (let k = old.length - q - 1; k >= p; k--) els[k].remove();
      const html = rows.slice(p, rows.length - q).map(div).join('');
      if (html) (els[p] ? els[p].insertAdjacentHTML('beforebegin', html) : ce.insertAdjacentHTML('beforeend', html));
      return true;
    }
    function layoutAnswers(d, L) {
      const v = ed.view, rows = ledgerRows(d), lines = ce.children, folded = d.folded || {};
      const outlined = host.classList.contains('outlined');
      // A line's text starts after its indentation, which is padding of a fixed width per level (0.8em a column).
      const col = parseFloat(getComputedStyle(ce).fontSize) * 0.8;
      let a = '', b = '', g = '';
      for (let k = 0; k < lines.length; k++) {
        const el = lines[k], f = v.empty ? -1 : v.vis[k], r = rows[f], top = el.offsetTop, l = L[f];
        if (r && r.html) a += `<div class="ans-row ${r.cls || ''}${v.only && el.classList.contains('ln-ctx') ? ' ans-ctx' : ''}" data-i="${k}" style="top:${top}px">${r.html}</div>`;
        if (r && r.band) b += `<div class="band ${r.band}" data-live="band" style="top:${top}px;height:${el.offsetHeight}px"></div>`;
        else if (l && glow.get(l.key) > Date.now()) b += `<div class="band glow" style="top:${top}px;height:${el.offsetHeight}px"></div>`;
        // Nested lines get a bullet where their text starts. Parents get one too, even at the top, since clicking
        // it opens them; top-level lines with nothing under them stay bare.
        // A code block: a quiet panel behind it, and Copy on its first line.
        if (l && l.type === 'code' && l.fence === 'open') {
          let m = k; while (m + 1 < v.vis.length && L[v.vis[m + 1]] && L[v.vis[m + 1]].at === l.line) m++;
          const x0 = Math.round((shown[k] ? shown[k][2] : 0) * col), y1 = lines[m].offsetTop + lines[m].offsetHeight;
          const bx = textEl.offsetLeft + 14 + x0 - 8; // .lg-bands starts 14px left of the ledger; the text column starts at offsetLeft
          b += `<div class="lg-codebg" style="top:${top}px;height:${y1 - top}px;left:${bx}px;width:${textEl.offsetWidth - x0 + 12}px"></div>`;
          g += `<button class="lg-copy" data-k="${k}" style="top:${top}px" title="Copy the code" aria-label="Copy the code">Copy</button>`;
        }
        const atTop = l && (l.parent < 0 || l.parent === v.root);
        if (!outlined || !l || l.type === 'blank' || l.type === 'code' || (atTop && (!l.kids || l.type === 'q'))) continue;
        const x = Math.round((shown[k] ? shown[k][2] : 0) * col);
        // A filtered page hides what didn't match: a parent whose children are all hidden reads as folded.
        // So does a parent whose children are all done and hidden.
        const hid = (v.only || v.hidden) && l.kids && !(v.vis[k + 1] > l.line && v.vis[k + 1] <= l.end);
        const shut = !!(l.kids && (v.only ? hid : folded[l.key] || hid)), name = esc(l.title || '');
        g += `<button class="lg-bul ${l.kids ? 'par' : ''} ${shut ? 'shut' : ''}" data-k="${k}" style="top:${top}px;left:${x}px" title="Zoom in  ⌘.  ·  Drag to move" aria-label="Zoom into ${name}"><i></i></button>`;
        if (!l.kids) continue;
        if (!v.only) g += `<button class="lg-fold ${shut ? 'shut' : ''}" data-k="${k}" style="top:${top}px;left:${x}px" title="${shut ? 'Unfold' : 'Fold'}" aria-label="${shut ? 'Unfold' : 'Fold'} ${name}" aria-expanded="${!shut}"><svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5l3 3 3-3"/></svg></button>`;
        if (!shut) {
          let m = k; while (m + 1 < v.vis.length && v.vis[m + 1] <= l.end) m++;
          if (m > k) { const y0 = top + el.offsetHeight, y1 = lines[m].offsetTop + lines[m].offsetHeight; g += `<span class="lg-guide" style="top:${y0}px;height:${y1 - y0}px;left:${x}px"></span>`; }
        }
      }
      if (a !== lastAns) {
        // An answer focused from the keyboard (⌘T) keeps the focus when the column is redrawn under it.
        const fo = ans.contains(document.activeElement) && document.activeElement.dataset.aq ? document.activeElement : null;
        ans.innerHTML = a; lastAns = a; mark(ans, 'caret', caretRow());
        if (fo) { const n = ans.querySelector(`.aq-b[data-aq="${fo.dataset.aq}"][data-key="${CSS.escape(fo.dataset.key)}"]`) || ans.querySelector(`.aq[data-key="${CSS.escape(fo.dataset.key)}"] .aq-b`); if (n) n.focus({ preventScroll: true }); }
      }
      if (b !== lastBands) { bands.innerHTML = b; lastBands = b; }
      if (g !== lastGut) { gut.innerHTML = g; lastGut = g; mark(gut, 'hov', hoverFold()); }
      renderTick();
    }
    // Breadcrumbs and the zoomed branch's name, above the page. The name is left alone while you edit it.
    function renderCrumbs(d, L) {
      const v = ed.view, on = v.root >= 0;
      crumbs.classList.toggle('on', on);
      if (!on) return;
      const root = L[v.root], chain = [];
      for (let a = root.parent; a >= 0; a = L[a].parent) chain.unshift(L[a]);
      const path = `<button class="zc" data-zoom="" title="Whole page">${esc(docName(d))}</button>${chain.map((x) => `<span class="zc-sep">›</span><button class="zc" data-zoom="${esc(x.key)}">${esc(x.title)}</button>`).join('')}`;
      if (path !== lastPath) { zPath.innerHTML = path; lastPath = path; }
      zOut.dataset.zoom = root.parent >= 0 ? L[root.parent].key : '';
      if (document.activeElement !== zTitle) {
        const t = hlLine(d.text.split('\n')[v.root].trim(), d.kind, budgetMarks(d, L)[v.root]);
        if (t !== lastTitle) { zTitle.innerHTML = t; lastTitle = t; }
      }
      const s = zoomSummary(d, L, v.root);
      if (s !== lastSum) { zAns.innerHTML = s; lastSum = s; }
    }
    function caretLine() { return lineOf(s1); }
    // The answer on the caret's line stands out; so does the fold chevron on the line under the pointer.
    function mark(box, cls, sel) {
      const was = box.querySelector('.' + cls); if (was) was.classList.remove(cls);
      const el = sel && box.querySelector(sel); if (el) el.classList.add(cls);
    }
    const caretRow = () => caret >= 0 && `.ans-row[data-i="${caret}"]`, hoverFold = () => hoverLine >= 0 && `.lg-fold[data-k="${hoverLine}"]`;
    function markCaret() {
      const c = focused() ? caretLine() : -1;
      if (c !== caret) { caret = c; mark(ans, 'caret', caretRow()); }
    }

    // ─── The caret: drawn from the page, as tall as the letters (not the 36px line), with a calm blink that waits while you type ───
    let caretRaf = 0, blinkT = 0, caretAt = '';
    function drawCaret() {
      caretRaf = 0;
      const on = focused() && document.hasFocus() && s0 === s1 && !composing && !!ed.view && domVal === val;
      const k = on ? lineOf(s0) : -1, el = on ? ce.children[k] : null;
      const box = el && charBox(el, s0 - lineStart(k) - leadAt(k), textEl.getBoundingClientRect());
      host.classList.toggle('caret-on', !!box);
      if (!box) { caretAt = ''; return; }
      const dpr = window.devicePixelRatio || 1, snap = (n) => Math.round(n * dpr) / dpr;
      // Block, hollow and underline cover the character after the caret (Rex/Ghostty's default is a block);
      // the block shows that character in the background colour. The bar sits before it, trimmed to the letters.
      const style = CARETS.includes(S.settings.caret) ? S.settings.caret : 'block', bar = style === 'bar';
      const glyph = style === 'block' ? box.ch : '';
      const h = snap(bar ? box.h * 0.84 : box.h), x = snap(bar ? box.x - 1 : box.x), y = snap(box.y + (box.h - h) / 2);
      const w = bar ? 2 : snap(box.end || !box.w ? emW() : box.w), at = `${style}|${x}|${y}|${h}|${w}|${glyph}`;
      if (at !== caretAt) {
        caretAt = at;
        caretEl.className = `lg-caret c-${style}${caretEl.classList.contains('blink') ? ' blink' : ''}`;
        caretEl.textContent = glyph;
        Object.assign(caretEl.style, { transform: `translate(${x}px, ${y}px)`, height: `${h}px`, width: `${w}px`, lineHeight: `${h}px` });
        wake();
      }
      // An edit we made (the browser didn't) keeps the caret on screen.
      if (wantScroll) { wantScroll = false; caretEl.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }
    // The width of one character where there's none to measure (line ends): a digit in the page's font.
    let emCache = '';
    function emW() {
      const k = getComputedStyle(textEl).font; if (emCache.startsWith(k + '|')) return +emCache.slice(k.length + 1);
      const c = document.createElement('canvas').getContext('2d'); c.font = k; const w = c.measureText('0').width || 9;
      emCache = k + '|' + w; return w;
    }
    // Solid while you type or move, blinking once you pause.
    function wake() { caretEl.classList.remove('blink'); clearTimeout(blinkT); blinkT = setTimeout(() => caretEl.classList.add('blink'), 550); }
    const scheduleCaret = () => { if (!caretRaf) caretRaf = requestAnimationFrame(drawCaret); };
    ['focus', 'blur', 'mouseup', 'keyup'].forEach((ev) => ce.addEventListener(ev, scheduleCaret));
    ce.addEventListener('mousedown', () => requestAnimationFrame(scheduleCaret));
    document.addEventListener('selectionchange', () => {
      if (!focused()) return;
      if (readSel()) { reveal(); markCaret(); }
      scheduleCaret();
    });
    window.addEventListener('focus', scheduleCaret); window.addEventListener('blur', scheduleCaret);

    // ─── Editing: every change goes through replace() (or setPage() for a whole new page), with our own undo ───
    // Typing in a row is one undo step (until you pause or move); each structural edit is its own step.
    let undoS = [], redoS = [], lastKind = '', lastAt = 0, lastEnd = -1, seenOutside = 0;
    const selPage = () => {
      const v = ed.view; if (!v || v.empty) return { f0: 0, c0: 0 };
      const a = lineOf(s0), b = lineOf(s1), col = (k, p) => toPageCol(rawLine(v, v.vis[k]), v.base, p - lineStart(k));
      return { f0: v.vis[a], c0: col(a, s0), f1: v.vis[b], c1: col(b, s1), back };
    };
    function record(kind) {
      const d = doc(); if (!d) return;
      const now = Date.now(), merge = (kind === 'type' || kind === 'del') && kind === lastKind && now - lastAt < 1500 && s0 === s1 && s0 === lastEnd;
      if (!merge) { undoS.push({ text: d.text, sel: selPage() }); if (undoS.length > 500) undoS.shift(); }
      redoS = []; lastKind = kind; lastAt = now;
    }
    function commit(d) {
      const m = mapEdit(ed.view, val.split('\n'));
      ed.view = m.view; ed.lastFull = m.full;
      onDocText(d, m.full);
      ed.lastFull = d.text;
      if (domVal !== val) paint();
      afterEdit();
    }
    function afterEdit() { wantScroll = true; markCaret(); scheduleCaret(); wake(); requestAnimationFrame(() => { updateAc(); updateChip(); }); }
    // Replace view text [a, b) and put the caret after it.
    function replace(a, b, text, kind = 'edit') {
      const d = doc(); if (!d || composing || !ed.view) return;
      record(kind);
      setVal(val.slice(0, a) + text + val.slice(b));
      s0 = s1 = lastEnd = clampLead(a + text.length); back = false; selDirty = true;
      commit(d);
    }
    const insert = (text, kind) => replace(s0, s1, text, kind);
    // Swap in a new full page (a structural edit, or undo), then select page positions.
    function setPage(d, full, sel) {
      carryKeys(d, d.text, full, sel.pairs);
      d.text = full;
      if (sel.unfold) sel.unfold(d);
      ed.view = project(d); ed.lastFull = full;
      setVal(ed.view.lines.join('\n'));
      const p0 = posOf(sel.f0, sel.c0);
      setSel(p0, sel.f1 == null ? p0 : posOf(sel.f1, sel.c1), sel.back);
      lastEnd = s1;
      onDocText(d, full);
      ed.lastFull = d.text;
      if (domVal !== val) paint();
      afterEdit();
    }
    function applyFull(d, full, sel) { record('struct'); setPage(d, full, sel); }
    function undo(redo) {
      const d = doc(), from = redo ? redoS : undoS, to = redo ? undoS : redoS, s = from.pop(); if (!d || !s) return;
      to.push({ text: d.text, sel: selPage() }); lastKind = '';
      closeAc(); setPage(d, s.text, s.sel);
    }
    const prevPos = (p) => { if (p <= 0) return 0; const c = val.charCodeAt(p - 1); return c >= 0xdc00 && c <= 0xdfff && p > 1 ? p - 2 : p - 1; };
    const nextPos = (p) => { if (p >= val.length) return p; const c = val.charCodeAt(p); return c >= 0xd800 && c <= 0xdbff ? p + 2 : p + 1; };

    // The browser asks before every change; we make it on the model instead.
    ce.addEventListener('beforeinput', (e) => {
      const t = e.inputType;
      if (composing || e.isComposing || /Composition/.test(t)) return; // the browser types while composing (compositionend reads it back)
      e.preventDefault();
      if (domVal !== val || !ed.view) return;
      readSel();
      const target = () => {
        const r = e.getTargetRanges && e.getTargetRanges()[0]; if (!r) return null;
        const a = modelPoint(r.startContainer, r.startOffset), b = modelPoint(r.endContainer, r.endOffset);
        return a == null || b == null ? null : [Math.min(a, b), Math.max(a, b)];
      };
      if (t === 'insertText' || t === 'insertReplacementText') {
        const data = e.data != null ? e.data : e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
        if (!data) return;
        if (/[\r\n]/.test(data)) return pasteText(data);
        const r = t === 'insertReplacementText' && target();
        return r ? replace(r[0], r[1], data) : insert(data, 'type');
      }
      if (t === 'insertParagraph' || t === 'insertLineBreak') return enterKey();
      if (t === 'historyUndo' || t === 'historyRedo') return undo(t === 'historyRedo');
      if (t.startsWith('delete') && t !== 'deleteByDrag' && t !== 'deleteByCut') {
        let r = target();
        if (!r || r[0] === r[1]) r = s0 !== s1 ? [s0, s1] : /Backward/.test(t) ? [prevPos(s0), s0] : [s0, nextPos(s0)];
        if (r[0] !== r[1]) replace(r[0], r[1], '', 'del');
      }
      // Pasting has its own event; dropping and formatting don't apply to a plain-text page.
    });
    // IME and dictation: the browser edits the line itself; when it's done, the line is read back into the model.
    let compK = -1;
    ce.addEventListener('compositionstart', () => {
      readSel(); record('ime'); lastKind = 'ime';
      composing = true; compK = lineOf(s1); host.classList.add('composing'); closeAc(); drawCaret();
    });
    ce.addEventListener('compositionend', () => setTimeout(endComposition, 0));
    function endComposition() {
      if (!composing) return;
      composing = false; host.classList.remove('composing');
      const d = doc(), el = ce.children[compK]; if (!d || !el) return;
      const s = getSelection(), body = el.textContent.replace(/ /g, ' ').replace(/\n/g, '');
      let off = body.length;
      if (s.rangeCount && el.contains(s.focusNode)) { const r = document.createRange(); r.setStart(el, 0); r.setEnd(s.focusNode, s.focusOffset); off = Math.min(body.length, r.toString().length); }
      const a = lineStart(compK) + leadAt(compK);
      shown[compK] = ['', '', -1]; domVal = null; // the browser changed this line: draw it again
      setVal(val.slice(0, a) + body + val.slice(lineEnd(compK)));
      s0 = s1 = lastEnd = a + off; back = false; selDirty = true;
      commit(d);
    }

    // The clipboard gets the page's two-space indentation; pasted indentation becomes the view's tabs. Plain text only.
    const inLead = (s, i) => { for (let j = i - 1; j >= 0 && s[j] !== '\n'; j--) if (s[j] !== ' ' && s[j] !== '\t') return false; return true; };
    // A selection that ends where a line's text starts (⇧↓ from a line start) doesn't take that line's indentation along.
    const selText = () => { let s = ''; for (let i = s0; i < s1; i++) s += val[i] === '\t' && inLead(val, i) ? ' ' : val[i]; return s.replace(/\n +$/, '\n'); };
    function pasteText(t) {
      const first = inLead(val, s0);
      insert(t.replace(/\r\n?/g, '\n').split('\n').map((line, i) => (i || first ? toView(line) : line)).join('\n'), 'paste');
    }
    ce.addEventListener('copy', (e) => { readSel(); if (s0 === s1 || !e.clipboardData) return; e.preventDefault(); clipFrom(e, selText(), doc()); });
    ce.addEventListener('cut', (e) => { readSel(); if (s0 === s1 || !e.clipboardData) return; e.preventDefault(); clipFrom(e, selText(), doc()); replace(s0, s1, '', 'cut'); });
    ce.addEventListener('paste', (e) => { e.preventDefault(); readSel(); const t = e.clipboardData && e.clipboardData.getData('text/plain'); if (t) pasteText(clipInto(e, t, doc())); });

    ce.addEventListener('blur', () => {
      reveal();
      if (S.run && S.run.docId === ed.docId) flushRunSync();
      // Once you stop typing, the view settles (e.g. a line typed under a folded parent folds away).
      setTimeout(() => { if (!focused() && doc()) { sig = ''; ed.refresh(); } }, 0);
    });
    ['keyup', 'click', 'focus', 'blur'].forEach((ev) => ce.addEventListener(ev, markCaret));

    // ─── Structural edits: computed on the full page, then swapped in (setPage) as one undo step ───
    function selLines() {
      const a = lineOf(s0); let e = s1;
      if (e > s0 && val[e - 1] === '\n') e--;
      return [a, lineOf(e)];
    }
    const selFull = () => {
      const v = ed.view, a = lineOf(s0), b = lineOf(s1);
      return { fa: v.vis[a], ca: toPageCol(rawLine(v, v.vis[a]), v.base, s0 - lineStart(a)), fb: v.vis[b], cb: toPageCol(rawLine(v, v.vis[b]), v.base, s1 - lineStart(b)) };
    };
    // Tab / ⇧Tab: the line and everything under it.
    function indentOp(dir, stripSep) {
      const d = doc(), v = ed.view; if (!d || v.empty) return;
      const raws = d.text.split('\n'), L = parseLines(d.text, d.kind), [a, b] = selLines(), sf = selFull();
      const shift = new Map(), tops = [];
      if (stripSep) raws[v.vis[a]] = raws[v.vis[a]].replace(/\s*[-–—:]\s*$/, '');
      for (let k = a; k <= b; k++) {
        const f = v.vis[k], l = L[f];
        if (l.type === 'blank' || shift.has(f)) continue;
        const amt = dir > 0 ? 2 : Math.min(2, l.ind - v.base);
        if (amt <= 0) continue;
        tops.push(f);
        for (let j = f; j <= l.end; j++) { if (shift.has(j)) continue; shift.set(j, dir > 0 ? 2 : -amt); if (raws[j].trim()) raws[j] = dir > 0 ? '  ' + raws[j] : dedent(raws[j], amt); }
      }
      if (!tops.length && !stripSep) return;
      const full = raws.join('\n'), cut = (f, c) => c + (shift.get(f) || 0);
      applyFull(d, full, {
        f0: sf.fa, c0: stripSep ? Infinity : cut(sf.fa, sf.ca), f1: sf.fb, c1: stripSep ? Infinity : cut(sf.fb, sf.cb), back,
        // Indenting under a folded line opens it, so the line doesn't vanish.
        unfold: (dd) => { const L2 = parseLines(dd.text, dd.kind); tops.forEach((f) => { const p = L2[f].parent; if (p >= 0 && dd.folded) delete dd.folded[L2[p].key]; }); },
      });
    }
    // ⌥⇧↑ / ⌥⇧↓: move the line with its children past the sibling above or below.
    // Past a sibling, or out of / into the neighbouring branch at the edges (moveBlock).
    function moveOp(dir) {
      const d = doc(), v = ed.view; if (!d || v.empty) return;
      const [a] = selLines(), f = v.vis[a], sf = selFull(), L = parseLines(d.text, d.kind);
      const m = moveBlock(d.text, d.kind, f, dir, v.from, v.to); if (!m) return;
      const off = m.at - f, inBlock = (x) => x >= f && x <= L[f].end;
      applyFull(d, m.text, {
        f0: sf.fa + off, c0: sf.ca + m.shift, f1: inBlock(sf.fb) ? sf.fb + off : sf.fa + off, c1: (inBlock(sf.fb) ? sf.cb : sf.ca) + m.shift, back,
        pairs: m.order.map((o, n) => [o, n]),
        unfold: (dd) => { if (m.unfold && dd.folded) delete dd.folded[m.unfold]; },
      });
    }
    // ⌘⇧↵: check off / uncheck.
    function checkOp() {
      const d = doc(), v = ed.view; if (!d || v.empty) return;
      const [a, b] = selLines(), sf = selFull(), fs = [];
      for (let k = a; k <= b; k++) fs.push(v.vis[k]);
      const m = toggleChecks(d.text, d.kind, fs); if (!m) return;
      applyFull(d, m.text, { f0: sf.fa, c0: sf.ca + (m.delta.get(sf.fa) || 0), f1: sf.fb, c1: sf.cb + (m.delta.get(sf.fb) || 0), back });
    }
    function tabKey(alt) {
      const v = val, st = s0, en = s1;
      const ls = v.lastIndexOf('\n', st - 1) + 1; let le = v.indexOf('\n', st); if (le < 0) le = v.length;
      const line = v.slice(ls, le), atEnd = st === en && !v.slice(st, le).trim();
      if (!alt && st === en && !line.trim()) return insert('\t\t', 'struct'); // one level: two columns, shown as tabs
      if (!alt && atEnd && /\S\s+[-–—:]\s*$/.test(line) && !taskMatch(line.replace(BULLET_RE, '').trim())) return indentOp(1, true);
      // Tab after a name inserts " - " (the fastest way to type "Task - 20").
      if (!alt && atEnd && !/[-–—:]\s*$/.test(line) && !taskMatch(line.replace(BULLET_RE, '').trim())) return insert(line.endsWith(' ') ? '- ' : ' - ', 'struct');
      indentOp(1);
    }
    function enterKey() {
      const v = val, st = s0, en = s1;
      const ls = v.lastIndexOf('\n', st - 1) + 1; let le = v.indexOf('\n', st); if (le < 0) le = v.length;
      const line = v.slice(ls, le), lead = line.match(/^[ \t]*/)[0];
      // Enter on an empty indented line steps it out a level.
      if (st === en && !line.trim() && lead) return replace(ls, ls + lead.length, lead.slice(2), 'struct'); // each leading character is one column
      // Caret before the text: open a sibling above, and keep the caret on the text.
      if (st === en && st <= ls + lead.length && line.trim()) { replace(ls, ls, lead + '\n', 'struct'); return setSel(ls + lead.length * 2 + 1); }
      let nl = lead;
      const atEnd = st === en && !v.slice(st, le).trim(), k = lineOf(st), d = doc();
      if (atEnd && d && !ed.view.empty) {
        const L = parseLines(d.text, d.kind), l = L[ed.view.vis[k]];
        // On a parent with its children showing, the new line is its first child.
        if (l && l.kids && !(d.folded || {})[l.key] && ed.view.lines[k + 1] != null && ed.view.vis[k + 1] <= l.end) nl = ed.view.lines[k + 1].match(/^[ \t]*/)[0];
        else if (l && l.kids && !(d.folded || {})[l.key] && ed.view.hidden) nl = lead + '\t\t'; // its children are all done and hidden
      }
      // Markdown lists carry on: `- ` and `* `, `- [ ] ` (unticked), `1. ` → `2. `. Enter on an empty item drops its mark.
      // In a code block nothing carries on but the indentation.
      const body = line.slice(lead.length), pl = d && !ed.view.empty ? parseLines(d.text, d.kind)[ed.view.vis[k]] : null, inCode = !!pl && pl.type === 'code';
      if (!inCode && st === en && st === le && /^(?:[-*+•]\s+(?:\[[ xX]\]\s*)?|\d+[.)]\s+)$/.test(body)) return replace(ls + lead.length, le, '', 'struct');
      // ``` then Enter opens a code block: the closing fence comes with it, and the caret goes inside.
      const fm = !inCode && st === en && st === le && body.match(/^(`{3,}|~{3,})[^`]*$/);
      if (fm) { replace(st, st, '\n' + lead + '\n' + lead + fm[1], 'struct'); return setSel(st + 1 + lead.length); }
      if (!inCode && nl === lead) {
        const bx = body.match(MD_BOX_RE), bm = body.replace(DONE_RE, '').match(/^([-*+•])\s+\S/), nm = body.match(/^(\d+)([.)])\s+\S/);
        if (bx) nl += body.slice(0, bx[0].indexOf('[')) + '[ ] '; else if (bm) nl += bm[1] + ' '; else if (nm) nl += `${+nm[1] + 1}${nm[2]} `;
      }
      // Splitting before a space starts the new line on the word (a leading space would read as indentation).
      let to = en; while (to < le && (v[to] === ' ' || v[to] === '\t')) to++;
      replace(st, to, '\n' + nl, 'struct');
    }
    // Wrap the selection in a Markdown mark (or take it off again if it's already wrapped). No selection: an empty pair.
    function wrapMd(mk) {
      const a = s0, b = s1, sel = val.slice(a, b), n = mk.length; if (sel.includes('\n')) return;
      if (val.slice(a - n, a) === mk && val.slice(b, b + n) === mk && (mk !== '*' || (val[a - n - 1] !== '*' && val[b + n] !== '*'))) { replace(a - n, b + n, sel, 'struct'); return setSel(a - n, b - n); }
      if (sel.length > 2 * n && sel.startsWith(mk) && sel.endsWith(mk)) { replace(a, b, sel.slice(n, -n), 'struct'); return setSel(a, b - 2 * n); }
      replace(a, b, mk + sel + mk, 'struct'); setSel(a + n, b + n);
    }
    // ⌘K: the selection becomes a link's label, with the caret where the address goes; a selected address becomes the
    // address, with the caret on the label. In a link already, it selects the address so you can paste over it.
    function linkKey() {
      const a = s0, b = s1, sel = val.slice(a, b); if (sel.includes('\n')) return;
      const k = lineOf(a), ls = lineStart(k), line = val.slice(ls, lineEnd(k));
      for (const m of line.matchAll(MDLINK_RE)) {
        const x = ls + m.index; if (a < x || b > x + m[0].length) continue;
        const u = x + m[0].lastIndexOf('(') + 1; return setSel(u, x + m[0].length - 1);
      }
      if (sel && /^(?:https?:\/\/|www\.)\S+$/i.test(sel)) { replace(a, b, `[](${sel})`, 'struct'); return setSel(a + 1); }
      replace(a, b, `[${sel}]()`, 'struct'); setSel(a + sel.length + 3);
    }
    // Backspace at the start of a line's text: an empty line goes (the caret ends up at the end of the line above),
    // an indented line steps out a level first, and a line at the left edge joins the one above.
    function backspaceKey() {
      const k = lineOf(s0), body = lineStart(k) + leadAt(k);
      if (s0 !== body) return false; // inside the text: the browser's own deletion (by character, word or line)
      if (lineEnd(k) === body && k > 0) { replace(lineEnd(k - 1), lineEnd(k), '', 'struct'); return true; }
      // Like Dynalist (owner's call): a non-empty line joins the one above straight away, at any depth.
      if (k > 0) replace(lineEnd(k - 1), body, '', 'struct');
      return true;
    }
    // Delete at the end of a line joins the next one (its indentation goes).
    function deleteKey() {
      const k = lineOf(s0);
      if (s0 !== lineEnd(k) || k + 1 >= lineStarts().length) return false;
      replace(lineEnd(k), lineStart(k + 1) + leadAt(k + 1), '', 'struct');
      return true;
    }
    // ⌘← / Home: to where the words start (after a ✓), then before the ✓. On a wrapped line's later rows, to the
    // start of that row, as everywhere on the Mac; pressed again there, to where the line's words start. ⌘→ / End: the end
    // of the row, then the end of the line.
    const rowY = (k, p) => { const b = charBox(ce.children[k], p - lineStart(k) - leadAt(k), textEl.getBoundingClientRect()); return b ? b.y + b.h / 2 : 0; };
    function lineBoundary(dir, extend) {
      const from = back ? s0 : s1, anchor = back ? s1 : s0, k = lineOf(from), body = lineStart(k) + leadAt(k);
      const dm = val.slice(body, lineEnd(k)).match(DONE_RE), words = body + (dm ? dm[0].length : 0);
      const g = ce.children[k], lh = g ? parseFloat(getComputedStyle(g).lineHeight) || 30 : 30;
      if (dir < 0 && Math.abs(rowY(k, from) - rowY(k, body)) < lh / 2) {
        const to = from > words ? words : body;
        return setSel(extend ? anchor : to, to);
      }
      const s = getSelection(); if (!s.modify) return;
      s.modify(extend ? 'extend' : 'move', dir < 0 ? 'backward' : 'forward', 'lineboundary');
      readSel();
      if ((back ? s0 : s1) === from) { const to = dir < 0 ? words : lineEnd(k); if (to !== from) return setSel(extend ? anchor : to, to); }
      reveal(); scheduleCaret();
    }
    // Zoom into a line: it becomes the page's heading and only what's under it is left. The caret goes to the top.
    function openLine(l) {
      const d = doc(); if (!d || !l || l.type === 'blank') return;
      setZoom(d, l.key);
      ce.focus({ preventScroll: true });
      const e1 = val.indexOf('\n'); setSel(e1 < 0 ? val.length : e1);
      if (crumbs.getBoundingClientRect().top < 60) crumbs.scrollIntoView({ block: 'start' });
    }
    function zoomIn() {
      const d = doc(), v = ed.view; if (!d || v.empty) return;
      openLine(parseLines(d.text, d.kind)[v.vis[lineOf(s1)]]);
    }
    function zoomOut() {
      const d = doc(), v = ed.view; if (!d || v.root < 0) return;
      const L = parseLines(d.text, d.kind), root = L[v.root];
      setZoom(d, root.parent >= 0 ? L[root.parent].key : null);
      ed.focusLine(v.root, Infinity);
    }
    ce.addEventListener('keydown', (e) => {
      if (e.isComposing || composing) return;
      wake(); scheduleCaret();
      readSel();
      if (acOpen() && !e.altKey && /^(Enter|Tab|Escape|ArrowUp|ArrowDown)$/.test(e.key)) return; // the suggestions take these
      const mod = e.metaKey || e.ctrlKey, plain = !mod && !e.altKey && !e.shiftKey;
      if (mod && !e.altKey && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); e.stopPropagation(); return undo(e.shiftKey); }
      // ⌘K link, ⌘B bold, ⌘I italic, ⌘E inline code (docs/PRODUCT.md, "Markdown in the editor").
      if (e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && /^Key[KBIE]$/.test(e.code)) {
        e.preventDefault(); e.stopPropagation();
        return e.code === 'KeyK' ? linkKey() : wrapMd({ KeyB: '**', KeyI: '*', KeyE: '`' }[e.code]);
      }
      if (e.key === 'Tab' && !mod) { e.preventDefault(); return e.shiftKey ? indentOp(-1) : tabKey(e.altKey); }
      if (e.altKey && e.shiftKey && !mod && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); return moveOp(e.key === 'ArrowUp' ? -1 : 1); }
      if (mod && e.shiftKey && e.key === 'Enter') {
        e.preventDefault(); e.stopPropagation();
        // On a line that's asking "done?", this is the answer: checked, with the moment.
        const d = doc(), a = lineOf(s0), f = !ed.view.empty && a === lineOf(s1) ? ed.view.vis[a] : -1, l = d && f >= 0 ? parseLines(d.text, d.kind)[f] : null;
        if (l && isDue(d, l)) return answerLine(d.id, l.key, 'done');
        return checkOp();
      }
      if (mod && e.code === 'Period') { e.preventDefault(); e.stopPropagation(); return e.shiftKey ? zoomOut() : zoomIn(); }
      // ⌘[ goes back up a level in the menu bar panel (⌘] is Finish Block in the Mac menu). In the main window it's Back.
      if (IS_POP && mod && !e.shiftKey && e.key === '[' && ed.view.root >= 0) { e.preventDefault(); e.stopPropagation(); return zoomOut(); }
      if (e.key === 'Enter' && plain) { e.preventDefault(); return enterKey(); }
      if (e.key === 'Backspace' && plain && s0 === s1) { if (backspaceKey()) e.preventDefault(); return; }
      if (e.key === 'Delete' && plain && s0 === s1) { if (deleteKey()) e.preventDefault(); return; }
      if ((e.key === 'Home' && !mod && !e.altKey) || (e.key === 'ArrowLeft' && e.metaKey && !e.altKey && !e.ctrlKey)) { e.preventDefault(); return lineBoundary(-1, e.shiftKey); }
      if ((e.key === 'End' && !mod && !e.altKey) || (e.key === 'ArrowRight' && e.metaKey && !e.altKey && !e.ctrlKey)) { e.preventDefault(); return lineBoundary(1, e.shiftKey); }
      // ↑ on the first row of a zoomed page goes up into its heading.
      if (e.key === 'ArrowUp' && plain && ed.view.root >= 0 && s0 === s1 && lineOf(s0) === 0 && Math.abs(rowY(0, s0) - rowY(0, leadAt(0))) < 4) {
        e.preventDefault(); zTitle.focus(); const r = document.createRange(); r.selectNodeContents(zTitle); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      }
    });
    // A bullet opens its line as a page (Dynalist); the chevron beside a parent's bullet folds it (so does ⌥-click).
    gut.addEventListener('mousedown', (e) => { if (e.target.closest('.lg-bul, .lg-fold, .lg-copy')) e.preventDefault(); });
    // Pressing a button in the answer column mustn't blur the page: the blur re-renders the column,
    // which replaced the button under the pointer before mouseup, so split, dots and play missed the click.
    ans.addEventListener('mousedown', (e) => { if (e.target.closest('button') && focused()) e.preventDefault(); });
    gut.addEventListener('click', (e) => {
      const cp = e.target.closest('.lg-copy');
      if (cp) {
        const d = doc(), raws = d.text.split('\n'), f = ed.view.vis[+cp.dataset.k], L = parseLines(d.text, d.kind), ws = raws[f].match(LEAD_RE)[0];
        const body = []; for (let i = f + 1; i < raws.length && L[i].type === 'code' && L[i].fence === 'body'; i++) body.push(dedent(raws[i], indentOf(ws)));
        copyText(body.join('\n'));
        cp.textContent = 'Copied'; cp.classList.add('done'); setTimeout(() => { if (cp.isConnected) { cp.textContent = 'Copy'; cp.classList.remove('done'); } }, 1400);
        return;
      }
      const b = e.target.closest('.lg-bul, .lg-fold'); if (!b) return;
      const d = doc(), L = parseLines(d.text, d.kind), l = L[ed.view.vis[+b.dataset.k]]; if (!l) return;
      if (b.classList.contains('lg-fold') || e.altKey) { if (l.kids) toggleFold(d, l.key); return; }
      openLine(l);
    });
    // The fold chevron shows while the pointer is on its line.
    const lineAtY = (y) => {
      const o = textEl.getBoundingClientRect(), ls = ce.children;
      for (let k = 0; k < ls.length; k++) { const t = o.top + ls[k].offsetTop; if (y >= t && y < t + ls[k].offsetHeight) return k; }
      return -1;
    };
    const setHov = (k) => { if (k !== hoverLine) { hoverLine = k; mark(gut, 'hov', hoverFold()); placeGrip(); } };
    host.addEventListener('mousemove', (e) => setHov(lineAtY(e.clientY)));
    host.addEventListener('mouseleave', () => setHov(-1));
    crumbs.addEventListener('click', (e) => {
      const z = e.target.closest('[data-zoom]'); if (!z) return;
      const d = doc(), from = ed.view.root;
      setZoom(d, z.dataset.zoom || null);
      if (from >= 0) ed.focusLine(from, Infinity);
    });
    // The heading is the zoomed line itself: editing it edits the page. An empty name isn't written
    // (the line would stop existing); Enter or ↓ goes to the first line under it, Esc back to the page.
    zTitle.addEventListener('input', () => {
      const d = doc(), r = ed.view && ed.view.root; if (!d || r == null || r < 0) return;
      const t = zTitle.textContent.replace(/\s+/g, ' ').trim(); if (!t) return;
      const raws = d.text.split('\n'), lead = raws[r].match(LEAD_RE)[0];
      if (raws[r] === lead + t) return;
      raws[r] = lead + t;
      onDocText(d, raws.join('\n'));
      // Keep the zoom on this line even if its new name matched another line for a moment.
      const key = parseLines(d.text, d.kind)[r].key;
      if (d.zoom !== key) { d.zoom = key; viewChanged(d); }
    });
    zTitle.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        ce.focus({ preventScroll: true }); setSel(0);
      }
    });
    zTitle.addEventListener('paste', (e) => {
      const t = e.clipboardData && e.clipboardData.getData('text/plain'); if (t == null) return;
      e.preventDefault(); document.execCommand('insertText', false, t.replace(/\s+/g, ' '));
    });
    zTitle.addEventListener('blur', () => { lastTitle = ''; const d = doc(); if (d && ed.view) renderCrumbs(d, parseLines(d.text, d.kind)); });
    // ─── Links and tags: a closed link opens with a click, ⌘-click opens anything, a chip under the caret opens too, [[ and # suggest ───
    function openToken(t) {
      const d = doc(); if (!t || !d) return;
      if (t.kind === 'url') openURL(t.value);
      else if (t.kind === 'wiki') openLink(t.value, d);
      else if (t.kind === 'tag') filterPage(d, tagFilter && tagFilter.docId === d.id && tagFilter.tag === t.value ? null : t.value);
    }
    const posAt = (x, y) => {
      let n, o;
      if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); if (!r) return null; n = r.startContainer; o = r.startOffset; }
      else if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (!p) return null; n = p.offsetNode; o = p.offset; }
      return domVal === val ? modelPoint(n, o) : null;
    };
    // A link that shows only its label is a link: a plain click follows it (as in Dynalist). Once the caret is in it
    // (arrow in, or click beside it) its brackets show and a click edits; ⌘-click always opens.
    ce.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.shiftKey || e.altKey) return;
      // A Markdown checkbox ticks with a click (only the [ ] / [x] changes, so the line keeps its place in a run).
      const bx = e.target.closest('.md-box'), ln = bx && bx.closest('.ln');
      if (ln && domVal === val) {
        e.preventDefault();
        const k = Array.prototype.indexOf.call(ce.children, ln), at = lineStart(k) + leadAt(k), m = val.slice(at, lineEnd(k)).match(MD_BOX_RE);
        if (m) { const i = at + m[0].indexOf('[') + 1, keep = [s0, s1]; replace(i, i + 1, m[1] === ' ' ? 'x' : ' ', 'struct'); setSel(keep[0], keep[1]); }
        return;
      }
      const cmd = e.metaKey || e.ctrlKey;
      if (!cmd && !e.target.closest('.hl-wiki:not(.open), .hl-mdl:not(.open) .hl-link')) return;
      const p = posAt(e.clientX, e.clientY), t = p == null ? null : tokenAt(val, p);
      if (t) { e.preventDefault(); openToken(t); }
    });
    function renderFilter(d, L, lit) {
      filt.classList.toggle('on', !!lit);
      if (!lit) { if (filt._k) { filt.innerHTML = ''; filt._k = ''; } return; }
      const n = L.filter((l) => tagHas(l.tags, tagFilter.tag)).length, k = `${tagFilter.tag}|${n}`;
      if (filt._k === k) return; filt._k = k;
      filt.innerHTML = `<span class="lf-tag">#${esc(tagFilter.tag)}</span><span class="lf-n">${n ? plural(n, 'line') : 'Nothing here yet'}</span>
        ${IS_POP ? '' : `<button class="link-btn" data-lf="all">Every page</button>`}<button class="link-btn" data-lf="clear" title="Show everything (Esc)">Show everything</button>`;
    }
    filt.addEventListener('mousedown', (e) => { if (e.target.closest('button') && focused()) e.preventDefault(); });
    filt.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lf]'); if (!b || !tagFilter) return;
      const tag = tagFilter.tag, d = doc();
      if (b.dataset.lf === 'all') openTag(tag); else if (d) filterPage(d, null);
    });

    let chipTok = null;
    const below = (pos) => { const k = lineOf(pos), el = ce.children[k]; return el && domVal === val && charBox(el, pos - lineStart(k) - leadAt(k), textEl.getBoundingClientRect()); };
    function placeUnder(el, pos) {
      const b = below(pos); if (!b) return false;
      el.style.left = `${Math.max(0, Math.min(b.x, textEl.clientWidth - el.offsetWidth))}px`; el.style.top = `${b.y + b.h + 4}px`;
      return true;
    }
    function updateChip() {
      const on = focused() && s0 === s1 && !acOpen() && !composing;
      const t = on ? tokenAt(val, s0) : null;
      // Only once the caret is inside the token (not just touching its end while you type it).
      chipTok = t && s0 > t.start && s0 < t.end ? t : null;
      chip.classList.toggle('on', !!chipTok);
      if (!chipTok) return;
      const d = doc(), r = chipTok.kind === 'wiki' ? resolveLink(chipTok.value, d) : null;
      const what = chipTok.kind === 'url' ? 'Open link'
        : chipTok.kind === 'tag' ? (tagFilter && tagFilter.tag === chipTok.value ? 'Show everything' : `Show only #${chipTok.value}`)
        : r && r.url ? 'Open link' : !r ? `New page “${String(chipTok.value).split(LINK_SEP_RE)[0]}”`
        : r.line ? `Open “${plainText(r.line.title)}”` : `Open “${docName(r.doc)}”`;
      chip.innerHTML = `<span>${esc(what)}</span><kbd>⌘-click</kbd>`;
      placeUnder(chip, chipTok.start);
    }
    chip.addEventListener('mousedown', (e) => e.preventDefault());
    chip.addEventListener('click', () => { const t = chipTok; chip.classList.remove('on'); openToken(t); });

    // Suggestions: [[ lists pages and lines, # lists tags in use (from tagIndex(), outside the editor).
    let ac = null; // { kind, start, items, i }
    const acOpen = () => !!ac && acEl.classList.contains('on');
    function acItems(kind, q) {
      const d = doc(), nq = norm(q), words = nq.split(' ').filter(Boolean);
      const fits = (s) => words.every((w) => s.includes(w));
      if (kind === 'tag') return tagSuggestions(q);
      const pages = S.docs.filter((x) => fits(norm(docName(x)))).map((x) => ({ insert: docName(x), label: docName(x), sub: x.kind === 'plan' ? 'Plan' : 'Project', page: true, rank: norm(docName(x)).startsWith(nq) ? 0 : 1 }));
      const lines = [], here = ed.view && !ed.view.empty ? ed.view.vis[lineOf(s0)] : -1;
      if (words.length) {
        [d, ...S.docs.filter((x) => x !== d)].forEach((x) => parseLines(x.text, x.kind).forEach((l) => {
          if (!linkable(l) || l.type === 'comment' || lines.length > 60 || (x === d && l.line === here)) return;
          const label = plainText(l.title).replace(TAG_RE, '$1').trim(); if (!label || !fits(norm(label))) return;
          lines.push({ insert: linkTextFor(x, l, d), label, sub: [docName(x), ...l.path.map(plainText)].join(' › '), rank: (norm(label).startsWith(nq) ? 2 : 3) + (x === d ? 0 : 0.5) });
        }));
      }
      const out = [...pages, ...lines].sort((a, b) => a.rank - b.rank).slice(0, 8);
      if (nq && !pageNamed(q) && !out.some((x) => norm(x.label) === nq)) out.push({ insert: q.trim(), label: `New page “${q.trim()}”`, sub: 'Made when you open the link', make: true });
      return out;
    }
    function updateAc() {
      const st = s0;
      if (!focused() || st !== s1 || composing) return closeAc();
      const before = val.slice(val.lastIndexOf('\n', st - 1) + 1, st);
      let m = before.match(/\[\[([^[\]\n]*)$/), kind = 'wiki', start;
      if (m) start = st - m[0].length;
      else if ((m = before.match(/(?:^|[\s(])#(\p{L}[\p{L}\p{N}_/-]*)$/u))) { kind = 'tag'; start = st - m[1].length - 1; }
      if (!m) return closeAc();
      const items = acItems(kind, m[1]);
      if (!items.length) return closeAc();
      const keep = ac && ac.start === start && ac.kind === kind ? Math.min(ac.i, items.length - 1) : 0;
      ac = { kind, start, items, i: keep };
      acEl.innerHTML = items.map((x, i) => `<div class="ac-it${i === ac.i ? ' on' : ''}${x.make ? ' make' : ''}" role="option" data-i="${i}"><b>${esc(x.label)}</b><span>${esc(x.sub)}</span></div>`).join('');
      acEl.classList.add('on'); chip.classList.remove('on');
      placeUnder(acEl, start);
    }
    function closeAc() { ac = null; acEl.classList.remove('on'); }
    function acPick(i) {
      const x = ac && ac.items[i]; if (!x) return;
      const st = s0, start = ac.start, kind = ac.kind;
      closeAc();
      if (kind === 'wiki') replace(start, val.slice(st, st + 2) === ']]' ? st + 2 : st, `[[${x.insert}]]`);
      else replace(start, st, x.insert + (/^\s/.test(val.slice(st)) || st === val.length ? '' : ' '));
      closeAc();
    }
    acEl.addEventListener('mousedown', (e) => { e.preventDefault(); const it = e.target.closest('.ac-it'); if (it) acPick(+it.dataset.i); });
    ce.addEventListener('keydown', (e) => {
      if (!acOpen() || e.isComposing) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); e.stopImmediatePropagation();
        ac.i = (ac.i + (e.key === 'ArrowDown' ? 1 : -1) + ac.items.length) % ac.items.length;
        [...acEl.children].forEach((c, i) => c.classList.toggle('on', i === ac.i));
      } else if ((e.key === 'Enter' || e.key === 'Tab') && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); e.stopImmediatePropagation(); acPick(ac.i); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeAc(); }
    });
    // Suggestions come up while you type (afterEdit); clicking or arrowing into a link or tag shows the chip instead.
    ce.addEventListener('mouseup', () => requestAnimationFrame(() => { closeAc(); updateChip(); }));
    ce.addEventListener('focus', () => requestAnimationFrame(updateChip));
    ce.addEventListener('keyup', (e) => {
      if (acOpen() && /^(Arrow(Up|Down)|Enter|Tab|Escape|Shift|Meta|Control|Alt)$/.test(e.key)) return;
      if (/^(Arrow|Home|End|Page)/.test(e.key)) closeAc();
      requestAnimationFrame(updateChip);
    });
    ce.addEventListener('blur', () => { closeAc(); chip.classList.remove('on'); });
    // Re-measure after a resize, on the next frame (painting inside the callback can resize the ledger again).
    let roRaf = 0;
    // The page is watched as well as the editor: a line that wraps differently (a font arriving) moves the lines
    // under it without changing the editor's size, which is held by its minimum height.
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (!roRaf) roRaf = requestAnimationFrame(() => { roRaf = 0; paint(); }); }); ro.observe(host); ro.observe(ce); }
    // Below the last line is still the page: a click there puts the caret at the end.
    textEl.addEventListener('mousedown', (e) => { if (e.target === textEl && e.button === 0) { e.preventDefault(); ed.focusEnd(); } });

    // ─── Drag to move (docs/PRODUCT.md "Drag to move"). While the pointer is on a line, a grip takes the place of its
    // bullet (or sits where a bullet would be); it, or the bullet, picks the line up with everything under it. A click on
    // it still does what the bullet does (zoom, ⌥ folds). Dragging a line inside a selection of several lines moves
    // every selected block, landing together as siblings. The rest of the page stays put; a line shows where it will
    // land, its left edge at the depth it will take (move left or right to change it). Esc cancels, letting go where it
    // was changes nothing, and the drop is one structural edit (dropBlock), so ⌘Z puts it back. While searching, lines
    // hidden in a gap stay with the lines they belong to (dropBlock). ───
    const grip = document.createElement('button');
    grip.className = 'lg-grip'; grip.type = 'button'; grip.tabIndex = -1; grip.title = 'Drag to move'; grip.setAttribute('aria-hidden', 'true');
    grip.innerHTML = '<svg viewBox="0 0 8 14" width="8" height="14" fill="currentColor"><circle cx="2" cy="2.5" r="1.15"/><circle cx="6" cy="2.5" r="1.15"/><circle cx="2" cy="7" r="1.15"/><circle cx="6" cy="7" r="1.15"/><circle cx="2" cy="11.5" r="1.15"/><circle cx="6" cy="11.5" r="1.15"/></svg>';
    // The gutter strip keeps the hover alive while the pointer travels up and down beside the text toward a grip.
    const gripZone = document.createElement('div'); gripZone.className = 'lg-gripzone'; gripZone.setAttribute('aria-hidden', 'true');
    const dropEl = document.createElement('div'); dropEl.className = 'lg-drop'; dropEl.setAttribute('aria-hidden', 'true');
    textEl.append(gripZone, grip, dropEl);
    let drag = null;
    const canDrag = () => !!ed.view && !ed.view.empty && !composing;
    const colW = () => parseFloat(getComputedStyle(ce).fontSize) * 0.8;
    function placeGrip() {
      const v = ed.view, k = hoverLine, el = k >= 0 && ce.children[k], d = doc();
      const l = el && d && canDrag() ? parseLines(d.text, d.kind)[v.vis[k]] : null;
      // The grip stands in for the line's bullet while the pointer is on it (the bullet hides under it).
      const show = !drag && l && l.type !== 'blank', bul = show && gut.querySelector(`.lg-bul[data-k="${k}"]`);
      grip.classList.toggle('on', !!show);
      mark(gut, 'gripped', bul ? `.lg-bul[data-k="${k}"]` : null);
      if (show) {
        grip.dataset.k = k; grip.style.top = `${el.offsetTop}px`; grip.style.left = `${Math.round((shown[k] ? shown[k][2] : 0) * colW())}px`;
        grip.title = bul ? 'Drag to move  ·  Click to zoom in  ⌘.' : 'Drag to move';
      }
    }
    // A click on the grip (not a drag) is a click on the bullet under it.
    grip.addEventListener('click', (e) => {
      const k = +grip.dataset.k, d = doc(), b = gut.querySelector(`.lg-bul[data-k="${k}"]`); if (!b || !d || !ed.view) return;
      const l = parseLines(d.text, d.kind)[ed.view.vis[k]]; if (!l) return;
      if (e.altKey) { if (l.kids) toggleFold(d, l.key); return; }
      openLine(l);
    });
    const scrollerOf = (el) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p).overflowY; if ((s === 'auto' || s === 'scroll') && p.scrollHeight > p.clientHeight) return p; }
      return document.scrollingElement || document.documentElement;
    };
    function pickUp(e) {
      const h = e.target.closest('.lg-bul, .lg-grip');
      if (!h || e.button !== 0 || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || drag || !canDrag()) return;
      const k = +h.dataset.k, d = doc(), v = ed.view; if (!d || !(k >= 0) || v.vis[k] == null) return;
      // Inside a selection of several lines, the drag takes every selected block (dropBlock keeps only the tops).
      let f = v.vis[k], k0 = k;
      if (focused()) {
        readSel(); const [a, b] = selLines();
        if (a !== b && k >= a && k <= b) { f = v.vis.slice(a, b + 1); k0 = a; }
      }
      drag = { k: k0, f0: v.vis[k0], f, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, text: d.text, docId: d.id, target: null };
      addEventListener('pointermove', dragMove); addEventListener('pointerup', dragUp); addEventListener('pointercancel', dragCancel);
      addEventListener('keydown', dragKey, true); addEventListener('blur', dragCancel);
    }
    function dragMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.x = e.clientX; drag.y = e.clientY;
      if (!drag.on) { if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 5) return; if (!lift()) return dragCancel(); }
      e.preventDefault();
      dragTrack();
    }
    // Lift the line and what's under it: a copy follows the pointer, the lines themselves fade where they are.
    function lift() {
      const d = doc(), v = ed.view; if (!d || d.text !== drag.text || v.vis[drag.k] !== drag.f0) return false;
      const L = parseLines(d.text, d.kind), fs = (Array.isArray(drag.f) ? drag.f : [drag.f]).filter((x) => L[x].type !== 'blank');
      if (!fs.length) return false;
      const end = Math.max(...fs.map((x) => L[x].end)); let k1 = drag.k;
      while (k1 + 1 < v.vis.length && v.vis[k1 + 1] <= end) k1++;
      const tr = textEl.getBoundingClientRect(), first = ce.children[drag.k];
      Object.assign(drag, { on: true, k1, scroller: scrollerOf(host), dx: drag.x0 - tr.left, hang: Math.round(first.offsetHeight * 0.3), lead: (shown[drag.k] ? shown[drag.k][2] : 0) * colW() });
      const ghost = document.createElement('div'); ghost.className = 'lg-ghost'; ghost.setAttribute('aria-hidden', 'true');
      const most = 8;
      for (let k = drag.k; k <= Math.min(k1, drag.k + most - 1); k++) ghost.append(ce.children[k].cloneNode(true));
      if (k1 - drag.k + 1 > most) { const more = document.createElement('div'); more.className = 'lg-ghost-more'; more.textContent = `and ${k1 - drag.k + 1 - most} more lines`; ghost.append(more); }
      ghost.style.top = `${first.offsetTop}px`;
      textEl.append(ghost); drag.ghost = ghost;
      host.classList.add('dragging'); document.body.classList.add('lg-dragging');
      grip.classList.remove('on'); closeAc(); chip.classList.remove('on');
      requestAnimationFrame(() => ghost.classList.add('up'));
      drag.raf = requestAnimationFrame(autoScroll);
      return true;
    }
    // Near the top or bottom of what's visible, the page scrolls, faster the closer you are to the edge.
    function autoScroll() {
      if (!drag || !drag.on) return;
      const sc = drag.scroller, doc0 = sc === document.scrollingElement || sc === document.documentElement;
      const r = doc0 ? { top: 0, bottom: innerHeight } : sc.getBoundingClientRect(), edge = Math.min(56, (r.bottom - r.top) / 4);
      const over = drag.y < r.top + edge ? drag.y - (r.top + edge) : drag.y > r.bottom - edge ? drag.y - (r.bottom - edge) : 0;
      if (over) {
        const before = sc.scrollTop;
        sc.scrollTop += Math.max(-1, Math.min(1, over / edge)) * 16;
        if (sc.scrollTop !== before) dragTrack();
      }
      drag.raf = requestAnimationFrame(autoScroll);
    }
    // Where the block would land: the gap nearest the pointer (between lines that aren't being moved), and the depth
    // whose indentation is nearest to where the block's text now starts.
    function dragTrack() {
      const d = doc(), v = ed.view, rows = ce.children, n = rows.length;
      if (!d || d.text !== drag.text || v.vis[drag.k] !== drag.f0) return dragCancel();
      const tr = textEl.getBoundingClientRect(), py = drag.y - tr.top, k0 = drag.k, k1 = drag.k1;
      // The copy hangs just under the pointer, so the line showing where it lands stays in sight above it.
      drag.ghost.style.transform = `translate(${Math.round(drag.x - tr.left - drag.dx)}px, ${Math.round(py + drag.hang - rows[k0].offsetTop)}px)`;
      for (let k = k0; k <= k1; k++) rows[k].classList.add('ln-lift');
      let gap = 0;
      for (let j = 0; j < n; j++) { if (j >= k0 && j <= k1) continue; if (py > rows[j].offsetTop + rows[j].offsetHeight / 2) gap = j + 1; else break; }
      if (gap > k0 && gap <= k1 + 1) gap = k0;
      const L = parseLines(d.text, d.kind), at = gap < n ? v.vis[gap] : v.to + 1;
      let above = v.root >= 0 ? v.root : -1;
      for (let j = gap - 1; j >= 0; j--) if ((j < k0 || j > k1) && L[v.vis[j]].type !== 'blank') { above = v.vis[j]; break; }
      const o = { above, min: v.root >= 0 ? L[v.root].depth + 1 : 0 }, ds = dropDepths(d.text, d.kind, drag.f, at, o);
      if (!ds.length) { drag.target = null; dropEl.classList.remove('on'); return; }
      const col = colW(), want = drag.x - tr.left - drag.dx + drag.lead, xOf = (x) => Math.max(0, x.ind - v.base) * col;
      const pick = ds.reduce((b, x) => (Math.abs(xOf(x) - want) < Math.abs(xOf(b) - want) ? x : b));
      drag.target = { at, depth: pick.depth, o };
      const same = !dropBlock(d.text, d.kind, drag.f, at, pick.depth, o), x = Math.round(xOf(pick)), y = gap < n ? rows[gap].offsetTop : rows[n - 1].offsetTop + rows[n - 1].offsetHeight;
      dropEl.classList.add('on'); dropEl.classList.toggle('same', same);
      dropEl.style.transform = `translate(${x}px, ${y}px)`; dropEl.style.width = `${Math.max(24, textEl.clientWidth - x)}px`;
    }
    function dragUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.on) return dragEnd();
      // The click that follows a drag isn't a click on the bullet (it would open the line).
      const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      addEventListener('click', swallow, true); setTimeout(() => removeEventListener('click', swallow, true), 0);
      const t = drag.target, f = drag.f, d = doc(), ok = t && d && d.id === drag.docId && d.text === drag.text && ed.view.vis[drag.k] === drag.f0;
      const m = ok && dropBlock(d.text, d.kind, f, t.at, t.depth, t.o);
      if (!m) return dragEnd(true);
      dragEnd(false);
      // The caret (or selection) stays with its text; dragging from outside the page puts it at the end of the moved
      // line, so ⌘Z (and carrying on typing) work straight away.
      const nf = (x) => m.order.indexOf(x);
      let sel;
      if (focused()) {
        readSel(); const sf = selFull();
        sel = { f0: nf(sf.fa), c0: sf.ca + m.shiftOf(sf.fa), f1: nf(sf.fb), c1: sf.cb + m.shiftOf(sf.fb), back };
      } else { ce.focus({ preventScroll: true }); sel = { f0: m.at, c0: Infinity }; }
      // A search remembers lines (its current match, where you were): they follow the move.
      if (opts.find && find) {
        if (find.cur >= 0) find.cur = nf(find.cur);
        const fr = find.from && find.from.docId === d.id && find.from.sel;
        if (fr) { const s0 = fr.f0, s1 = fr.f1; fr.f0 = nf(s0); fr.c0 += m.shiftOf(s0); if (s1 != null) { fr.f1 = nf(s1); fr.c1 += m.shiftOf(s1); } }
      }
      applyFull(d, m.text, { ...sel, pairs: m.order.map((o, i) => [o, i]), unfold: (dd) => { if (m.parent && dd.folded) delete dd.folded[m.parent]; } });
      wantScroll = false;
      m.tops.forEach((x) => ed.flash(x));
    }
    function dragKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dragCancel(); } }
    function dragCancel() { if (drag) dragEnd(true); }
    // Put everything back. A drag that didn't land floats its copy back to where it came from.
    function dragEnd(back) {
      const g = drag && drag.ghost;
      removeEventListener('pointermove', dragMove); removeEventListener('pointerup', dragUp); removeEventListener('pointercancel', dragCancel);
      removeEventListener('keydown', dragKey, true); removeEventListener('blur', dragCancel);
      if (drag && drag.raf) cancelAnimationFrame(drag.raf);
      drag = null;
      host.classList.remove('dragging'); document.body.classList.remove('lg-dragging'); dropEl.classList.remove('on');
      ce.querySelectorAll('.ln-lift').forEach((el) => el.classList.remove('ln-lift'));
      if (g) {
        if (back && !reduceMotion()) { g.classList.add('home'); g.style.transform = ''; g.classList.remove('up'); setTimeout(() => g.remove(), 200); }
        else g.remove();
      }
      placeGrip(); scheduleCaret();
    }
    gut.addEventListener('pointerdown', pickUp);
    grip.addEventListener('pointerdown', pickUp);
    grip.addEventListener('mousedown', (e) => e.preventDefault());

    editors.push(ed);
    return ed;
  }

  // A step that's bigger than about 4 pomodoros gets a "split" that opens a line under it.
  // A parent's "spare" opens one at the end of its branch instead (atEnd), indented like its children.
  function splitTask(docId, line, hostEl, atEnd) {
    const d = docById(docId); if (!d) return;
    const raws = d.text.split('\n'), L = parseLines(d.text, d.kind), l = L[line]; if (!l) return;
    let at = line + 1, ind = l.ind + 2;
    if (atEnd && l.end > line) { at = l.end + 1; for (let i = line + 1; i <= l.end; i++) if (L[i].ind >= 0) { ind = L[i].ind; break; } }
    raws.splice(at, 0, ' '.repeat(ind));
    if (d.folded) delete d.folded[l.key];
    onDocText(d, raws.join('\n'));
    const ed = editors.find((e) => e.docId === d.id && hostEl && hostEl.contains(e.ta)) || editors.find((e) => e.docId === d.id);
    if (ed) { ed.reproject(false); ed.focusLine(at, Infinity); }
  }

  // When each block of a plan starts and ends, honouring a live run. Runs the run's branch, or the zoomed one.
  function planSchedule(doc) {
    const r = S.run, now = Date.now();
    const mine = !!r && r.docId === doc.id && r.kind === 'plan';
    const live = mine && isActive(r), finished = mine && r.phase === 'done';
    const tasks = live || finished ? runSnap(doc, r, live ? pinOf(r) : null) : planSnapshot(doc, doc.zoom);
    // During won time the block at idx hasn't started: it starts when the won time runs out.
    const won = live && !!r.won;
    const idx = live ? (r.curKey == null ? tasks.length : locate(tasks, r.curKey, r.index)) : -1;
    const at = new Map(); let t = won ? now + remainingMs() : now;
    tasks.forEach((x, i) => {
      if (live && i < idx) return;
      if (live && !won && i === idx) { at.set(x.line, now - elapsedMs() - subSpent(r) * 60000); t = now + remainingMs() + segTail(r) * 60000; return; }
      at.set(x.line, t); t += x.mins * 60000;
    });
    const total = tasks.reduce((a, x) => a + x.mins, 0);
    const focus = tasks.reduce((a, x) => a + x.focus, 0);
    return { tasks, live, finished, won, idx, at, endT: t, total, focus, breaks: total - focus };
  }
  // When a step ends on the current schedule.
  const stepEnd = (P, i) => (P.live && !P.won && i === P.idx ? Date.now() + remainingMs() + segTail(S.run) * 60000 : P.at.get(P.tasks[i].line) + P.tasks[i].mins * 60000);

  // Questions answer for the branch they sit in (scope = parent line's key); top-level ones for the page.
  // `P`: the plan's schedule, when the caller already has it (ledgerRows answers every ? line from one).
  function answerQ(q, doc, scope = null, P = null) {
    const hint = doc.kind === 'plan' ? 'ask finish · left · focus · breaks · next · wins' : 'ask left · days · done · next · wins';
    if (!q) return { html: hint, cls: 'a-hint' };
    if (/win|saved|early/.test(q)) return { html: winsAnswer(doc, scope) };
    if (doc.kind === 'plan') {
      P = P || planSchedule(doc);
      const L = parseLines(doc.text, 'plan'), rg = scope ? scopeRange(L, scope) : null;
      const pick = P.tasks.map((x, i) => ({ x, i })).filter(({ x }) => !rg || inRange(rg, x.line));
      if (!pick.length) return { html: 'no blocks yet', cls: 'a-hint' };
      const left = pick.filter(({ i }) => !P.live || i >= P.idx);
      const sum = (arr) => arr.reduce((a, { x }) => a + x.mins, 0);
      const total = sum(pick), focus = pick.reduce((a, { x }) => a + x.focus, 0), endT = left.length ? stepEnd(P, left[left.length - 1].i) : Date.now();
      if (/finish|end|done|when|until/.test(q)) return { html: left.length ? `${P.live ? '' : 'if you start now, '}${fmtTime(endT)}` : 'done' };
      if (/left|remain/.test(q)) return { html: P.live ? `${fmtDur(Math.max(0, Math.ceil((endT - Date.now()) / 60000)))} left` : `${fmtDur(total)} planned` };
      if (/focus|work/.test(q)) return { html: `${fmtDur(focus)} of focus` };
      if (/break|rest/.test(q)) return { html: total - focus ? `${fmtDur(total - focus)} of breaks` : 'no breaks planned', title: pick.some(({ x }) => x.segs) ? 'The break lines, and the breaks between pomodoros.' : '' };
      if (/total|plan|long|length|duration/.test(q)) return { html: `${fmtDur(total)} · ${plural(pick.length, 'block')}` };
      if (/now|current/.test(q)) return { html: P.live ? esc(P.tasks[P.idx].title) : 'not running' };
      if (/next/.test(q)) { const n = pick.find(({ i }) => i > (P.live ? P.idx : -1)); return { html: n ? `${esc(n.x.title)} at ${fmtTime(shownAt(P, n.i))}` : 'nothing after this' }; }
      return { html: hint, cls: 'a-hint' };
    }
    const st = projectStats(doc, scope), pomo = S.settings.pomo;
    if (!st.any) return { html: 'no tasks yet', cls: 'a-hint' };
    // A time that includes breaks says so, and so does one that's only focus (docs/MODES.md, "Say when time includes breaks").
    const withBreaks = projectRunMins(doc, scope), focusLeft = st.fleft;
    if (/day/.test(q)) return { html: st.open ? `${plural(Math.ceil((st.left + st.mleft / pomo) / 8), 'day')} at 8 a day` : 'all done' };
    if (/left|remain/.test(q)) return st.open ? { html: `${fmtUWords(st.fleft, 'p')}${st.fspare ? ` (${fmtP(st.fspare, wholeP(st.fleft))} spare)` : ''} · ${fmtDur(withBreaks)} with breaks`, title: leftSentence(st, withBreaks, focusLeft) } : { html: 'all done' };
    if (/done|progress|complete/.test(q)) return { html: `${pageFrac(st).join(' of ')}${st.over ? ` · ${st.over} over` : ''}` };
    if (/total|plan|estimate/.test(q)) return { html: `${fmtUWords(st.f, 'p')} · ${fmtDur(st.f)} of focus`, title: 'Focus time only. The breaks between pomodoros come on top.' };
    if (/focus|hour|time/.test(q)) return { html: `${fmtDur(focusLeft)} of focus left`, title: `Focus time only. With the breaks between pomodoros it's ${fmtDur(withBreaks)}.` };
    if (/finish|when|end/.test(q)) return st.open ? { html: `${fmtTime(Date.now() + withBreaks * 60000)}, with breaks, if nonstop`, title: `If you start now and work straight through, breaks between pomodoros included, you finish at ${fmtTime(Date.now() + withBreaks * 60000)} today.` } : { html: 'all done' };
    if (/next/.test(q)) { const n = nextTask(doc, null, scope); return { html: n ? esc(n.title) : st.open ? 'no step planned yet' : 'all done' }; }
    return { html: hint, cls: 'a-hint' };
  }

  // The whole sentence behind a project's `? left`, for the hover title (the answer column cuts it short).
  function leftSentence(st, withBreaks, focusLeft) {
    const spare = st.gap || st.mgap ? `, ${pomoMins(st.gap, st.mgap)} of it not split into steps yet` : '';
    return `${pomoMins(st.left, st.mleft)} left${spare}. That's ${fmtDur(focusLeft)} of focus, or ${fmtDur(withBreaks)} with the breaks between pomodoros.`;
  }
  // `? wins` (also saved, early): what you've checked off, and the time it left you. Plans read the run's log,
  // projects their checked steps; both answer for the branch the question sits in.
  function winsAnswer(doc, scope) {
    const L = parseLines(doc.text, doc.kind), rg = scopeRange(L, scope) || scopeRange(L, null);
    const steps = L.filter((l) => l.type === 'task' && l.done && inRange(rg, l.line));
    if (doc.kind === 'plan') {
      const r = S.run, log = r && r.docId === doc.id && r.kind === 'plan' ? r.log : null;
      const ran = steps.map((l) => tookOf(log, l.key)).filter(Boolean);
      if (!ran.length) return 'none yet today';
      const early = Math.round(ran.reduce((a, e) => a + Math.max(0, e.planned - e.mins), 0));
      return `${ran.length} done${early >= 1 ? ` · ${fmtDur(early)} early` : ''}`;
    }
    if (!steps.length) return 'none yet';
    const under = steps.reduce((a, l) => a + (l.count != null ? Math.max(0, l.count - (doc.progress[l.key] || 0)) : 0), 0);
    return `${steps.length} done${under ? ` · ${plural(under, 'pomodoro')} under` : ''}`;
  }
  // A plan step checked off: how long it really took, and in mint how early it finished.
  function planDoneRow(l, log, doc) {
    const e = tookOf(log, l.key) || (doc && doc.took && doc.took[l.key]);
    if (!e) return { html: `<span class="a-ok">✓</span><span class="a-d">${fmtDur(l.mins)}</span>`, cls: 'done' };
    const early = Math.round(e.planned - e.mins), over = Math.round(e.mins) > Math.round(e.planned);
    return { html: `${early >= 1 ? `<span class="a-early">${fmtDur(early)} early</span>` : ''}<span class="a-ok">✓</span><span class="a-d${over ? ' a-over' : ''}" title="Planned ${fmtDur(l.mins)}">${fmtDur(e.mins)}</span>`, cls: 'done' };
  }
  // A plan line in pomodoros shows its pomodoros as dots, filled as this run gets through them (not saved: a plan resets).
  function planDots(l, i, P) {
    const x = P.tasks[i]; if (!x || !x.segs) return '';
    const r = S.run, live = P.live && !P.won && i === P.idx, sg = live && planSeg(r);
    const done = P.live && i < P.idx ? x.count : live ? pomosBefore(x, subOf(r)) : 0;
    let h = '';
    for (let k = 0; k < x.count; k++) h += `<span class="dot pl${k < done ? ' on' : ''}${sg && !sg.isBreak && k === done ? ' cur' : ''}"></span>`;
    return `<span class="a-dots" title="${plural(x.count, 'pomodoro')}: ${fmtDur(x.focus)} of focus, ${fmtDur(x.mins - x.lead - x.focus)} of breaks between them${x.lead ? `, after a ${fmtDur(x.lead)} break before it` : ''}">${h}</span>`;
  }
  // A focus block whose time ran out and isn't checked: amber "time's up" while the dock asks, then a "done?" chip.
  function planDue(doc, l, i, P, log) {
    if (l.isBreak || !(P.finished || (P.live && i < P.idx))) return null;
    const e = tookOf(log, l.key); if (!e) return null;
    const open = askOpenOn(doc, l.key);
    return { html: `${askPill(doc, l)}<span class="a-d a-due">${fmtDur(e.mins)}</span>`, cls: 'due' + (open ? ' asking' : ''), band: open ? 'ask' : '' };
  }
  // A project step that's complete: checked off (unused pomodoros dashed, "1 under" in mint), or at its estimate and asking.
  function projDoneTail(doc, l, d) {
    if (l.count == null) return l.done ? `<span class="a-slot"></span><span class="a-d a-ok">${fmtDur(l.mins)} ✓</span>` : `${askPill(doc, l)}<span class="a-d a-due">${fmtDur(l.mins)}</span>`;
    if (!l.done) return `${askPill(doc, l)}<span class="a-d a-due">${d}/${l.count}</span>`;
    const under = Math.max(0, l.count - d);
    return `${under ? `<span class="a-early" title="Finished under the estimate">${under} under</span>` : '<span class="a-slot"></span>'}<span class="a-d a-ok">${d}/${l.count} ✓</span>`;
  }
  const splitBtn = (doc, l) => `<button class="a-split" data-split="${l.line}" data-docid="${doc.id}" title="Big steps are easier to start in pieces. Opens a line under it">split</button>`;
  // ─── The run, on its line (there's no dock: docs/PRODUCT.md, "The run lives on its line") ───
  // The countdown pill is the line's answer. Hover the line, or put the caret on it, and the controls slide out beside
  // it (the same gesture as "done?"); paused, play stays out so resuming is one click. Between blocks, what's next is
  // asked on the line it's about: Start sits on the step that starts, a break counts down on the step after it.
  const goBtn = (act, label, title, extra = '', cls = '') => `<button class="a-go${cls}"${act ? ` data-act="${act}"` : ''} ${extra} title="${title}">${ICON.playS}<span>${label}</span><kbd>⌘↵</kbd></button>`;
  function runCtl(r, lead = '') {
    if (!isActive(r)) return '';
    const seg = segInfo(), paused = r.phase === 'paused', last = lastMinute();
    const b = (act, label, title, cls = '') => `<button class="rc-b${cls}" data-act="${act}" title="${title}" aria-label="${title.replace(/ {2}.*/, '')}">${label}</button>`;
    return `<span class="rc${paused ? ' paused' : ''}${last ? ' last' : ''}"><span class="rc-acts"><span class="rc-in">${lead}`
      + b('stop', 'End', 'End the timer  ⌥⌘P', ' rc-t rc-end')
      + b('restart', ICON.restartS, 'Restart this block')
      + b('add5', last ? '+5 min' : '+5', 'Add 5 minutes  ⌥⌘=', ` rc-t${last ? ' hot' : ''}`)
      + (seg.isBreak || r.won ? '' : b('doneRun', ICON.checkS, 'Done, check it off  ⌘D', ` rc-ok${last ? ' hot' : ''}`))
      + b('skip', ICON.skipS, 'Finish this block  ⌘]')
      + `</span></span>${b('toggle', paused ? ICON.playS : ICON.pauseS, paused ? 'Resume  ⌘P' : 'Pause  ⌘P', ' rc-main')}</span>`;
  }
  // The countdown. Its title says what the block is and when it ends; a click turns focus mode on or off.
  function livePill(r, b, suffix = '', prefix = '') {
    const doc = docById(r.docId), seg = segInfo(), paused = r.phase === 'paused';
    const eye = lastMinute() ? '1 min left, wrapping up?' : r.bonus ? 'Bonus minutes' : runEyebrow(r, doc, seg).replace(/<[^>]+>/g, '');
    const tip = `${eye}${paused ? ' · paused' : ` · until ${fmtTime(Date.now() + remainingMs())}`}${runSub(r) ? `. ${runSub(r)}` : ''}. Click for focus mode  ⇧⌘F`;
    return `<button class="a-live${b}" data-act="openFocus" title="${esc(tip)}">${prefix}<span data-live="clock"></span>${suffix}</button>`;
  }
  // A plan block waiting at its start (Intentional starts): it waited because you were away, or because you asked it to.
  function heldRow(r) {
    const h = r.held, long = Date.now() - h.at > 90000;
    const why = h.away ? 'You stepped away, so it waited for you' : 'Next blocks wait for you (Settings → Timer)';
    return { html: `<span class="a-wait" title="${why}">${long ? `waiting since ${fmtTime(h.at)}` : 'ready when you are'}</span>${goBtn('toggle', 'Start', 'Start it now  ⌘↵')}`, cls: 'now held', band: 'held' };
  }
  // Won time: mint, counting down on the line it runs before, with the way to spend it now.
  function wonRow(r, doc) {
    const w = wonInfo(r, doc), strip = (h) => h.replace(/<[^>]+>/g, '');
    return { html: `${w.secondary ? `<button class="rc-b rc-t" data-act="${w.secondary.act}">${w.secondary.label}</button>` : ''}${w.primary ? goBtn('wonNext', w.primary.short, `${strip(w.primary.label)}  ⌘↵`, '', ' b') : ''}`
      + `<button class="a-live b" data-act="openFocus" title="${esc(strip(`${w.eye}, ${w.until}`))}"><span data-live="clock"></span> won</button>`, cls: 'now won', band: 'now b' };
  }
  // A step's own play button: start the plan here, or this step of a project (the caret plus ⌘↵ does the same).
  const playBtn = (doc, l, title) => `<button class="a-play" data-startline="${l.line}" data-docid="${doc.id}" title="${title}  (or ⌘↵ with the caret on it)" aria-label="Start ${esc(l.title)}">${ICON.playS}</button>`;
  // Which project step carries the run between pomodoros: the break counts down on the step it leads to, won time on
  // the step it can be spent on, "Start" on the step that's next, and "take a break" on the step just worked on.
  function projHost(doc) {
    const r = S.run; if (!r || r.docId !== doc.id || r.kind !== 'project') return null;
    if (isActive(r) && r.isBreak) { const n = nextTask(doc, r.lastKey, r.scope); return { kind: 'break', key: n ? n.key : r.lastKey, next: n }; }
    if (isActive(r) && r.won && !r.taskKey) { const n = r.won.next && projectTasks(doc).find((x) => x.key === r.won.next && isOpen(doc, x)); return { kind: 'won', key: n ? n.key : r.lastKey }; }
    if (r.phase !== 'ready') return null;
    if (r.pending) return { kind: 'pending', key: r.lastKey };
    const n = nextTask(doc, r.lastKey, r.scope); return n ? { kind: 'ready', key: n.key, next: n } : null;
  }
  function runOnLine(doc, l, host) {
    if (!host || host.key !== l.key) return null;
    const r = S.run, n = host.next, count = l.count != null ? `${doc.progress[l.key] || 0}/${l.count}` : fmtDur(l.mins);
    if (host.kind === 'break') {
      const now = n ? goBtn('', 'Start now', `End the break and start ${esc(n.title)} now`, `data-start="${esc(n.key)}" data-docid="${doc.id}"`) : '';
      return { html: `${runCtl(r, now)}${livePill(r, ' b', '', `${r.long ? 'long break' : 'break'} `)}`, cls: 'now' + (r.phase === 'paused' ? ' paused' : ''), band: 'now b' };
    }
    if (host.kind === 'won') return wonRow(r, doc);
    if (host.kind === 'pending') {
      const mins = r.long ? S.settings.long : S.settings.short;
      return { html: `<button class="rc-b rc-t" data-act="skipbreak" title="Skip the break">skip</button>${goBtn('break', `${mins} min break`, `Take a ${r.long ? 'long' : 'short'} break  ⌘↵`, '', ' b')}`, cls: 'now held', band: 'held b' };
    }
    const same = n.key === r.lastKey;
    const why = r.branchDone ? `${esc(r.branchDone)} is done` : same ? 'back to it?' : r.chore === 'pomo' ? 'pomodoro done' : r.chore && r.chore !== 'rest' ? 'up next' : 'break’s over';
    return { html: `<span class="a-wait">${why}</span>${goBtn('go', same ? 'Continue' : 'Start', `Start ${esc(n.title)}  ⌘↵`, `data-key="${esc(n.key)}"`)}<span class="a-d">${count}</span>`, cls: 'now held', band: 'held' };
  }
  // A goal with nothing runnable under it yet quietly asks for a first step.
  function wantsStep(L, l) {
    if (!l.kids || (l.type !== 'note' && l.type !== 'comment')) return false;
    for (let a = l.parent; a >= 0; a = L[a].parent) if (L[a].type === 'task') return false;
    return true;
  }
  // What each line "means" right now, as HTML for the answer column. Indexed by page line.
  function ledgerRows(doc) {
    const L = parseLines(doc.text, doc.kind), R = rollup(doc, L), out = [], r = S.run, big = 4 * S.settings.pomo;
    const P = doc.kind === 'plan' ? planSchedule(doc) : null;
    const qRow = (l) => { const a = answerQ(l.q, doc, parentKey(L, l), P); out[l.line] = { html: `<span class="a-q"${a.title ? ` title="${esc(a.title)}"` : ''}>${a.html}</span>`, cls: a.cls }; };
    const stepHint = (l) => { out[l.line] = { html: '<span class="a-step">first step?</span>', cls: 'step-hint' }; };
    if (doc.kind === 'plan') {
      const pos = new Map(P.tasks.map((x, i) => [x.line, i]));
      const log = r && r.docId === doc.id && r.kind === 'plan' && r.log ? r.log : [];
      const took = (x, i) => { const e = log[i] && log[i].key === x.key ? log[i] : log.find((y) => y.key === x.key); return e ? e.mins : null; };
      L.forEach((l) => {
        if (l.type === 'q') return qRow(l);
        if (wantsStep(L, l)) return stepHint(l);
        if (l.type === 'group') {
          const g = R.get(l.line), mine = P.tasks.map((x, i) => (x.line > l.line && x.line <= l.end ? i : -1)).filter((i) => i >= 0);
          const left = mine.filter((i) => !P.live || i >= P.idx), note = sizeNote(doc, l, g);
          if (!g.open || (mine.length && !left.length)) { out[l.line] = { html: `<span class="a-ok">✓</span><span class="a-d">${fmtDur(g.size)}</span>`, cls: 'group done' }; return; }
          if (!mine.length) { out[l.line] = { html: `${note}<span class="a-d">${fmtDur(g.mins)}</span>`, cls: 'group' }; return; }
          const live = P.live && !P.won && mine.includes(P.idx);
          const over = live ? '' : note;
          // Not started yet, the branch starts when its first block's focus does (a break before it isn't the branch's).
          const start = live ? '' : timeParts(shownAt(P, left[0])).clock;
          const rest = left.reduce((a, i) => a + (P.live && !P.won && i === P.idx ? remainingMs() / 60000 + segTail(r) : P.tasks[i].mins), 0) - (live ? 0 : P.tasks[left[0]].lead || 0);
          out[l.line] = { html: `<span class="a-t">${live ? `until ${timeParts(stepEnd(P, left[left.length - 1])).clock}` : start}</span>${over}<span class="a-d">${fmtDur(live ? Math.ceil(rest) : rest)}</span>`, cls: 'group' + (live ? ' live' : '') };
          return;
        }
        if (l.type !== 'task') return;
        const brk = l.isBreak ? ' b' : '', i = pos.get(l.line);
        if (l.done) { out[l.line] = planDoneRow(l, log, doc); return; }
        const due = i != null && planDue(doc, l, i, P, log); if (due) { out[l.line] = due; return; }
        // Above where the run started: untouched, and you can still start there.
        if (i == null && (P.live || P.finished) && aboveRun(doc, l)) { out[l.line] = { html: `${playBtn(doc, l, 'Start the plan here')}<span class="a-d${brk}">${fmtDur(l.mins)}</span>` }; return; }
        if (i == null) { out[l.line] = { html: `<span class="a-d${brk}">${fmtDur(l.mins)}</span>`, cls: 'oos' }; return; }
        if (P.live && i < P.idx) {
          const m = took(l, i), diff = m != null && Math.round(m) !== Math.round(l.mins);
          out[l.line] = { html: `${planDots(l, i, P)}<span class="a-ok">✓</span><span class="a-d${diff && m > l.mins ? ' a-over' : ''}" ${diff ? `title="Planned ${fmtDur(l.mins)}"` : ''}>${fmtDur(m != null ? m : l.mins)}</span>`, cls: 'done' };
          return;
        }
        if (P.live && !P.won && i === P.idx) {
          if (r.held) { out[l.line] = heldRow(r); return; }
          const sb = planSeg(r) && planSeg(r).isBreak ? ' b' : brk; // the break between a line's pomodoros reads as a break
          out[l.line] = { html: `${planDots(l, i, P)}${runCtl(r)}${livePill(r, sb, ' left')}`, cls: 'now' + (r.phase === 'paused' ? ' paused' : ''), band: 'now' + sb };
          return;
        }
        // Won time runs before the block it's ahead of: its countdown and "start now" sit on that block's line.
        if (P.live && P.won && i === P.idx) { out[l.line] = wonRow(r, doc); return; }
        out[l.line] = { html: `${!l.isBreak && l.mins > big ? splitBtn(doc, l) : ''}${playBtn(doc, l, P.live ? 'Start this block now' : 'Start the plan here')}<span class="a-t"${P.tasks[i].lead ? ` title="After a ${fmtDur(P.tasks[i].lead)} break between pomodoros"` : ''}>${timeParts(shownAt(P, i)).clock}</span>${planDots(l, i, P)}<span class="a-d${brk}">${fmtDur(P.tasks[i].mins - P.tasks[i].lead)}</span>` };
      });
      return out;
    }
    const liveKey = r && r.docId === doc.id && r.kind === 'project' && !r.isBreak && isActive(r) ? r.taskKey : null;
    const host = projHost(doc);
    const nx = !liveKey && nextTask(doc, r && r.docId === doc.id ? r.lastKey : null, doc.zoom);
    L.forEach((l) => {
      if (l.type === 'q') return qRow(l);
      if (wantsStep(L, l)) return stepHint(l);
      if (l.type === 'group') {
        out[l.line] = projectGroupRow(doc, l, R.get(l.line));
        return;
      }
      if (l.type !== 'task') return;
      const between = runOnLine(doc, l, host); if (between) { out[l.line] = between; return; }
      if (l.count == null) { out[l.line] = choreRow(doc, l, liveKey, nx); return; }
      const d = doc.progress[l.key] || 0, working = liveKey === l.key, complete = !isOpen(doc, l);
      const n = Math.max(l.count, d + (working ? 1 : 0));
      let dots = '';
      for (let k = 0; k < n; k++) dots += `<button class="dot ${k < d ? (k >= l.count ? 'over' : 'on') : l.done ? 'under' : ''} ${working && k === d ? 'cur' : ''}" data-docid="${doc.id}" data-key="${esc(l.key)}" data-i="${k}" aria-label="Pomodoro ${k + 1}"></button>`;
      if (!l.done) dots += `<button class="dot-add" data-docid="${doc.id}" data-key="${esc(l.key)}" title="Plan one more pomodoro" aria-label="Add a pomodoro to the estimate"><svg viewBox="0 0 16 16" width="9" height="9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 3v10M3 8h10"/></svg></button>`;
      const tail = working
        ? `${runCtl(r)}${livePill(r, '')}`
        : complete ? projDoneTail(doc, l, d)
        : `<button class="a-play" data-start="${esc(l.key)}" data-docid="${doc.id}" title="Start a pomodoro on this" aria-label="Start ${esc(l.title)}">${ICON.playS}</button><span class="a-d">${d}/${l.count}</span>`;
      const asking = complete && !l.done && askOpenOn(doc, l.key);
      const cls = (working ? 'now' : complete ? (l.done ? 'done' : 'due') : '') + (asking ? ' asking' : '') + (nx && nx.line === l.line ? ' next' : '');
      out[l.line] = { html: `${!complete && !working && l.count > 4 ? splitBtn(doc, l) : ''}<span class="a-dots">${dots}</span>${tail}`, cls: cls + (working && r.phase === 'paused' ? ' paused' : ''), band: working ? 'now' : asking ? 'ask' : '' };
    });
    return out;
  }
  // A project branch: done / size in its own unit (docs/MODES.md, Decided 5), whatever its steps are written in.
  function projectGroupRow(doc, l, g) {
    if (!g.f) return { html: g.open ? '' : '<span class="a-ok">✓</span>', cls: 'group' + (g.open ? '' : ' done') }; // only rest blocks
    const [done, size] = fracU(g);
    if (!g.open) {
      const [logged] = fracU({ ...g, fc: g.fl });
      return { html: `<span class="a-ok">✓</span><span class="a-d${g.fl > g.f ? ' a-over' : ''}" title="${fmtUWords(g.fl, g.u)} logged for ${fmtUWords(g.f, g.u)} planned">${logged}/${size}</span>`, cls: 'group done' };
    }
    return { html: `${sizeNote(doc, l, g)}<span class="a-bar"><i style="width:${Math.round((g.fc / g.f) * 100)}%"></i></span><span class="a-d">${done}/${size}</span>`, cls: 'group' };
  }
  // A project step written in minutes: no dots (it isn't pomodoros), a play button and its minutes; then "done?".
  function choreRow(doc, l, liveKey, nx) {
    const d = doc.progress[l.key] || 0, working = liveKey === l.key, complete = !isOpen(doc, l), b = l.isBreak ? ' b' : '';
    const tail = working
      ? `${runCtl(S.run)}${livePill(S.run, b)}`
      : complete && l.isBreak ? `<span class="a-slot"></span><span class="a-d a-ok">${fmtDur(l.mins)} ✓</span>`
      : complete ? projDoneTail(doc, l, d)
      : `<button class="a-play" data-start="${esc(l.key)}" data-docid="${doc.id}" title="Start ${fmtDur(Math.max(1, l.mins - d))} on this (${l.isBreak ? 'a rest' : 'a block, not a pomodoro'})" aria-label="Start ${esc(l.title)}">${ICON.playS}</button><span class="a-d${b}">${d ? `${fmtDur(d)}/` : ''}${fmtDur(l.mins)}</span>`;
    const asking = complete && !l.done && askOpenOn(doc, l.key);
    const cls = (working ? 'now' : complete ? (l.done || l.isBreak ? 'done' : 'due') : '') + (asking ? ' asking' : '') + (nx && nx.line === l.line ? ' next' : '');
    return { html: tail, cls, band: working ? 'now' + b : asking ? 'ask' : '' };
  }
  // The total shown next to a zoomed branch's name.
  function zoomSummary(doc, L, root) {
    const g = rollup(doc, L).get(root), l = L[root], plan = doc.kind === 'plan';
    if (l.type === 'task') return plan ? fmtDur(l.mins) + (l.count != null ? ` · ${plural(l.count, 'pomodoro')} with breaks` : '') : l.count == null ? `<b>${fmtDur(doc.progress[l.key] || 0)} / ${fmtDur(l.mins)}</b>` : `<b>${doc.progress[l.key] || 0} / ${l.count}</b> pomodoros`;
    if (!g) return 'no steps yet';
    const extra = g.fover ? ` · <span class="a-over">${fmtU(g.fover, g.u, true)} over</span>` : g.fgaps ? ` · ${fmtU(g.fgaps, g.u, true)} spare` : '';
    if (plan) return g.open ? `<b>${fmtDur(planSnapshot(doc, l.key).reduce((a, x) => a + x.mins, 0))}</b> · ${plural(g.openSteps, 'step')}${extra}` : `<b>✓</b> ${fmtDur(g.size)}`;
    if (!g.f) return 'only breaks';
    const [done, size] = fracU(g);
    return `<b>${done} / ${size}</b>${g.u === 'p' && wholeP(g.fc) && wholeP(g.f) ? ' pomodoros' : ''}${g.open ? extra : ''}`;
  }
  // Next to a parent with its own number: how its steps compare. Over is gold (information, not failure);
  // the part not broken down yet is quiet, and clicking it opens a line for the next step at the end of the branch.
  function sizeNote(doc, l, g) {
    if (!l.budget || l.done) return '';
    const w = (x) => fmtUWords(x, g.u), v = (x) => fmtU(x, g.u, true);
    if (g.fover) return `<span class="a-over a-est" title="You estimated ${w(g.fb)}. The steps add up to ${w(g.fk)}, ${w(g.fover)} more."><span class="a-est-p">+</span>${v(g.fover)}<span class="a-gap-w"> over</span></span>`;
    if (g.fgap) return `<button class="a-gap" data-split="${l.line}" data-end="1" data-docid="${doc.id}" title="You estimated ${w(g.fb)}. The steps so far add up to ${w(g.fk)}, so ${w(g.fgap)} isn't split into steps yet${doc.kind === 'plan' ? ' (only steps run)' : ''}. Click to add a step.">${v(g.fgap)}<span class="a-gap-w"> spare</span></button>`;
    return '';
  }

  // tests/outline.html loads the app with ?test and checks the roll-up through these (no effect otherwise).
  if (/[?&]test\b/.test(location.search)) {
    window.TempoTest = { state: () => S, parseLines, writeUnits, measure, pomoSegs, rollup, projectStats, planSnapshot, planSchedule, ledgerRows, answerQ, zoomSummary,
      dockHTML, budgetMarks, hlLine, toggleChecks, moveBlock, carryKeys, doneBranches, lineMarks, renderAll: () => renderAll(),
      tokenAt, resolveLink, tagIndex, tagged, litLines, backlinks, linkTextFor, tagSuggestions, starterTags, tagsHTML: () => tagsHTML(),
      editors, curDoc: () => curDoc(), select: (id) => select(id),
      nextTask, winsAnswer, syncRunFromDoc, advance, projectRunMins, restartPlan, segInfo, runEyebrow, runCardHTML, timeline, notesHTML, doneRun, askAct, wonPrimary,
      startTarget, timerCommand: (c) => timerCommand(c), focusLine: (f) => { homeEd.focusLine(f); homeEd.userAt = Date.now() + 1; }, presence: (i) => presence(i), holdsAt, cmd: (c) => cmd(c) };
    Object.assign(window.TempoTest, { dropBlock, dropDepths });
  }

  const homeEd = IS_POP ? null : makeLedger($('#ledger'), curDoc, { find: true });
  const popEd = IS_POP ? makeLedger($('#popEditor'), curDoc, { compact: true }) : null;
  // ⌘↵ follows the caret only when you put it there (a click, typing, an arrow). Where Dynadoro put it (the window
  // opening at the end of the page, ⌘T on the running line) doesn't count: then ⌘↵ starts or carries on as before.
  [homeEd, popEd].forEach((ed) => {
    if (!ed) return;
    ed.userAt = 0; ed.autoAt = 0;
    ['focusEnd', 'focusLine'].forEach((k) => { const fn = ed[k]; ed[k] = (...a) => { ed.autoAt = Date.now(); return fn(...a); }; });
    ed.ta.addEventListener('pointerdown', () => { ed.userAt = Date.now(); });
    ed.ta.addEventListener('keydown', (e) => { if (!e.metaKey && !e.ctrlKey) ed.userAt = Date.now(); });
  });

  // ───────────────────────── Home (main window) ─────────────────────────
  if (!IS_POP) {
    $('#docHead').innerHTML = `<input class="doc-title" id="docName" maxlength="60" aria-label="Name" spellcheck="false">
      <span class="doc-kind" id="docKind"></span>
      <button class="icon-btn sm" data-act="guide" id="guideBtn" title="How this works" aria-label="How this works"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6"/><path d="M12 17.2h.01"/></svg></button>
      <button class="icon-btn sm danger" data-act="deleteDoc" title="Delete" aria-label="Delete">${ICON.trash}</button>`;
  }
  function bindName(input) {
    if (!input) return;
    input.addEventListener('input', () => { const d = curDoc(); d.name = input.value; save(); renderAll(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); (IS_POP ? popEd : homeEd).focusEnd(); } });
  }
  bindName($('#docName')); bindName($('#pName'));
  function syncNameInput(input, d) {
    if (!input) return;
    if (document.activeElement !== input && input.value !== d.name) input.value = d.name;
    input.placeholder = d.kind === 'plan' ? 'Untitled plan' : 'Untitled project';
  }

  // A short, mode-specific explainer. Example readings come from the real parser,
  // so they always match the current pomodoro length.
  function guideHTML(kind) {
    const pomo = S.settings.pomo;
    const row = (code, read) => `<div class="g-row"><code>${(hlLine(code, kind))}</code><span class="g-arrow">→</span><span class="g-read">${read}</span></div>`;
    const starters = starterTags(), eg = starters.find((s) => s.name === 'deep') || starters[0];
    const startRow = starters.length ? row(`Rewrite onboarding #${eg.name}`, `tags to start with: ${starters.map((s) => `<span class="g-tag" data-t="${esc(s.name)}" title="${esc(s.hint)}">#${esc(s.name)}</span>`).join(' ')}. Type # to pick one, or make up your own. Settings → Tags changes the list`) : '';
    const plan = (code) => parse(code, 'plan')[0];
    const proj = (code) => parse(code, 'project')[0];
    const shared = (qs) => `
          ${row('  links, ideas, anything', 'a note. Any line without a time is just text. ⌘-click a link to open it')}
          ${row('    First draft - ' + (kind === 'plan' ? '30' : '2'), 'indented: a step inside the line above. Parents add up their steps')}
          ${row('✓ Outline - ' + (kind === 'plan' ? '20' : '1'), 'checked off (⌘⇧↵)')}
          ${row(qs, 'a question, answered on the right')}
          ${row('Call Priya #work/clients', 'a tag. A slash nests it under #work. ⌘-click shows only those lines; the sidebar lists every page')}
          ${startRow}
          ${row('See [[Launch]]', 'a link to another page (or [[Launch › Pricing]] for a line in it). Type [[ to pick one')}
          ${row('# later', 'a comment (a space after the #)')}`;
    const outlineFoot = `<p class="g-foot g-outline">Go deeper: <b>Tab</b> / <b>⇧Tab</b> indents a line with everything under it, <b>⌥⇧↑↓</b> moves it, or drag it by the grip that shows in its bullet's place (left or right sets its depth; a selection moves together). Click a bullet (or <b>⌘.</b>) to open that line as its own page, so only that part exists (Start then runs just that part). <b>⌘[</b>, <b>Esc</b> or the path above it goes back. The arrow beside a bullet folds. A parent's own number is its estimate: it counts until its steps add up to more (the extra shows in gold), and the part not split into steps yet shows as <i>spare</i>. In a plan only the steps run.</p>
      <p class="g-foot g-outline">The page is the timer, and every key works while you type: <b>⌘↵</b> starts from the line you're on (or carries on with the run), <b>⌘P</b> pauses, <b>⌘]</b> finishes the block, <b>⌥⌘=</b> adds 5 minutes, <b>⌥⌘P</b> twice ends it. Hover the running line for its controls. Finished early? <b>⌘D</b> (or the line's ✓) checks off the running step: the rest of its time is yours, or the next step starts now (Settings, "When you finish early"). When a block's time runs out unchecked, its line asks if it's done. If you've stepped away when the next focus block is due, it waits for you (Settings, "The next focus block"). <b>⇧⌘F</b> (or clicking the countdown) dims all but the running step; <b>⌘T</b> or the chip at the top goes back to it. <b>⌘\\</b> folds the sidebar away. All of these are in the Timer and View menus.</p>
      <p class="g-foot g-outline">Looking for something? <b>⌘F</b> finds it on this page (the rest dims, <b>↵</b> goes to the next one, <b>Esc</b> puts you there). <b>⌘F</b> again, or <b>⌥⌘F</b>, looks through every page. Words can come in any order, and <b>#tag</b> works too.</p>
      <p class="g-foot g-outline">Lost your place? <b>⌘[</b> goes back to where you just were (a page, the part of it you opened, a tag, Settings), with the caret where you left it, and <b>⇧⌘]</b> goes forward again. So do the arrows at the top${isNative ? ' and the Go menu' : ''}.</p>`;
    if (kind === 'plan') {
      const p2 = plan('Write pitch - 2p');
      return `<p class="g-lead">Write your day like a list. Blocks run back to back, top to bottom. <b>m</b> is minutes, <b>h</b> hours, <b>p</b> pomodoros, the same on every page. A number on its own is minutes here (the faint <i>m</i> after it says so).</p>
        <div class="g-rows">
          ${row('Write proposal - 20', '20 minutes in one go')}
          ${row('Deep work - 1.5h', `${fmtDur(plan('Deep work - 1.5h').mins)} (<b>h</b> for hours)`)}
          ${row('Write pitch - 2p', `${fmtDur(p2.mins)}: 2 pomodoros of ${pomo} min with a ${S.settings.short} min break between, dots and all. Then it asks if it's done. Two pomodoro lines in a row get a break between them too`)}
          ${row('break (call mom) - 5', '5 min rest. Break, lunch, walk and coffee make rest blocks')}
          ${shared('? finish')}
        </div>
        <p class="g-foot">Questions you can ask: <b>finish</b>, <b>left</b>, <b>focus</b>, <b>breaks</b>, <b>next</b>, <b>wins</b>. Want to count pomodoros across days instead? Use a <button class="g-link" data-act="newProject">project</button>.</p>
        ${outlineFoot}`;
    }
    return `<p class="g-lead">Write how big each piece of work is. <b>p</b> is pomodoros, <b>m</b> minutes, <b>h</b> hours, the same on every page. A number on its own is <b>pomodoros</b> here (the faint <i>p</i> after it says so). One pomodoro is ${pomo} minutes of focus, and a ${S.settings.short}-minute break comes between two pomodoros. Fill them in over as many days as it takes.</p>
        <div class="g-rows">
          ${row('Research - 3', `3 pomodoros, about ${fmtDur(3 * pomo)} of focus`)}
          ${row('Reply to Sam - 15m', `${fmtDur(proj('Reply to Sam - 15m').mins)} in one go: a small chore, not a pomodoro. No break before or after it, then it asks if it's done`)}
          ${row('coffee - 10', '10 min rest. Break, lunch, walk and coffee are rest blocks in minutes, on any page')}
          ${shared('? left')}
        </div>
        <div class="g-tips"><div class="g-tips-h">How many pomodoros?</div>
          <div class="g-tip"><b>1</b><span>small and clear, like an email or a quick fix</span></div>
          <div class="g-tip"><b>2–4</b><span>most real work, like a draft or a feature</span></div>
          <div class="g-tip"><b>5+</b><span>probably several tasks. Try splitting it up</span></div>
          <p class="g-foot">Click a dot to log a pomodoro, or <b>+</b> to plan one more. Questions: <b>left</b>, <b>days</b>, <b>done</b>, <b>next</b>, <b>wins</b>. Times that count the breaks between pomodoros say <i>with breaks</i>; times that don't say <i>of focus</i>.</p>
        </div>
        ${outlineFoot}`;
  }

  let lastGuide = '';
  function renderHome() {
    const d = curDoc();
    syncNameInput($('#docName'), d);
    setText('#docKind', d.kind === 'plan' ? 'Day plan' : 'Project');
    const show = S.settings.guide || !d.text.trim();
    const gk = show ? `${d.kind}:${S.settings.pomo}:${S.settings.short}:${starterTags().map((s) => s.name + s.color).join()}` : '';
    if (lastGuide !== gk) {
      lastGuide = gk;
      $('#guidePanel').innerHTML = show ? `<div class="guide"><div class="g-head"><span>${d.kind === 'plan' ? 'How day plans work' : 'How projects work'}</span>${S.settings.guide ? '<button class="icon-btn sm" data-act="guide" aria-label="Close">✕</button>' : ''}</div>${guideHTML(d.kind)}</div>` : '';
    }
    $('#guideBtn').setAttribute('aria-pressed', String(!!S.settings.guide));
    homeEd.refresh();
    renderRunChrome(d);
    renderBacklinks(d);
    renderTagView();
    renderFind();
  }

  // ─── Search (main window): the bar above the page and the every-page list (the matching is in "Search") ───
  // Psychology: looking for something is a detour from doing it. So the page never goes away while you search it (the
  // matches light up where they live, so you keep your bearings), a miss here points at the other pages that have it
  // instead of a dead end, Esc puts the caret right where you found it, and ⌥⌘↵ starts what you found.
  const findInput = $('#findQ');
  const matches = (n) => (n === 1 ? '1 match' : `${n} matches`);
  function openFind(all) {
    if (IS_POP || !findInput) return;
    if (settingsOn) { settingsOn = false; renderAll(); }
    const d = curDoc();
    if (!find) {
      // A filtered page carries its tag into the search; a short selection on one line becomes the query.
      let q = '';
      const sel = document.activeElement === homeEd.ta ? String(getSelection()) : '';
      if (sel && !sel.includes('\n') && sel.length <= 60) q = sel.trim();
      else if (tagFilter && tagFilter.docId === d.id) q = `#${tagFilter.tag} `;
      tagFilter = null; tagView = null;
      find = { q, all: !!all, cur: -1, sel: 0, from: document.activeElement === homeEd.ta ? { docId: d.id, sel: homeEd.selection() } : null };
      if (q && !all) find.cur = firstHit(d);
    } else if (all != null && all !== find.all) { find.all = all; find.sel = 0; if (!all) find.cur = firstHit(d); }
    renderAll();
    if (!find.all && find.cur >= 0) homeEd.showLine(find.cur);
    findInput.focus(); findInput.select();
  }
  // The first match at or after where you were (top of the page otherwise).
  function firstHit(d) {
    const hits = findHits(d, find.q.trim()); if (!hits.length) return -1;
    const base = find.from && find.from.docId === d.id ? find.from.sel.f0 : -1, h = hits.find((l) => l.line >= base) || hits[0];
    return h.line;
  }
  function closeFind(land) {
    if (!find) return;
    const f = find, d = curDoc(); find = null;
    renderAll();
    if (!land) return;
    if (!f.all && f.cur >= 0 && findHits(d, f.q.trim()).some((l) => l.line === f.cur)) landOn(d, f.cur, f.q);
    else if (f.from && f.from.docId === d.id) homeEd.focusSel(f.from.sel);
    else homeEd.focusEnd();
  }
  // The caret goes to the end of the first match on the line, and the line glows once.
  function landOn(d, f, q) {
    unhide(d, f, !!find); renderAll(); // still searching: the filter shows it, so folds stay as they are
    const raw = d.text.split('\n')[f] || '', lead = raw.match(LEAD_RE)[0].length, r = hitRanges(raw.slice(lead), findTerms(q))[0];
    homeEd.focusSel({ f0: f, c0: r ? lead + r[1] : Infinity });
    homeEd.flash(f);
  }
  // ↵ / ↓ / ⌘G: the next match on the page (opening a fold or leaving a zoom to show it), or the next row in the list.
  function findStep(dir) {
    if (!find) return openFind(false);
    if (find.all) { const n = $$('#findView .fv-it').length; if (n) { find.sel = (find.sel + dir + n) % n; markFindSel(true); } return; }
    const d = curDoc(), hits = findHits(d, find.q.trim()); if (!hits.length) return;
    let i = hits.findIndex((l) => l.line === find.cur);
    i = i < 0 ? (dir > 0 ? 0 : hits.length - 1) : (i + dir + hits.length) % hits.length;
    find.cur = hits[i].line;
    unhide(d, find.cur, true); renderAll();
    homeEd.showLine(find.cur);
  }
  // ↵ in the list opens the chosen row; ⌥⌘↵ opens it and starts it (here: starts the current match).
  function findGo(start) {
    if (!find) return;
    if (find.all) {
      const b = $$('#findView .fv-it')[find.sel]; if (!b) return;
      if (start && b.dataset.fgo) { const [id, f] = b.dataset.fgo.split(':'); return openResult(id, +f, true); }
      return b.click();
    }
    if (find.cur < 0) return start ? shake() : findStep(1);
    closeFind(true);
    if (start) { homeEd.userAt = Date.now() + 1; timerCommand('startLine'); }
  }
  // A line from the every-page list: its page opens, still searched (so its other matches stay lit), caret on the line.
  function openResult(id, f, start) {
    const d = docById(id); if (!d || !find) return;
    const q = find.q;
    openPage(d);
    find = { q, all: false, sel: 0, cur: -1, from: null };
    const hits = findHits(d, q.trim()), line = f >= 0 ? f : hits.length ? hits[0].line : -1;
    if (line < 0) { renderAll(); findInput.focus(); return; }
    find.cur = line;
    if (f >= 0) { landOn(d, line, q); if (start) { homeEd.userAt = Date.now() + 1; timerCommand('startLine'); } return; }
    unhide(d, line, true); renderAll(); homeEd.showLine(line); findInput.focus();
  }
  function markFindSel(scroll) {
    const its = $$('#findView .fv-it'); if (!its.length || !find) return;
    find.sel = Math.max(0, Math.min(find.sel, its.length - 1));
    its.forEach((b, i) => b.classList.toggle('on', i === find.sel));
    if (scroll) its[find.sel].scrollIntoView({ block: 'nearest' });
  }
  function renderFind() {
    const bar = $('#find'); if (!bar) return;
    bar.classList.toggle('on', !!find);
    $('#doc').classList.toggle('findall', !!find && find.all);
    if (!find) { bar.classList.remove('hits', 'miss'); setHTML('#findView', ''); return; }
    const d = curDoc(), q = find.q.trim(), terms = findTerms(q);
    if (findInput.value !== find.q) findInput.value = find.q;
    findInput.placeholder = find.all ? 'Search every page' : 'Find on this page';
    const here = terms.length ? findHits(d, q) : [];
    const groups = terms.length ? S.docs.map((x) => ({ doc: x, lines: findHits(x, q) })).filter((g) => g.lines.length) : [];
    const total = groups.reduce((a, g) => a + g.lines.length, 0), i = here.findIndex((l) => l.line === find.cur);
    setText('#findN', !terms.length ? '' : find.all ? (total ? `${matches(total)} on ${plural(groups.length, 'page')}` : 'No matches')
      : here.length ? (i >= 0 ? `${i + 1} of ${here.length}` : matches(here.length)) : 'Not on this page');
    $('#findPage').setAttribute('aria-pressed', String(!find.all));
    $('#findAll').setAttribute('aria-pressed', String(find.all));
    setText('#findAllN', total ? String(total) : '');
    // Nothing here but something elsewhere: the way there lights up.
    $('#findAll').classList.toggle('lead', !find.all && !here.length && total > 0);
    $$('#find [data-fd="prev"], #find [data-fd="next"]').forEach((b) => { b.disabled = find.all || !here.length; });
    bar.classList.toggle('hits', !find.all && i >= 0);
    bar.classList.toggle('miss', !!terms.length && (find.all ? !total : !here.length));
    if (find.all) renderFindView(d, q, terms, groups); else setHTML('#findView', '');
  }
  // When a page was last touched, said the way you'd say it: "just now", "12 min ago", "yesterday".
  function ago(t) {
    const m = Math.round((Date.now() - (t || 0)) / 60000);
    if (!t || m < 0) return '';
    if (m < 1) return 'just now';
    if (m < 60) return `${m} min ago`;
    if (m < 24 * 60) return `${Math.round(m / 60)}h ago`;
    const days = Math.round(m / 1440);
    return days === 1 ? 'yesterday' : days < 7 ? `${days} days ago` : new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  const FV_GLYPH = {
    plan: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 2"/></svg>',
    project: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><circle cx="6" cy="12" r="2.3"/><circle cx="12" cy="12" r="2.3"/><circle cx="18" cy="12" r="2.3" opacity=".4"/></svg>',
  };
  const glyph = (x) => `<span class="fv-glyph ${x.kind}" aria-hidden="true">${FV_GLYPH[x.kind] || FV_GLYPH.project}</span>`;
  function renderFindView(d, q, terms, groups) {
    const kind = (x) => (x.kind === 'plan' ? 'Plan' : 'Project');
    const pageRow = (x) => `<button class="fv-it fv-page" data-fpage="${x.id}">${glyph(x)}<span class="fv-ptext"><span class="fv-pname">${markHTML(esc(docName(x)), hitRanges(docName(x), terms))}</span><span class="fv-kind">${x === d ? 'Open now' : [kind(x), ago(x.updated) && `edited ${ago(x.updated)}`].filter(Boolean).join(' · ')}</span></span></button>`;
    let h = '';
    if (!terms.length) {
      // Before you type: the pages you touched last, so the list is already useful as a way to switch.
      const recent = [...S.docs].sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 8);
      h = `<div class="fv-label">Recent</div>${recent.map(pageRow).join('')}
        <p class="fv-hint">Type to look through every page. Words can come in any order, and case and accents don’t matter. <code>#tag</code> keeps to a tag; <code>"two words"</code> keeps words together.</p>`;
    } else {
      const pages = findPages(q);
      if (pages.length) h += `<div class="fv-label">Pages</div>${pages.map(pageRow).join('')}`;
      if (pages.length && groups.length) h += `<div class="fv-label" style="margin-top:20px">Lines</div>`;
      // Most recently edited first: what you're looking for is usually what you were just working on.
      h += [...groups].sort((a, b) => (b.doc.updated || 0) - (a.doc.updated || 0)).map((g) => {
        const raw = g.doc.text.split('\n'), MAX = 6, more = g.lines.length - MAX;
        return `<div class="fv-group"><button class="fv-gh" data-fon="${g.doc.id}" title="Open ${esc(docName(g.doc))}, showing only what matches">${glyph(g.doc)}<b>${esc(docName(g.doc))}</b><i>${kind(g.doc)}</i><span class="fv-cnt">${matches(g.lines.length)}</span></button>
          <div class="fv-res">${g.lines.slice(0, MAX).map((l) => {
            const t = (raw[l.line] || '').trim(), path = l.path.map(plainText).join(' › ');
            return `<button class="fv-it tv-line${l.done ? ' done' : ''}" data-fgo="${g.doc.id}:${l.line}">${path ? `<span class="tv-path">${markHTML(esc(path), hitRanges(path, terms))}</span>` : ''}<span class="tv-text">${markHTML(hlLine(t, g.doc.kind), hitRanges(t, terms))}</span></button>`;
          }).join('')}
          ${more > 0 ? `<button class="fv-it fv-more" data-fon="${g.doc.id}">${more === 1 ? '1 more' : `${more} more`} on this page</button>` : ''}</div></div>`;
      }).join('');
      if (!pages.length && !groups.length) h += `<div class="fv-empty"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8.5 10.5h4"/></svg><b>Nothing matches “${esc(q)}”</b><span>${terms.length > 1 ? 'Fewer words may find it.' : 'Try a shorter word, or part of one.'}</span></div>`;
    }
    h += `<p class="fv-keys"><span><kbd>↑</kbd><kbd>↓</kbd> choose</span><span><kbd>↵</kbd> open</span><span><kbd>⌥⌘↵</kbd> start it</span><span><kbd>esc</kbd> back to the page</span></p>`;
    setHTML('#findView', h);
    markFindSel(false);
  }
  if (!IS_POP && findInput) {
    findInput.addEventListener('input', () => {
      if (!find) return;
      find.q = findInput.value; find.sel = 0;
      // The page answers as you type: the first match from where you were becomes the current one.
      if (!find.all) find.cur = firstHit(curDoc());
      renderAll();
      if (!find.all && find.cur >= 0) homeEd.showLine(find.cur);
    });
    findInput.addEventListener('keydown', (e) => {
      if (!find || e.isComposing) return;
      const mod = e.metaKey || e.ctrlKey;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind(true); }
      else if (e.key === 'Enter' && mod && e.altKey) { e.preventDefault(); e.stopPropagation(); findGo(true); }
      else if (e.key === 'Enter' && !mod && !e.altKey) { e.preventDefault(); if (find.all && !e.shiftKey) findGo(false); else findStep(e.shiftKey ? -1 : 1); }
      else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !mod && !e.altKey && !e.shiftKey) { e.preventDefault(); findStep(e.key === 'ArrowDown' ? 1 : -1); }
    });
    // The bar's buttons don't take the focus from the field.
    $('#find').addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
    $('#find').addEventListener('click', (e) => {
      const b = e.target.closest('[data-fd]'); if (!b || !find) return;
      const a = b.dataset.fd;
      if (a === 'close') return closeFind(true);
      if (a === 'prev' || a === 'next') return findStep(a === 'next' ? 1 : -1);
      openFind(a === 'all');
    });
  }

  // Under the page: the lines elsewhere that link here. Notes become a web you can walk through.
  function renderBacklinks(d) {
    const bl = backlinks(d);
    setHTML('#backlinks', bl.length ? `<div class="bl"><div class="bl-head">Linked from ${plural(bl.length, 'place')}</div>${bl.map((x) => {
      const where = [docName(x.doc), ...x.line.path.map(plainText)].join(' › ');
      const raw = x.doc.text.split('\n')[x.line.line] || '';
      return `<button class="bl-row" data-goto="${x.doc.id}:${x.line.line}"><span class="bl-where">${esc(where)}${x.target ? ` <i>→ ${esc(plainText(x.target.title).replace(TAG_RE, '$1').trim())}</i>` : ''}</span><span class="bl-text">${hlLine(raw.trim(), x.doc.kind)}</span></button>`;
    }).join('')}</div>` : '');
  }
  // The main window's list of every line with a tag, page by page (from the sidebar, or "Every page" on a filtered page).
  function renderTagView() {
    $('#doc').classList.toggle('tagmode', !!tagView);
    if (!tagView) { setHTML('#tagView', ''); return; }
    const groups = tagged(tagView), n = groups.reduce((a, g) => a + g.lines.length, 0);
    const kids = tagIndex().filter(([t]) => t.startsWith(tagView + '/') && !t.slice(tagView.length + 1).includes('/'));
    const parent = tagView.includes('/') ? tagView.slice(0, tagView.lastIndexOf('/')) : null, st = starterOf(tagView);
    setHTML('#tagView', `<header class="tv-head">
        <div class="tv-title" data-t="${esc(tagView)}">${parent ? `<button class="tv-up" data-tag="${esc(parent)}">#${esc(parent)}</button><span class="tv-sep">/</span><span>${esc(tagView.slice(parent.length + 1))}</span>` : `#${esc(tagView)}`}</div>
        <span class="tv-n">${n ? `${plural(n, 'line')} on ${plural(groups.length, 'page')}` : 'No lines have this tag now'}</span>
        <button class="icon-btn sm" data-act="closeTag" title="Back to the page (Esc)" aria-label="Back to the page"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </header>
      ${st && st.hint ? `<p class="tv-hint">${esc(st.hint)}</p>` : ''}
      ${!n ? `<p class="tv-empty">Add <span class="tv-eg" data-t="${esc(tagView)}">#${esc(tagView)}</span> to any line, in a plan or a project, and it shows up here.</p>` : ''}
      ${kids.length ? `<div class="tv-kids">${kids.map(([t, c]) => `<button class="tv-kid" data-tag="${esc(t)}" data-t="${esc(t)}">#${esc(t)} <span>${c}</span></button>`).join('')}</div>` : ''}
      ${groups.map((g) => `<div class="tv-page"><button class="tv-pname" data-goto="${g.doc.id}:-1" data-tagfilter="${esc(tagView)}">${esc(docName(g.doc))}<span>${g.doc.kind === 'plan' ? 'Plan' : 'Project'}</span></button>
        ${g.lines.map((l) => `<button class="tv-line${l.done ? ' done' : ''}" data-goto="${g.doc.id}:${l.line}" data-tagfilter="${esc(tagView)}">${l.path.length ? `<span class="tv-path">${esc(l.path.map(plainText).join(' › '))}</span>` : ''}<span class="tv-text">${(hlLine((g.doc.text.split('\n')[l.line] || '').trim(), g.doc.kind))}</span></button>`).join('')}</div>`).join('')}`);
  }

  // ─── The page's own chrome, now that there's no dock (docs/PRODUCT.md, "The run lives on its line") ───
  // The run is read and steered on its line. What the dock did besides that now lives where it belongs:
  // - the page's total and how to start it: a quiet line under the title (#docSum), with ⌘↵ named on it;
  // - how a run ended (the plan's summary, a project done, nothing left to start): the last thing on the page (#pageEnd);
  // - a question about a line you can't see: also at the end of the page, where the dock carried it;
  // - the run, when its line is out of sight (another page, scrolled away, a tag view, Settings): a chip in the top bar;
  // - a passing note with one action (roll on): a toast.
  function renderRunChrome(d) {
    setHTML('#docSum', pageSumHTML(d));
    const r = S.run, here = !!r && r.docId === d.id;
    const endCard = here && (r.phase === 'done' || (r.phase === 'ready' && !projHost(d))) ? betweenHTML(r, d, 'dock', true) : '';
    const pe = $('#pageEnd'), html = notesHTML('dock', 'ask') + endCard;
    if (pe._html !== html && !pe.querySelector('[data-armed]')) { pe._html = html; pe.innerHTML = html; }
    const tt = $('#toast'), th = notesHTML('dock', 'toast');
    if (tt._html !== th) { tt._html = th; tt.innerHTML = th; tt.classList.toggle('on', !!th); }
    renderChip();
  }
  // Under the title: what the page adds up to, and the one way to start it (or carry on).
  function pageSumHTML(d) {
    const r = S.run, here = !!r && r.docId === d.id;
    const k = `<kbd>⌘↵</kbd>`;
    if (d.kind === 'plan') {
      const P = planSchedule(d); if (!P.tasks.length) return '';
      const zt = d.zoom && !P.live && !P.finished ? scopeTitle(d, d.zoom) : '';
      const sum = P.live ? `<b>${fmtDur(Math.ceil((P.endT - Date.now()) / 60000))} left</b> · done by ${fmtTime(P.endT)}`
        : `<b>${fmtDur(P.total)}</b> · ${plural(P.tasks.length, 'block')} · done by ${fmtTime(P.endT)} if you start now`;
      const act = P.live ? `<button class="link-btn danger" data-act="restartPlan" data-docid="${d.id}">Restart plan</button>`
        : here && r.phase === 'done' ? '' : `<button class="ds-go" data-act="startHere" title="Starts from the line the caret is on">${ICON.playS}${zt ? `Start ${esc(zt)}` : 'Start'}${k}</button>`;
      return `<span class="ds-sum">${sum}</span>${act}`;
    }
    const st = projectStats(d, d.zoom); if (!st.any) return '';
    const [done, size] = pageFrac(st);
    const busy = here && (isActive(r) || r.phase === 'ready');
    const nxt = !busy && nextTask(d, here ? r.lastKey : null, d.zoom);
    const sum = `<b>${done} / ${size}</b>${wholeP(st.fc) && wholeP(st.f) ? ' pomodoros' : ''} · ${fmtDur(st.fleft)} of focus left`;
    const act = (st.done ? `<button class="link-btn danger" data-act="resetProg" data-docid="${d.id}">Reset</button>` : '')
      + (nxt ? `<button class="ds-go" data-act="startHere" title="Starts the step the caret is on, or the next one">${ICON.playS}Start${k}</button>` : !busy && st.open ? '<span class="ds-note">Add a step to start</span>' : '');
    return `<span class="ds-sum">${sum}</span>${act}`;
  }
  // The run's chip in the top bar, shown only when its line isn't in front of you.
  let chipSig = '';
  function renderChip() {
    if (IS_POP) return;
    const el = $('#runChip'), r = S.run, act = isActive(r);
    const doc = r && docById(r.docId);
    const onPage = doc && !settingsOn && !tagView && !(find && find.all) && S.current === doc.id;
    const live = onPage && $('#ledger .ans-row.now');
    let seen = false;
    if (live) { const b = live.getBoundingClientRect(); seen = b.bottom > 70 && b.top < innerHeight - 10; }
    const show = !!doc && (act || r.phase === 'ready') && !seen;
    const seg = act ? segInfo() : null;
    const sig = show ? `${r.phase}|${r.held ? 1 : 0}|${seg ? seg.title + seg.isBreak : ''}|${doc.id !== S.current ? docName(doc) : ''}` : '';
    if (sig === chipSig) return;
    chipSig = sig; el.hidden = !show; if (!show) return;
    const where = doc.id !== S.current ? `<i>${esc(docName(doc))}</i>` : '';
    el.className = `run-chip${seg && seg.isBreak ? ' b' : ''}${r.phase !== 'running' || r.held ? ' idle' : ''}`;
    el.title = 'Go to the running line  ⌘T';
    el.innerHTML = act && !r.held
      ? `<span class="rcp-dot"></span><b data-live="clock"></b><span class="rcp-t">${esc(seg.title)}</span>${where}`
      : `<span class="rcp-dot"></span><span class="rcp-t">${r.held ? `${esc(seg.title)} is ready` : 'Ready for the next one'}</span>${where}`;
    renderTick();
  }
  if (!IS_POP) addEventListener('scroll', () => requestAnimationFrame(renderChip), { passive: true });

  // The menu bar panel's summary and start button (the main window's are under the title and on the lines).
  function dockHTML(d, withRun) {
    const r = S.run, here = !!r && r.docId === d.id;
    const notes = withRun ? notesHTML('dock') : '';
    const card = withRun && r ? runCardHTML(r, d) : '';
    const stack = notes ? `<div class="dock-stack">${notes}${card}</div>` : card;
    // Between blocks on this page the card holds the actions (Start the break, Run it again), so the dock's own button steps aside.
    const between = withRun && here && !isActive(r);
    let sum = '', btn = '';
    if (d.kind === 'plan') {
      const P = planSchedule(d);
      if (P.tasks.length) {
        sum = P.live
          ? `<b>${fmtDur(Math.ceil((P.endT - Date.now()) / 60000))} left</b><span>done by ${fmtTime(P.endT)}</span>`
          : `<b>${fmtDur(P.total)}</b><span>${plural(P.tasks.length, 'block')} · done by ${fmtTime(P.endT)}</span>`;
      }
      // Zoomed in, Start runs just that branch.
      const zt = d.zoom && !P.live && !P.finished ? scopeTitle(d, d.zoom) : '';
      btn = P.live
        ? `<button class="link-btn danger" data-act="restartPlan" data-docid="${d.id}">Restart plan</button>`
        : between ? '' : `<button class="primary small" data-act="startPlan" data-docid="${d.id}" ${P.tasks.length ? '' : 'disabled'}>${P.finished ? 'Run it again' : zt ? `Start · ${esc(zt)}` : 'Start plan'}<kbd>⌘↵</kbd></button>`;
    } else {
      const st = projectStats(d, d.zoom);
      const liveHere = here && r.kind === 'project' && isActive(r) && !r.isBreak;
      const nxt = nextTask(d, here ? r.lastKey : null, d.zoom);
      if (st.any) sum = projectSum(st);
      // While the card asks "Is it done?", the question leads: Start steps aside until it's answered.
      btn = (st.done ? `<button class="link-btn danger" data-act="resetProg" data-docid="${d.id}">Reset</button>` : '') + (liveHere || between || (withRun && here && r.ask) ? ''
        : `<button class="primary small" data-act="startNext" data-docid="${d.id}" ${nxt ? '' : 'disabled'}>${nxt ? `Start · ${esc(nxt.title)}` : st.open ? 'Add a step to start' : st.any ? 'All done ✦' : 'Start'}<kbd>⌘↵</kbd></button>`);
    }
    return `${stack}<div class="dock-sum">${sum}</div><div class="dock-act">${btn}</div>`;
  }

  // The dock's summary of a project: pomodoros done of planned (and minutes, when it has lines in minutes), and focus left.
  // Read like a parent with no number: everything in pomodoros, plus leftover minutes (`1p 20m / 10p 5m`).
  const pageFrac = (st) => fracU({ u: 'p', fc: st.fc, f: st.f });
  function projectSum(st) {
    const [done, size] = pageFrac(st);
    return `<b>${done} / ${size}</b><span>${wholeP(st.fc) && wholeP(st.f) ? 'pomodoros · ' : ''}${fmtDur(st.fleft)} of focus left</span>`;
  }
  // The tags in use, nested by "/": #work/clients sits under #work. Then, faintly, the starter tags not used yet
  // (count 0), so the feature can be found before it's used; Hide (or Settings → Tags) puts them away.
  function tagsHTML() {
    const tags = tagIndex(), inUse = new Set(tags.map(([t]) => t));
    const spare = S.settings.tagStarters === false ? [] : starterTags().filter((s) => !inUse.has(s.name));
    if (!tags.length && !spare.length) return '';
    const row = (t, n, cls, title) => {
      const depth = t.split('/').length - 1, leaf = t.split('/').pop();
      return `<button class="side-tag${cls}" data-tag="${esc(t)}" data-t="${esc(t)}" style="--d:${depth}" title="${esc(title)}" aria-current="${tagView === t}"><span class="st-name">${depth ? '' : '#'}${esc(leaf)}</span><span class="st-n">${n}</span></button>`;
    };
    return `<div class="side-tags"><div class="side-label"><span>Tags</span>${spare.length ? '<button class="side-add st-hide" data-act="hideStarterTags" title="Hide the suggested tags you haven’t used (Settings → Tags brings them back)">Hide</button>' : ''}</div>${
      tags.map(([t, n]) => { const s = starterOf(t); return row(t, n, '', `#${t}${s && s.hint ? ` · ${s.hint}` : ''}`); }).join('')}${
      spare.map((s) => row(s.name, 0, ' starter', `#${s.name}${s.hint ? ` · ${s.hint}` : ''}. Type it on any line to use it`)).join('')}</div>`;
  }
  function renderSide() {
    const C = 2 * Math.PI * 8, order = sidebarOrder();
    const item = (d) => {
      const r = S.run, live = !!r && r.docId === d.id && r.phase !== 'done';
      let frac = 0, sub;
      if (d.kind === 'plan') {
        // What Start would run, so it matches the dock.
        const v = planSnapshot(d, null);
        if (live && r.kind === 'plan') { frac = r.index / Math.max(1, r.items.length); sub = `Block ${r.index + 1} of ${r.items.length}`; }
        else sub = v.length ? `${fmtDur(v.reduce((a, x) => a + x.mins, 0))} · ${plural(v.length, 'block')}` : 'Empty';
      } else {
        const st = projectStats(d);
        frac = st.f ? st.fc / st.f : 0;
        sub = !st.any ? 'Empty' : `${pageFrac(st).join(' of ')}${wholeP(st.fc) && wholeP(st.f) ? ` pomodoro${Math.round(st.f / S.settings.pomo) === 1 ? '' : 's'}` : ''}`;
      }
      // The tooltip is what the collapsed rail shows: the name, where it stands and its ⌘ number.
      const n = order.indexOf(d) + 1;
      return `<button class="side-item ${live ? 'live' : ''}" data-doc="${d.id}" aria-current="${!tagView && !settingsOn && d.id === S.current}" title="${esc(docName(d))} · ${esc(sub)}${n <= 9 ? `  ⌘${n}` : ''}">
        <span class="side-ring"><svg class="mini-ring" viewBox="0 0 20 20"><circle class="mr-track" cx="10" cy="10" r="8"/><circle class="mr-prog ${frac ? '' : 'zero'}" cx="10" cy="10" r="8" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}"/></svg></span>
        <span class="side-text"><span class="side-name">${esc(docName(d))}</span><span class="side-sub">${esc(sub)}</span></span>
        <span class="side-meta">${live && isActive(r) ? `<span data-live="clock">${fmtClock(remainingMs())}</span>` : ''}</span></button>`;
    };
    const plans = S.docs.filter((d) => d.kind === 'plan'), projects = S.docs.filter((d) => d.kind === 'project');
    setHTML('#sideList',
      `<div class="side-label"><span>Plans</span><button class="side-add" data-act="newPlan" title="New plan  ⌘N" aria-label="New plan">+<span class="lbl">Plan</span></button></div>
      ${plans.map(item).join('') || '<button class="side-empty" data-act="newPlan">+ New plan</button>'}
      <div class="side-label"><span>Projects</span><button class="side-add" data-act="newProject" title="New project  ⇧⌘N" aria-label="New project">+<span class="lbl">Project</span></button></div>
      ${projects.map(item).join('') || '<button class="side-empty" data-act="newProject">+ New project</button>'}
      ${tagsHTML()}
      ${UPD && (UPD.status === 'available' || UPD.status === 'downloading') ? `<button class="side-update" data-act="settings"><span>Dynadoro ${esc(UPD.latest)} is ready</span><b>Update</b></button>` : ''}`);
  }

  // The sidebar folds away (⌘\, ⌃⌘S, View → Hide Sidebar, or the button by the traffic lights) into a rail of page
  // rings: the page gets the width, and you still see which pages exist, which one is running and how far each has
  // come, with ⌘1–9 on each ring's tooltip. Below 780px it hides by itself and opens over the page when asked.
  const narrowMQ = matchMedia('(max-width: 780px)');
  let sentSide = null;
  const sideShown = () => (narrowMQ.matches ? document.body.classList.contains('side-over') : !S.settings.sideHidden);
  function toggleSide(on) {
    if (IS_POP) return;
    on = on == null ? !sideShown() : on;
    if (narrowMQ.matches) document.body.classList.toggle('side-over', on);
    else if (on === S.settings.sideHidden) { S.settings.sideHidden = !on; save(); steadyCaret(applySide); }
    applySide();
  }
  function applySide() {
    if (IS_POP) return;
    const b = document.body;
    b.classList.toggle('side-hidden', !!S.settings.sideHidden);
    if (!narrowMQ.matches) b.classList.remove('side-over');
    const shown = sideShown(), btn = $('#sideBtn');
    btn.setAttribute('aria-expanded', String(shown));
    btn.title = `${shown ? 'Hide' : 'Show'} sidebar  ⌘\\`;
    $('#side').inert = narrowMQ.matches && !shown;
    if (sentSide !== shown) { sentSide = shown; native({ type: 'sidebar', shown }); }
  }
  if (!IS_POP) (narrowMQ.addEventListener ? narrowMQ.addEventListener('change', applySide) : narrowMQ.addListener(applySide));
  // While the page widens or narrows, lines re-wrap; keep the caret (or the running line) where your eyes are.
  function steadyCaret(fn) {
    const pick = () => (document.activeElement === homeEd.ta && $('#ledger .lg-caret')) || $('#ledger [data-act="openFocus"]');
    const el = pick(), y0 = el && el.getBoundingClientRect().top;
    fn();
    if (el == null || y0 == null) return;
    const t0 = performance.now();
    (function hold() {
      const e = pick(); if (!e) return;
      const dy = e.getBoundingClientRect().top - y0;
      if (Math.abs(dy) > 0.5) scrollBy(0, dy);
      if (performance.now() - t0 < 320) requestAnimationFrame(hold);
    })();
  }

  // Two-step confirm for destructive actions, no modal needed.
  function arm(btn, label, fn) {
    if (btn.dataset.armed) { delete btn.dataset.armed; btn.classList.remove('armed'); if (btn._old != null) btn.innerHTML = btn._old; fn(); return; }
    btn._old = btn.innerHTML; btn.dataset.armed = '1'; btn.classList.add('armed'); btn.textContent = label;
    setTimeout(() => { if (btn.isConnected && btn.dataset.armed) { delete btn.dataset.armed; btn.classList.remove('armed'); btn.innerHTML = btn._old; } }, 3000);
  }
  function shake() {
    const el = $(IS_POP ? '#pBelow' : '#ledger'); if (!el) return;
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 450);
  }

  // ───────────────────────── Run on the page ─────────────────────────
  // There is no timer page (the owner asked for this, Dec 2026): the page is the timer. The running line counts
  // down and fills; the dock is the one calm readout, with every control; focus mode quiets the rest of the page;
  // between blocks the dock asks what's next. The mini timer (⇧⌘M) is the only other view of a run.
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The page line a run is on: the plan's block, or the project's step (none during a project's break).
  function runTaskLine(r, doc) {
    if (!doc || !isActive(r)) return -1;
    if (r.kind === 'plan') { const it = r.items && r.items[r.index]; const t = it && parse(doc.text, 'plan').find((x) => x.key === it.key); return t ? t.line : -1; }
    const t = !r.isBreak && projectTasks(doc).find((x) => x.key === r.taskKey);
    return t ? t.line : -1;
  }
  // Bring the running line into view: on its page, outside a zoom that hides it, its folded parents open.
  // `caret` also puts the caret at the end of it (launch, ⌘T), so typing carries on right there.
  // Make a page's line visible in the main window: its page, out of a zoom that hides it, its parents unfolded.
  function showLine(doc, f) {
    settingsOn = false;
    if (tagView || S.current !== doc.id) { tagView = null; if (tagFilter && tagFilter.docId !== doc.id) tagFilter = null; S.current = doc.id; save(); }
    if (f < 0) return;
    keepDone(doc, f);
    const L = parseLines(doc.text, doc.kind), rg = doc.zoom ? scopeRange(L, doc.zoom) : null;
    if (doc.zoom && !(rg && f >= rg[2] && f <= rg[1])) setZoom(doc, null);
    let open = false;
    for (let a = L[f].parent; a >= 0; a = L[a].parent) if (doc.folded && doc.folded[L[a].key]) { delete doc.folded[L[a].key]; open = true; }
    if (open) viewChanged(doc);
  }
  function revealRun(caret) {
    const r = S.run; if (IS_POP || !r) return;
    const doc = docById(r.docId); if (!doc) return;
    const f = runTaskLine(r, doc);
    showLine(doc, f);
    renderAll();
    if (caret && f >= 0) homeEd.focusLine(f);
    requestAnimationFrame(() => scrollToRun());
  }
  // Scroll only when the running line is out of sight (or hidden behind the dock).
  function scrollToRun() {
    const el = $('#ledger .ans-row.now'); if (!el) return;
    const b = el.getBoundingClientRect();
    if (b.top < 120 || b.bottom > innerHeight - 24) el.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
  }
  // A calm "it's started" when a block begins (the old timer's ring jump): the running line's band and the dock
  // breathe out once, and the line comes into view unless you're typing somewhere on the page.
  let runSig = null;
  function watchRun() {
    const r = S.run, sig = isActive(r) ? `${r.docId}|${r.startedAt}|${r.kind === 'plan' ? r.index : `${r.taskKey}|${r.isBreak}`}` : '';
    if (sig === runSig) return;
    const first = runSig === null; runSig = sig;
    if (!sig || first || IS_POP) return;
    settle();
    const typing = document.activeElement === homeEd.ta && Date.now() - (typedAt.get(r.docId) || 0) < 4000;
    if (!typing && !tagView && S.current === r.docId) requestAnimationFrame(() => scrollToRun());
  }
  function settle() {
    if (IS_POP) return;
    ['#ledger'].forEach((s) => { const el = $(s); el.classList.remove('settle'); void el.offsetWidth; el.classList.add('settle'); clearTimeout(el._st); el._st = setTimeout(() => el.classList.remove('settle'), 1400); });
  }

  // Focus mode (⇧⌘F, or click the countdown on the running line): everything but the running step, its notes and
  // the lines it sits under fades back. Chosen over zooming in: zoom is saved view state that also decides what
  // Start runs, and it would have to hop to every next block; dimming keeps the page still and the rest one glance away.
  const focusOn = (doc) => !!S.settings.focusMode && runTaskLine(S.run, doc) >= 0 && S.run.docId === doc.id;
  function focusLit(doc) {
    const L = parseLines(doc.text, doc.kind), f = runTaskLine(S.run, doc), lit = new Set();
    let i = f; for (; i <= L[f].end; i++) lit.add(i);
    for (; i < L.length && L[i].type === 'note' && L[i].ind >= L[f].ind; i++) lit.add(i); // notes written right under it
    for (let a = L[f].parent; a >= 0; a = L[a].parent) lit.add(a);
    return lit;
  }
  function toggleFocusMode(on) {
    on = on == null ? !S.settings.focusMode : on;
    S.settings.focusMode = on; save();
    hint(on ? (isActive(S.run) ? 'Focus mode · only the running step' : 'Focus mode is on for the next block') : 'Focus mode off');
    if (on && !IS_POP && isActive(S.run)) revealRun(); else renderAll();
  }
  let sentFocus = null;
  function markFocus() {
    const el = $(IS_POP ? '#popEditor' : '#ledger'); if (el) el.classList.toggle('focusing', focusOn(curDoc()));
    if (!IS_POP && sentFocus !== !!S.settings.focusMode) { sentFocus = !!S.settings.focusMode; native({ type: 'focusMode', on: sentFocus }); } // the menu's tick

    if (!IS_POP && sentHide !== !!S.settings.hideDone) { sentHide = !!S.settings.hideDone; native({ type: 'hideDone', on: sentHide }); }
  }
  let sentHide = null;

  // A small pill at the bottom of the window: "press again", focus mode on/off.
  function hint(text) {
    let p = $('#hintPill'); if (!p) { p = document.createElement('div'); p.id = 'hintPill'; p.className = 'zoom-pill hint-pill'; document.body.appendChild(p); }
    p.textContent = text; p.classList.add('on');
    clearTimeout(p._t); p._t = setTimeout(() => p.classList.remove('on'), 1800);
  }
  // Keys that would throw work away ask twice: the second press within 3s does it.
  let pressed = { k: '', t: 0 };
  function twice(k, msg) {
    if (pressed.k === k && Date.now() - pressed.t < 3000) { pressed = { k: '', t: 0 }; return true; }
    pressed = { k, t: Date.now() }; hint(msg); return false;
  }
  // ⌥⌘P ends a running timer (press it twice), or clears a finished one. Not ⌥⌘.: the editor owns ⌘. (zoom).
  function endRun() {
    const r = S.run; if (!r) return;
    if (!isActive(r)) return readyAction('clear');
    if (twice('end', 'Press ⌥⌘P again to end the timer')) cmd('stop');
  }

  // ─── Where Start starts (docs/PRODUCT.md, "Starting where you are") ───
  // ⌘↵ starts where you are: the caret's line decides. A step starts that step (a plan runs on from it, the blocks above
  // count as behind you); a parent starts its first open step and stays inside it; a note starts the step it's under;
  // a line between steps starts the next step below it; a done step, the next open one after it. With the caret off
  // the page (or nothing open below it) the page starts from the top, as before. If a run is already here, ⌘↵ on its
  // line carries on with it (resume, start the block that's waiting, spend won time); on another step it switches,
  // asking for a second press only when that would cut a running block short.
  function startTarget(d, f) {
    if (!d || f < 0) return null;
    const L = parseLines(d.text, d.kind); if (!L[f]) return null;
    let l = L[f];
    while (l && l.type !== 'task' && l.type !== 'group' && l.parent >= 0) l = L[l.parent];
    const zr = d.zoom ? scopeRange(L, d.zoom) : null, inZoom = (x) => !zr || inRange(zr, x.line);
    if (d.kind === 'project') {
      if (l.type === 'group') { const n = nextTask(d, null, l.key); return n ? { step: n, within: l.key, title: n.title } : null; }
      if (l.type === 'task' && isOpen(d, l)) return { step: l, title: l.title };
      const n = L.find((x) => x.type === 'task' && x.line > f && inZoom(x) && isOpen(d, x));
      return n ? { step: n, title: n.title } : null;
    }
    if (l.type === 'group') { const items = planSnapshot(d, l.key); return items.length ? { group: l, line: items[0].line, title: l.title } : null; }
    const items = planSnapshot(d, d.zoom);
    let i = l.type === 'task' ? items.findIndex((x) => x.line === l.line) : -1;
    if (i < 0) i = items.findIndex((x) => x.line > f);
    return i >= 0 ? { index: i, line: items[i].line, title: items[i].title } : null;
  }
  // Is that where the run on this page already is (or is about to be)?
  function targetIsRun(d, r, t) {
    if (d.kind === 'project') {
      if (r.phase === 'ready') { const n = nextTask(d, r.lastKey, r.scope); return !!n && n.key === t.step.key && !t.within; }
      return !r.isBreak && r.taskKey === t.step.key;
    }
    const cur = runTaskLine(r, d);
    if (t.group) { const L = parseLines(d.text, d.kind); return cur > t.group.line && cur <= L[t.group.line].end; }
    return cur >= 0 && cur === t.line;
  }
  function startKey() {
    const d = curDoc(), r = S.run; if (!d) return;
    const ed = IS_POP ? popEd : homeEd, placed = ed && ed.userAt >= ed.autoAt;
    const t = placed ? startTarget(d, caretLine(ed)) : null, here = !!r && r.docId === d.id;
    if (here && (isActive(r) || r.phase === 'ready') && (!t || targetIsRun(d, r, t))) {
      if (r.phase === 'ready') return readyPrimary();
      if (r.won) return wonPrimary();
      if (r.phase === 'paused') return cmd('toggle');
      return revealRun();
    }
    if (!t) {
      if (busyRun() && !here && !twice('start', `A block is running on ${docName(docById(r.docId))}. Press ⌘↵ again to start this page instead`)) return;
      return startCurrent();
    }
    startAt(d, t);
  }
  // Start a target (from ⌘↵, or a line's play button `btn`, which confirms in place).
  function startAt(d, t, btn) {
    const go = () => {
      if (d.kind === 'project') return startPomodoro(d.id, t.step.key, null, t.within);
      if (t.group) return restartPlan(d.id, t.group.key);
      restartPlan(d.id, d.zoom, t.index);
    };
    if (busyRun()) {
      if (btn) return arm(btn, 'Switch?', go);
      if (!twice('start', `A block is running. Press ⌘↵ again to start ${plainText(t.title || '')} instead`)) return;
    }
    go();
  }
  function caretLine(ed) {
    if (!ed) return -1;
    if (ed.caretLine) return ed.caretLine();
    if (document.activeElement !== ed.ta || !ed.view || ed.view.empty) return -1;
    const k = ed.ta.value.slice(0, ed.ta.selectionStart).split('\n').length - 1, f = ed.view.vis[k];
    return f == null ? -1 : f;
  }
  // ⌥⌘↵ ("start the line under the caret") is what ⌘↵ does now; it stays as a key so old habits still work.
  const startLine = () => startKey();

  // Run controls, one place for the dock, the menu bar panel, the Mac menus and the keys.
  const TIMER_CMDS = new Set(['start', 'startLine', 'toggle', 'skip', 'add5', 'restart', 'end', 'focusMode', 'show', 'sidebar', 'done', 'hideDone']);
  function timerCommand(c) {
    if (c === 'done') return doneRun();
    if (c === 'start') return startKey();
    if (c === 'startLine') return startLine();
    if (c === 'toggle') return S.run && S.run.phase === 'ready' ? readyPrimary() : cmd('toggle');
    if (c === 'end') return endRun();
    if (c === 'focusMode') return toggleFocusMode();
    // With a question open on a line, ⌘T goes to it (focused, so Y / + / Esc answer); otherwise to the running line.
    if (c === 'show') return IS_POP ? native({ type: 'openApp', focus: true }) : revealAsk() || revealRun(true);
    if (c === 'sidebar') return toggleSide();
    if (c === 'hideDone') return setHideDone();
    cmd(c);
  }
  // Every timer key has ⌘: with the page as the timer you're almost always typing. The Mac app's Timer and View
  // menus list the same keys; the page sees them first and handles them, so each fires once.
  function timerKey(e) {
    // Off a Mac (the browser trial on the site) Ctrl+Enter starts, as ⌘↵ does here.
    if (!isNative && e.ctrlKey && !e.metaKey && e.key === 'Enter' && !e.shiftKey) return e.altKey ? 'startLine' : 'start';
    if (!e.metaKey) return null;
    const a = e.altKey, s = e.shiftKey, k = e.code;
    if (e.key === 'Enter' && !s) return a ? 'startLine' : 'start';
    if (e.ctrlKey) return k === 'KeyS' && !a && !s ? 'sidebar' : null;
    if (!s && k === 'KeyP') return a ? 'end' : 'toggle';
    if (!a && !s && k === 'BracketRight') return 'skip';
    if (a && !s && k === 'Equal') return 'add5';
    if (!a && s && k === 'KeyF') return 'focusMode';
    if (!a && s && k === 'KeyH') return 'hideDone';
    if (!a && !s && k === 'KeyT') return 'show';
    if (!a && !s && k === 'Backslash') return 'sidebar';
    // ⌘D checks off the running step from anywhere (⌘⇧↵ does it with the caret on its line).
    if (!a && !s && k === 'KeyD') return 'done';
    return null;
  }

  // The dock's readout of a running block: ring, time, what it is, and its controls (+5, restart and End on hover).
  // Its HTML only changes when the block does (the clock and ring are filled in by renderTick), so it isn't rebuilt per keystroke.
  function runEyebrow(r, doc, seg) {
    if (r.kind === 'plan') {
      const sg = planSeg(r), it = r.items[r.index], k = subOf(r);
      if (sg) return sg.lead ? `${sg.long ? 'Long' : 'Short'} break · then ${esc(it.title)}` : sg.isBreak ? `${sg.long ? 'Long' : 'Short'} break · ${pomosBefore(it, k)} of ${it.count} done` : `Pomodoro ${pomosBefore(it, k) + 1} of ${it.count}`;
      return `${seg.isBreak ? 'Break' : 'Focus'} · ${r.items[r.index + 1] ? `${r.index + 1} of ${r.items.length}` : 'last block'}`;
    }
    if (seg.isBreak) { if (r.branchDone) return `${esc(r.branchDone)} is done`; const n = doc && nextTask(doc, r.lastKey, r.scope); return n ? `Then ${esc(n.title)}` : 'Then you are all done'; }
    if (r.mins) return r.rest ? `Break · ${fmtDur(r.mins)}` : `Focus · ${fmtDur(r.mins)}, no break after`;
    const task = doc && projectTasks(doc).find((x) => x.key === r.taskKey), n = doc ? doc.progress[r.taskKey] || 0 : 0;
    return task ? `Pomodoro ${n + 1} of ${Math.max(task.count, n + 1)}` : 'Pomodoro';
  }
  const RING_C = 2 * Math.PI * 22;
  const ringSVG = (cls) => `<svg class="${cls}" viewBox="0 0 52 52" aria-hidden="true"><circle class="pn-track" cx="26" cy="26" r="22"/><circle class="pn-prog" data-live="pnring" cx="26" cy="26" r="22" stroke-dasharray="${RING_C}"/></svg>`;
  // The last minute of a focus block: a nudge, not an alarm (the ✓ breathes, "+5 min" shows).
  function lastMinute() {
    const r = S.run;
    return !!r && r.phase === 'running' && !r.won && !segInfo().isBreak && segTotal() >= 180000 && remainingMs() <= 60000;
  }
  // What the run card says about the block: bonus minutes and ten more minutes explain themselves.
  const runSub = (r) => (r.bonus ? `A head start. Past ${Math.ceil(S.settings.pomo / 2)} min it counts as a pomodoro here.` : r.kind === 'plan' && r.more && r.more === r.curKey ? 'Ten more minutes. The rest of the plan waits.' : '');
  // Won time: mint, what you finished, the minutes counting down, and one key to spend them.
  function wonInfo(r, doc) {
    const w = r.won, end = Date.now() + remainingMs(), paused = r.phase === 'paused';
    const eye = w.kind === 'breather' ? `${w.mins} min off` : `${w.mins} min won${w.nth ? ` · ${ordinal(w.nth)} win today` : ''}`;
    const title = w.kind === 'breather' ? 'A breather' : `${esc(w.title)}, done.`;
    if (r.kind === 'plan') {
      const nx = r.items[r.index];
      return { eye, title, until: paused ? 'Paused' : `yours until ${fmtTime(end)}`,
        sub: nx ? (nx.lead ? `Then a ${fmtDur(nx.lead)} break, and ${esc(nx.title)} at ${fmtTime(end + nx.lead * 60000)}.` : `${esc(nx.title)} starts on its own at ${fmtTime(end)}.`) : 'That was the last block. The time is yours.',
        primary: nx ? { act: 'wonNext', label: `Start ${esc(nx.title)} now`, short: 'Start now' } : null };
    }
    const nx = doc && w.next && projectTasks(doc).find((x) => x.key === w.next && isOpen(doc, x));
    return { eye, title, until: paused ? 'Paused' : nx && nx.count == null ? 'yours' : 'then your break', sub: 'The pomodoro counts. The rest of it is yours.',
      primary: !nx ? null : nx.count == null ? { act: 'wonNext', label: `Start ${esc(nx.title)} now`, short: 'Start now' } : { act: 'wonNext', label: `Use them on ${esc(nx.title)}`, short: 'Use them' },
      secondary: nx && nx.count == null ? null : { act: 'breakNow', label: 'Break now' } };
  }
  function wonCardHTML(r, doc, away) {
    const w = wonInfo(r, doc);
    return `<div class="dock-run b won${r.phase === 'paused' ? ' paused' : ''}">
        <button class="dr-clock" data-act="reveal" title="Go to the page">${ringSVG('dr-ring')}
          <span class="dr-time"><b data-live="clock"></b><span>${w.until}</span></span></button>
        <span class="dr-text"><span class="dr-eye">${w.eye}${away}</span><span class="dr-title">${w.title}</span><span class="dr-sub">${w.sub}</span></span>
        <span class="dr-ctl">${w.secondary ? `<button class="link-btn" data-act="${w.secondary.act}">${w.secondary.label}</button>` : ''}${w.primary ? `<button class="primary small" data-act="${w.primary.act}">${w.primary.label}${away ? '' : '<kbd>⌘↵</kbd>'}</button>` : ''}</span>
      </div>`;
  }
  function runCardHTML(r, d) {
    const doc = docById(r.docId), away = doc && doc.id !== d.id ? ` · ${esc(docName(doc))}` : '';
    if (!isActive(r)) return betweenHTML(r, doc, 'dock', !away);
    if (r.won) return wonCardHTML(r, doc, away);
    const seg = segInfo(), paused = r.phase === 'paused', path = (seg.path || []).join(' › ');
    const last = lastMinute(), sub = runSub(r);
    const eye = last ? '1 min left · wrapping up?' : r.bonus ? 'Bonus minutes' : runEyebrow(r, doc, seg);
    return `<div class="dock-run${seg.isBreak ? ' b' : ''}${paused ? ' paused' : ''}${last ? ' last' : ''}">
        <button class="dr-clock" data-act="reveal" title="Go to the running line${isNative ? '  ⌘T' : ''}">${ringSVG('dr-ring')}
          <span class="dr-time"><b data-live="clock"></b><span>${paused ? 'Paused' : r.bonus ? 'then your break' : `until ${fmtTime(Date.now() + remainingMs())}`}</span></span></button>
        <button class="dr-text" data-act="reveal" title="${esc(path ? `${path} › ${seg.title}` : seg.title)}"><span class="dr-eye">${eye}${away}</span><span class="dr-title">${esc(seg.title)}</span>${sub ? `<span class="dr-sub">${sub}</span>` : ''}</button>
        <span class="dr-ctl">
          ${last ? '<button class="dr-btn dr-txt dr-plus" data-act="add5" title="Add 5 minutes  ⌥⌘=">+5 min</button>' : ''}
          <span class="dr-more">
            ${last ? '' : '<button class="dr-btn dr-txt" data-act="add5" title="Add 5 minutes  ⌥⌘=">+5</button>'}
            <button class="dr-btn" data-act="restart" title="Restart this block" aria-label="Restart this block">${ICON.restartS}</button>
            <button class="dr-btn dr-txt" data-act="stop" title="End the timer  ⌥⌘P">End</button>
          </span>
          ${seg.isBreak ? '' : `<button class="dr-btn dr-done${last ? ' hot' : ''}" data-act="doneRun" title="Done  ⌘D" aria-label="Done, check it off">${ICON.checkS}</button>`}
          <button class="dr-btn dr-main" data-act="toggle" title="${paused ? 'Resume' : 'Pause'}  ⌘P" aria-label="${paused ? 'Resume' : 'Pause'}">${paused ? ICON.playS : ICON.pauseS}</button>
          <button class="dr-btn" data-act="skip" title="Finish block  ⌘]" aria-label="Finish block">${ICON.skipS}</button>
        </span>
      </div>`;
  }

  const askInline = (a) => !IS_POP && !tagView && S.current === a.doc.id && homeEd.view && !homeEd.view.empty && homeEd.view.vis.includes(a.line.line);
  // Notes that ride on top of the card: the time's-up question, and (roll on) what just happened with a way back.
  // `only`: 'ask' or 'toast' for one of the two (the main window shows them in different places).
  function notesHTML(where, only) {
    const pop = where === 'pop', r = S.run, a = only === 'toast' ? null : activeAsk(); let out = '';
    const btn = (act, label, cls = 'rn-btn') => `<button class="${cls}" data-act="${act}">${label}</button>`;
    // In the main window the question is asked on its line when that line is on the page you're looking at
    // (askPill); the dock only carries it when the line is somewhere else.
    if (a && !(where === 'dock' && askInline(a))) {
      const t = `<b>${esc(a.line.title)}</b>`;
      if (a.kind === 'project' && a.line.count == null) {
        out += `<div class="run-note ask"><span class="rn-msg">Time's up on ${t}. Is it done?</span><span class="rn-act">${btn('askDone', '✓ Done', 'rn-chip')}${btn('askOneMore', '10 more min')}${btn('askLater', 'Later')}</span></div>`;
      } else if (a.kind === 'project') {
        out += `<div class="run-note ask"><span class="rn-msg">That was the last of the <b>${a.line.count}</b> you planned for ${t}. Is it done?</span><span class="rn-act">${btn('askDone', '✓ Done', 'rn-chip')}${btn('askOneMore', pop ? 'One more' : 'One more pomodoro')}${btn('askLater', 'Later')}</span></div>`;
      } else if (a.stage === 'more') {
        out += `<div class="run-note ask"><span class="rn-msg">No rush. Give it a bit more now, or come back to it.</span><span class="rn-act">${btn('askMore', '10 more min', 'rn-chip')}${btn('askLater', 'Later')}</span></div>`;
      } else {
        out += `<div class="run-note ask"><span class="rn-msg">Time's up on ${t}. Done?</span><span class="rn-act">${btn('askDone', '✓ Done', 'rn-chip')}${btn('askNotYet', 'Not yet')}</span></div>`;
      }
    }
    const t = only !== 'ask' && r && r.toast, left = t ? t.until - Date.now() : 0;
    if (t && left > 0 && isActive(r)) {
      const msg = r.kind === 'plan' ? `<b>${esc(t.title)}, done.</b> ${t.mins} min early, so everything moves up.` : `<b>${esc(t.title)}, done.</b> ${t.mins} min early. Carrying on with ${esc(t.next)}.`;
      const act = r.kind === 'plan' ? btn('breather', pop ? `${t.mins} min off` : `Take ${t.mins} min off instead`, 'rn-chip') : btn('breakNow', pop ? 'Break now' : 'Break now instead', 'rn-chip');
      out += `<div class="run-note win"><span class="rn-msg">${msg}</span><span class="rn-act">${act}</span><i class="rn-bar" style="animation-delay:${-Math.round((9000 - left) / 1000)}s"></i></div>`;
    }
    return out;
  }

  // Between blocks (a break to start, the next pomodoro, a branch or the whole thing finished): what used to be
  // whole screens is now a card in the dock, the menu bar panel and the mini timer. Confetti stays for real endings.
  function betweenInfo(r, doc) {
    if (r.phase === 'done') {
      const what = r.scope && doc ? `${esc(scopeTitle(doc, r.scope))} is done` : "That's the plan. All done";
      return { head: what, mark: 'done', sub: `${plural(r.items.length, 'block')} and ${fmtDur(focusMins(r))} of focus, ${fmtTime(r.startedAt)} to ${fmtTime(r.finishedAt || Date.now())}.${estimateLine(r)}`,
        primary: { act: 'again', label: 'Run it again' }, secondary: { act: 'clearRun', label: 'Clear' } };
    }
    if (r.phase !== 'ready') return null;
    const last = doc && projectTasks(doc).find((x) => x.key === r.lastKey), d = last ? doc.progress[last.key] || 0 : 0;
    const head = r.branchDone ? `${esc(r.branchDone)} is done. All of it` : 'Pomodoro done';
    if (r.pending) {
      const mins = r.long ? S.settings.long : S.settings.short;
      return { head, mark: r.branchDone ? 'done' : 'b', sub: `${last ? `${esc(last.title)} is at ${d} of ${last.count}. ` : ''}${mins} minutes off?`,
        primary: { act: 'break', label: `Start ${r.long ? 'long' : 'short'} break` }, secondary: { act: 'skipbreak', label: 'Skip' } };
    }
    const n = doc && nextTask(doc, r.lastKey, r.scope);
    // Nothing left to start, but the estimate isn't used up: the rest isn't split into steps yet.
    if (!n && doc && (projectStats(doc, r.scope).gap || projectStats(doc, r.scope).mgap)) {
      return { head: 'Nothing left to start', mark: '', sub: `${r.scope ? esc(scopeTitle(doc, r.scope)) : 'This project'} has pomodoros you haven't split into steps. Add the next step, or check it off.`,
        secondary: { act: 'clearRun', label: 'Clear' } };
    }
    // A step at its estimate but not checked isn't picked as the next step, and it isn't "done" either: it asks.
    const due = !n && doc && projectTasks(doc).find((x) => isDueStep(doc, x));
    if (due) return { head: 'Is it done?', mark: '', sub: `${esc(due.title)} has had the ${due.count != null ? 'pomodoros' : 'time'} you planned. Check it off, or plan one more.`, secondary: { act: 'clearRun', label: 'Clear' } };
    if (!n) return { head: r.scope && doc ? `${esc(scopeTitle(doc, r.scope))} is done` : 'The whole project is done', mark: 'done', sub: 'Every pomodoro is filled in.', secondary: { act: 'clearRun', label: 'Clear' } };
    const same = n.key === r.lastKey;
    const sub = same ? `${esc(n.title)} has ${stepLeft(doc, n)} left.` : !r.branchDone && last && !r.chore ? `${esc(last.title)} is done. Up next is ${esc(n.title)}.` : `Up next is ${esc(n.title)}.`;
    return { head: r.branchDone ? head : same ? 'Back to it?' : r.chore === 'rest' ? 'Break is over' : r.chore === 'pomo' ? 'Pomodoro done' : r.chore ? 'Time’s up' : 'Break is over', mark: r.branchDone ? 'done' : '', sub,
      primary: { act: 'go', key: n.key, label: `${same ? 'Continue' : 'Start'} · ${esc(n.title)}` }, secondary: { act: 'clearRun', label: 'Later' } };
  }
  function betweenHTML(r, doc, where, kbd) {
    const b = betweenInfo(r, doc); if (!b) return '';
    const btn = (x, cls, k) => x ? `<button class="${cls}" data-act="${x.act}"${x.key ? ` data-key="${esc(x.key)}"` : ''}>${x.label}${k ? '<kbd>⌘↵</kbd>' : ''}</button>` : '';
    if (where === 'dock') return `<div class="dock-msg ${b.mark}"><span class="dm-mark" aria-hidden="true"></span><span class="dm-text"><b>${b.head}</b><span>${b.sub}</span></span><span class="dm-act">${btn(b.primary, 'primary small', kbd)}${btn(b.secondary, 'link-btn')}</span></div>`;
    return `<div class="pn-msg ${b.mark}"><h4>${b.head}</h4><p>${b.sub}</p><div class="row">${btn(b.primary, 'primary small')}${btn(b.secondary, 'secondary small')}</div></div>`;
  }

  // Minutes of focus a finished plan really had (from the log when there is one).
  function focusMins(r) {
    const brk = new Set(r.items.filter((x) => x.isBreak).map((x) => x.key));
    return r.log && r.log.length ? r.log.filter((x) => !brk.has(x.key)).reduce((a, x) => a + x.mins - (x.breaks || 0), 0) : r.items.reduce((a, x) => a + (x.isBreak ? 0 : x.focus != null ? x.focus : x.mins), 0);
  }
  // Planned vs how long the blocks really took. Information, not judgement.
  function estimateLine(r) {
    const log = r.log || []; if (!log.length) return '';
    const planned = log.reduce((a, x) => a + (x.planned || 0), 0), took = log.reduce((a, x) => a + x.mins, 0);
    return Math.round(planned) === Math.round(took) ? ' Right on your estimate.' : ` Planned ${fmtDur(planned)} · took ${fmtDur(took)}.`;
  }

  // The mini timer (⇧⌘M): the window shrinks and floats; it shows only the run.
  const pipOn = () => document.body.classList.contains('pip');
  function renderMini() {
    if (IS_POP || !pipOn()) return;
    const r = S.run, doc = r && docById(r.docId);
    const out = `<button class="mn-out" data-act="pip" title="Back to the page  ⇧⌘M" aria-label="Back to the page">${ICON.unpip}</button>`;
    let body;
    if (isActive(r)) {
      const seg = segInfo(), paused = r.phase === 'paused', w = r.won && wonInfo(r, doc), last = lastMinute();
      const eye = w ? w.eye : last ? '1 min left · wrapping up?' : r.bonus ? 'Bonus minutes' : runEyebrow(r, doc, seg);
      // The ✓ fits beside pause and skip; won time offers its one action instead.
      const done = seg.isBreak ? '' : `<button class="dr-btn dr-done${last ? ' hot' : ''}" data-act="doneRun" aria-label="Done" title="Done  ⌘D">${ICON.checkS}</button>`;
      const spend = w && w.primary ? `<button class="dr-btn dr-txt" data-act="wonNext" title="${w.primary.label}">${w.primary.short}</button>` : '';
      body = `<div class="mn${seg.isBreak ? ' b' : ''}${paused ? ' paused' : ''}"><div class="mn-eye">${eye}</div><div class="mn-title">${w ? w.title : esc(seg.title)}</div>
        <div class="mn-ring">${ringSVG('')}<b data-live="clock"></b></div>
        <div class="mn-ctl">${done}${spend}<button class="dr-btn dr-main" data-act="toggle" aria-label="${paused ? 'Resume' : 'Pause'}" title="${paused ? 'Resume' : 'Pause'}  ⌘P">${paused ? ICON.playS : ICON.pauseS}</button><button class="dr-btn" data-act="skip" aria-label="Finish block" title="Finish block  ⌘]">${ICON.skipS}</button></div></div>`;
    } else body = r ? betweenHTML(r, doc, 'mini') : `<div class="pn-msg"><h4>Nothing running</h4><p>Start a block from the page.</p><div class="row"><button class="secondary small" data-act="pip">Back to the page</button></div></div>`;
    setHTML('#mini', out + body);
  }

  // ───────────────────────── Window title ─────────────────────────
  function renderTitle() {
    const r = S.run;
    const t = isActive(r) ? `${r.phase === 'paused' ? '❙❙ ' : ''}${fmtClock(remainingMs())} · ${segInfo().title}` : 'Dynadoro';
    if (document.title !== t) document.title = t;
  }

  // ───────────────────────── Menu bar popover ─────────────────────────
  let lastPopH = 0;
  function renderPop() {
    const doc = curDoc(), r = S.run;
    $('#pTargets').innerHTML = S.docs.map((d) => {
      const live = !!r && r.docId === d.id && r.phase !== 'done';
      return `<button class="chip-btn" data-doc="${d.id}" aria-current="${d.id === S.current}" title="${d.kind === 'plan' ? 'Plan' : 'Project'}">${live ? '<span class="live-dot"></span>' : ''}<span class="n">${esc(docName(d))}</span></button>`;
    }).join('') + '<button class="chip-btn add" data-act="newPlan" title="New plan">＋ Plan</button><button class="chip-btn add" data-act="newProject" title="New project">＋ Project</button>';
    setHTML('#pNow', popNowHTML());
    syncNameInput($('#pName'), doc);
    popEd.refresh();
    { const pb = $('#pBelow'), h = `<div class="dock pop-dock">${dockHTML(doc, false)}</div>`; if (pb._html !== h && !pb.querySelector('[data-armed]')) { pb._html = h; pb.innerHTML = h; } }
    renderPickers();
  }
  // Tell the native popover how tall to be, whenever the content changes size.
  // The panel fits the screen: its header, timer, dock and footer always show, and only the page scrolls (in .p-edit).
  // So it asks for its natural height (as if the page didn't scroll); the shell caps that at the screen's height.
  function popSize() {
    const pop = $('#pop'), ed = pop.querySelector('.p-edit');
    // #pop fills the window, so measure down to the footer's bottom (plus padding), with the page at its full height.
    const foot = pop.lastElementChild.getBoundingClientRect().bottom - pop.getBoundingClientRect().top;
    const h = Math.ceil(foot + parseFloat(getComputedStyle(pop).paddingBottom) + ed.scrollHeight - ed.clientHeight);
    if (Math.abs(h - lastPopH) > 1) { lastPopH = h; native({ type: 'size', h }); }
    popFade();
  }
  // When the page scrolls, its edges fade where there's more above or below.
  function popFade() {
    const ed = $('#pop .p-edit'), over = ed.scrollHeight - ed.clientHeight > 2;
    ed.style.setProperty('--ed-h', ed.scrollHeight + 'px');
    ed.classList.toggle('scrolls', over);
    ed.classList.toggle('down', over && ed.scrollTop > 2);
    ed.classList.toggle('end', over && ed.scrollTop >= ed.scrollHeight - ed.clientHeight - 2);
  }
  if (IS_POP && window.ResizeObserver) {
    const ro = new ResizeObserver(popSize);
    [...$('#pop').children, $('#popEditor')].forEach((el) => ro.observe(el));
    $('#pop .p-edit').addEventListener('scroll', popFade, { passive: true });
  }
  function popNowHTML() {
    const r = S.run, notes = notesHTML('pop'); if (!r) return notes;
    const doc = docById(r.docId);
    if (isActive(r)) {
      const seg = segInfo(), C = 2 * Math.PI * 22, w = r.won && wonInfo(r, doc), last = lastMinute();
      const eyebrow = w ? w.eye : last ? '1 min left · wrapping up?' : r.bonus ? 'Bonus minutes' : onLead(r) ? 'Break' : r.kind === 'plan' ? runEyebrow(r, doc, seg) : seg.isBreak ? 'Break' : r.mins ? `Focus · ${fmtDur(r.mins)}` : 'Pomodoro';
      let next;
      if (w) next = w.sub;
      else if (r.bonus) next = runSub(r);
      else if (r.kind === 'plan') { const n = r.items[r.index + 1]; next = onLead(r) ? `Then <b>${esc(r.items[r.index].title)}</b>` : n ? `Next <b>${esc(n.title)}</b> · ${n.lead ? `after a ${fmtDur(n.lead)} break` : fmtDur(n.mins)}` : 'Last block. Finish strong.'; }
      else if (r.mins) next = r.rest ? 'Then the next step' : 'Then it asks if it’s done';
      else if (!seg.isBreak) { const b = previewBreak(), n = upNextAfter(doc, r); next = n && n.count == null ? `Then <b>${esc(n.title)}</b>, no break` : `Then a ${b.long ? 'long' : 'short'} break · ${b.mins} min`; }
      else { const n = nextTask(doc, r.lastKey, r.scope); next = n ? `Then <b>${esc(n.title)}</b>` : 'Then you are all done'; }
      return `${notes}<div class="pn ${seg.isBreak ? 'b' : ''}${w ? ' won' : ''}">
          <div class="pn-ring"><svg viewBox="0 0 52 52"><circle class="pn-track" cx="26" cy="26" r="22"/><circle class="pn-prog" data-live="pnring" cx="26" cy="26" r="22" stroke-dasharray="${C}" stroke-dashoffset="${C * fracDone()}"/></svg></div>
          <div style="min-width:0"><div class="pn-eyebrow">${eyebrow}</div>${seg.path && seg.path.length ? `<div class="pn-path">${esc(seg.path.join(' › '))}</div>` : ''}<div class="pn-title">${w ? w.title : esc(seg.title)}</div>
            <div class="pn-time">${r.phase === 'paused' ? 'Paused · ' : ''}<b data-live="clock">${fmtClock(remainingMs())}</b> left${doc ? ` · ${esc(docName(doc))}` : ''}</div></div>
          <div class="pn-ctl">${seg.isBreak ? '' : `<button class="pn-done${last ? ' hot' : ''}" data-act="doneRun" aria-label="Done" title="Done  ⌘D">${ICON.checkS}</button>`}<button class="main" data-act="toggle" aria-label="${r.phase === 'running' ? 'Pause' : 'Resume'}">${r.phase === 'running' ? ICON.pauseS : ICON.playS}</button><button data-act="skip" aria-label="Finish block" title="Finish block">${ICON.skipS}</button></div>
        </div>
        <div class="pn-sub"><span>${next}</span><span class="links">${w ? `${w.secondary ? `<button class="link-btn" data-act="${w.secondary.act}">${w.secondary.label}</button>` : ''}${w.primary ? `<button class="link-btn pn-spend" data-act="wonNext">${w.primary.short}</button>` : ''}` : ''}<button class="link-btn" data-act="add5" title="Add 5 minutes  ⌥⌘=">+5 min</button><button class="link-btn" data-act="openFocus" title="Show the running line in the window  ⌘T">Show</button></span></div>`;
    }
    return notes + betweenHTML(r, doc, 'pop');
  }

  // ───────────────────────── Type & zoom ─────────────────────────
  // The page's font is a setting. Every position in a ledger is measured from the rendered text, so any font works.
  const FONTS = [
    { id: 'mono', name: 'Mono', sub: 'JetBrains Mono, as in Rex', stack: '"JetBrains Mono", ui-monospace, "SF Mono", Menlo, monospace' },
    { id: 'allo', name: 'Allo', sub: 'Warm, with adjustable roundness', stack: '"Allo", -apple-system, BlinkMacSystemFont, system-ui, sans-serif' },
    { id: 'system', name: 'System', sub: 'San Francisco', stack: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif' },
  ];
  const fontOf = (id) => FONTS.find((f) => f.id === id) || FONTS[0];
  const CARETS = ['block', 'hollow', 'bar', 'underline'];
  let typeKey = '';
  // Line spacing scales every editor's line height; letter spacing is in hundredths of an em.
  const SPACINGS = [{ id: 'compact', name: 'Compact', k: 0.86 }, { id: 'regular', name: 'Regular', k: 1 }, { id: 'airy', name: 'Airy', k: 1.18 }];
  const THEMES = [{ id: 'system', name: 'System' }, { id: 'light', name: 'Light' }, { id: 'dark', name: 'Dark' }];
  const darkMQ = matchMedia('(prefers-color-scheme: dark)');
  let sentTheme = '';
  function applyTheme() {
    const t = S.settings.theme || 'dark', on = t === 'system' ? (darkMQ.matches ? 'dark' : 'light') : t;
    if (document.documentElement.dataset.theme !== on) document.documentElement.dataset.theme = on;
    document.body.classList.toggle('pop-solid', S.settings.popStyle === 'solid');
    if (sentTheme !== t) { sentTheme = t; native({ type: 'theme', theme: t }); }
  }
  (darkMQ.addEventListener ? darkMQ.addEventListener('change', applyTheme) : darkMQ.addListener(applyTheme));
  function applyType() {
    applyTheme();
    const s = S.settings, f = fontOf(s.font), k = [f.id, s.edWeight, s.alloRound, s.edSpacing, s.edTrack].join('|');
    if (k === typeKey) return; typeKey = k;
    const st = document.documentElement.style;
    st.setProperty('--ed-font', f.stack);
    st.setProperty('--ed-wght', String(+s.edWeight || 400));
    st.setProperty('--ed-rond', String(s.alloRound == null ? 50 : +s.alloRound));
    st.setProperty('--ed-lhk', String((SPACINGS.find((x) => x.id === s.edSpacing) || SPACINGS[1]).k));
    st.setProperty('--ed-track', `${(+s.edTrack || 0) / 100}em`);
    document.body.classList.toggle('ed-mono', f.id === 'mono');
    relayoutEditors();
  }
  function relayoutEditors() { editors.forEach((e) => e.layout()); }
  // Fonts arrive a moment after they're asked for; re-measure once they do.
  if (document.fonts) { if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', relayoutEditors); document.fonts.ready.then(relayoutEditors); }

  // Zoom (the main window only): the Mac app applies it with WKWebView.pageZoom, so layout and measuring stay
  // in ordinary CSS pixels. In a browser, the browser's own zoom does this.
  const ZOOMS = [0.75, 0.85, 1, 1.1, 1.25, 1.4, 1.6, 1.8];
  function pageZoom(step) {
    const z = +S.settings.zoom || 1;
    let i = 0; ZOOMS.forEach((x, j) => { if (Math.abs(x - z) < Math.abs(ZOOMS[i] - z)) i = j; });
    const nz = step === 0 ? 1 : ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + step))];
    S.settings.zoom = nz; save();
    native({ type: 'zoom', level: nz });
    let p = $('#zoomPill'); if (!p) { p = document.createElement('div'); p.id = 'zoomPill'; p.className = 'zoom-pill'; document.body.appendChild(p); }
    p.textContent = `${Math.round(nz * 100)}%`; p.classList.add('on');
    clearTimeout(p._t); p._t = setTimeout(() => p.classList.remove('on'), 900);
  }

  // ───────────────────────── Pickers & settings ─────────────────────────
  // The menu bar panel's own two rows, and Settings' pickers while Settings is open (nowhere else: they're
  // rebuilt on every change, and the font samples would load every font).
  const popStyles = (sm) => [['glass', 'Glass'], ['solid', 'Solid']].map(([id, name]) => `<button class="amb ${sm ? 'sm' : ''}" data-pop-style="${id}" aria-pressed="${(S.settings.popStyle || 'glass') === id}" type="button">${name}</button>`).join('');
  function renderPickers() {
    const s = S.settings;
    const bar = BAR_STYLES.map((b) => `<button class="bp" data-bar="${b.id}" aria-pressed="${s.barStyle === b.id}" type="button"><span class="bp-prev">${b.prev}</span><span class="bp-name">${b.name}</span></button>`).join('');
    const ambs = (sm) => AMBS.map((a) => `<button class="amb ${sm ? 'sm' : ''}" data-amb="${a.id}" aria-pressed="${s.ambience === a.id}" type="button">${a.name}</button>`).join('');
    if (IS_POP) { setHTML('#pBar', bar); setHTML('#pAmb', ambs(true)); setHTML('#pStyle', popStyles(true)); $('#pBarTitle').checked = !!s.barTitle; }
    if (!settingsOn) return;
    // Type: each font shows itself, at the chosen weight and roundness.
    setHTML('#setFont', FONTS.map((f) => `<button class="tf" data-font="${f.id}" aria-pressed="${fontOf(s.font).id === f.id}" type="button"><b style="font-family:${esc(f.stack)}">Write the copy - 45</b><span><em>${f.name}</em> · ${f.sub}</span></button>`).join(''));
    { const sn = s.startNext || 'ask';
      setHTML('#setStartNext', [['ask', 'Always waits'], ['away', 'Waits if I’m away'], ['auto', 'Starts on its own']].map(([id, n]) => `<button class="amb" data-start-next="${id}" aria-pressed="${sn === id}" type="button">${n}</button>`).join(''));
      setText('#startNextSub', sn === 'away' ? (isNative ? 'Runs on as planned. If you’ve been away from the Mac for 2 minutes, it waits for you.' : 'In a browser it can only tell you were away if the computer slept.') : sn === 'ask' ? 'Every focus block waits for ⌘↵. Breaks still start on their own.' : 'The plan runs itself, block after block.'); }
    setHTML('#setFocusStart', [['last', 'As last time'], ['on', 'Always'], ['off', 'Never']].map(([id, name]) => `<button class="amb" data-focus-start="${id}" aria-pressed="${(s.focusStart || 'last') === id}" type="button">${name}</button>`).join(''));
    setHTML('#setPopStyle', popStyles());
    setHTML('#setTheme', THEMES.map((x) => `<button class="amb" data-theme-pick="${x.id}" aria-pressed="${(s.theme || 'dark') === x.id}" type="button">${x.name}</button>`).join(''));
    setHTML('#setSpacing', SPACINGS.map((x) => `<button class="amb" data-spacing="${x.id}" aria-pressed="${(s.edSpacing || 'regular') === x.id}" type="button">${x.name}</button>`).join(''));
    const tr = $('#sTrack'); if (document.activeElement !== tr) tr.value = +s.edTrack || 0;
    setHTML('#setCaret', CARETS.map((c) => `<button class="amb" data-caret="${c}" aria-pressed="${(s.caret || 'block') === c}" type="button"><i class="cs cs-${c}"></i>${cap(c)}</button>`).join(''));
    const w = $('#sWght'); if (document.activeElement !== w) w.value = s.edWeight;
    const rd = $('#sRond'); if (document.activeElement !== rd) rd.value = s.alloRound;
    $('#rowRond').classList.toggle('hidden', fontOf(s.font).id !== 'allo');
    setHTML('#setBar', bar); setHTML('#setAmb', ambs(false));
    { const b = BAR_STYLES.find((x) => x.id === s.barStyle) || BAR_STYLES[0];
      setHTML('#setBarPrev', `<span class="mb-sys"><i></i><i></i><i></i></span><span class="mb-item">${b.prev}${s.barTitle ? '<span class="mb-name">Write the copy</span>' : ''}</span><span class="mb-clock">Thu 9:41</span>`); }
    spinFaces();
    const early = s.earlyFinish === 'roll' ? 'roll' : 'won';
    setHTML('#setEarly', [['won', 'Keep the time'], ['roll', 'Roll on']].map(([id, n]) => `<button class="amb" data-early="${id}" aria-pressed="${early === id}" type="button">${n}</button>`).join(''));
    setText('#earlySub', early === 'roll' ? 'The next step starts now' : 'The plan keeps its times');
    setHTML('#setSound', SOUNDS.map((x) => `<button class="snd" data-snd="${x.id}" aria-pressed="${s.sound === x.id}" type="button"><b>${x.name}</b><span>${x.desc}</span><i><em></em><em></em><em></em></i></button>`).join(''));
  }
  // The Faces style, shown moving: while Settings is open its face goes through a focus block, as it does in the
  // menu bar (faster here, so you can see it). Stops when Settings closes or motion is reduced.
  // A focus block's faces in order (the menu bar's are in face() in mac/main.swift).
  const FACES = ['😀', '🙂', '😌', '🧐', '😤', '😅', '😮‍💨', '🥳'];
  let faceTimer = 0, faceAt = 2;
  function spinFaces() {
    const want = settingsOn && !IS_POP && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!want) { clearInterval(faceTimer); faceTimer = 0; return; }
    if (faceTimer) return;
    faceTimer = setInterval(() => {
      if (!settingsOn) { clearInterval(faceTimer); faceTimer = 0; return; }
      faceAt = (faceAt + 1) % FACES.length;
      document.querySelectorAll('#settings [data-faces]').forEach((el) => { el.textContent = FACES[faceAt]; });
    }, 900);
  }
  function setSetting(k, v) {
    S.settings[k] = v; save(); syncNative();
    if (k === 'pomo' || k === 'short' || k === 'long' || k === 'longEvery') renderAll(); else { applyType(); renderPickers(); }
  }
  const NUM_FIELDS = { sPomo: 'pomo', sShort: 'short', sLong: 'long', sEvery: 'longEvery' };
  function renderSettingsMode() {
    $('#doc').classList.toggle('setmode', settingsOn);
    const b = $('#sideSet'); if (b) b.setAttribute('aria-current', String(settingsOn));
  }
  // ─── View menu (the sliders at the top right): how the page in front of you is shown. Each item is a switch with
  // its key; anything later that changes how a page is viewed (not what it says) belongs here. ───
  const VIEW_ITEMS = [
    { id: 'hideDone', name: 'Hide done lines', sub: 'Checked lines leave the page', key: '⇧⌘H', on: () => !!S.settings.hideDone, act: () => setHideDone() },
    { id: 'focusMode', name: 'Focus mode', sub: 'Dims all but the running step', key: '⇧⌘F', on: () => !!S.settings.focusMode, act: () => toggleFocusMode() },
  ];
  const viewOpen = () => { const m = $('#viewMenu'); return !!m && !m.hidden; };
  let lastView = '';
  function renderViewMenu() {
    const m = $('#viewMenu'); if (!m) return;
    const d = curDoc(), hidden = S.settings.hideDone && homeEd && homeEd.view ? homeEd.view.hidden : 0;
    const html = `<div class="vm-head">This page</div>${VIEW_ITEMS.map((x) => {
      const sub = x.id === 'hideDone' && hidden ? `${hidden} hidden on ${esc(docName(d))}` : x.sub;
      return `<button type="button" class="vm-item" role="menuitemcheckbox" aria-checked="${x.on()}" data-view="${x.id}"><span class="vm-text"><span class="vm-name">${x.name}</span><span class="vm-sub">${sub}</span></span><kbd>${x.key}</kbd><span class="vm-sw" aria-hidden="true"></span></button>`;
    }).join('')}`;
    if (html !== lastView) { m.innerHTML = html; lastView = html; }
    const any = VIEW_ITEMS.some((x) => x.on());
    $('#viewBtn').classList.toggle('lit', any);
  }
  function openViewMenu() {
    const m = $('#viewMenu'); if (!m) return;
    lastView = ''; renderViewMenu(); m.hidden = false; $('#viewBtn').setAttribute('aria-expanded', 'true');
    const first = m.querySelector('.vm-item'); if (first) first.focus({ preventScroll: true });
  }
  function closeViewMenu(refocus) {
    const m = $('#viewMenu'); if (!m || m.hidden) return;
    m.hidden = true; $('#viewBtn').setAttribute('aria-expanded', 'false');
    if (refocus) $('#viewBtn').focus({ preventScroll: true });
  }
  if (!IS_POP && $('#viewMenu')) {
    $('#viewMenu').addEventListener('click', (e) => {
      const b = e.target.closest('[data-view]'); if (!b) return;
      const x = VIEW_ITEMS.find((v) => v.id === b.dataset.view); if (x) { x.act(); renderViewMenu(); }
    });
    $('#viewMenu').addEventListener('keydown', (e) => {
      const bs = [...$('#viewMenu').querySelectorAll('.vm-item')], i = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]; if (n) n.focus(); }
    });
    document.addEventListener('pointerdown', (e) => { if (viewOpen() && !e.target.closest('.view-wrap')) closeViewMenu(); }, true);
  }

  // Settings is a page of its own in the main window (the menu bar panel asks the window to show it).
  let settingsOn = false;
  function openSettings() {
    if (IS_POP) { if (isNative) native({ type: 'openSettings' }); return; }
    Object.entries(NUM_FIELDS).forEach(([id, k]) => { $('#' + id).value = S.settings[k]; });
    $('#sAuto').checked = S.settings.autoBreak;
    $('#sWarn').checked = S.settings.warn;
    $('#sVol').value = S.settings.volume;
    $('#sBarTitle').checked = S.settings.barTitle;
    $('#sAutoUpd').checked = S.settings.autoUpdate;
    if (!settingsOn) { settingsOn = true; closeViewMenu(); renderAll(); $('#doc').scrollTop = 0; scrollTo(0, 0); }
    renderPickers(); renderUpdate(); renderPages(); renderTagSettings(); markSetNav();
  }
  // Back to the page you were on (Done, Esc, or picking anything in the sidebar).
  function closeSettings() {
    if (!settingsOn) return;
    settingsOn = false; renderAll();
    const d = curDoc(); if (d && !tagView) focusEditor(d);
  }
  // Settings' section nav: a click glides to the section; scrolling lights the one you're reading.
  const setSecs = () => [...document.querySelectorAll('#settings .set-sec')].filter((x) => x.offsetParent);
  function markSetNav() {
    if (!settingsOn) return;
    const secs = setSecs(); if (!secs.length) return;
    const nav = $('#setNav'), line = nav.getBoundingClientRect().bottom + 24;
    let cur = secs[0];
    for (const x of secs) if (x.getBoundingClientRect().top <= line) cur = x;
    // At the very end the last section may be too short to reach the line: it's the one you're reading.
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = secs[secs.length - 1];
    nav.querySelectorAll('[data-sec]').forEach((a) => a.setAttribute('aria-current', String(a.dataset.sec === cur.id)));
  }
  $('#setNav').addEventListener('click', (e) => {
    const a = e.target.closest('[data-sec]'); if (!a) return;
    e.preventDefault();
    const el = document.getElementById(a.dataset.sec); if (!el) return;
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  addEventListener('scroll', () => { if (settingsOn) markSetNav(); }, { passive: true });
  $('#pgReveal').addEventListener('click', revealPage);
  $('#pgChange').addEventListener('click', () => native({ type: 'chooseFolder' }));
  $('#pgImport').addEventListener('click', () => { closeSettings(); pickImport(); });
  $('#pgExport').addEventListener('click', exportAll);
  Object.entries(NUM_FIELDS).forEach(([id, k]) => $('#' + id).addEventListener('input', (e) => {
    const v = Math.round(+e.target.value);
    if (v >= +e.target.min && v <= +e.target.max) setSetting(k, v);
  }));
  $('#sAuto').addEventListener('change', (e) => setSetting('autoBreak', e.target.checked));
  $('#sWarn').addEventListener('change', (e) => setSetting('warn', e.target.checked));
  $('#sVol').addEventListener('input', (e) => setSetting('volume', +e.target.value));
  $('#sVol').addEventListener('change', () => previewSound(S.settings.sound));
  $('#sBarTitle').addEventListener('change', (e) => setSetting('barTitle', e.target.checked));
  $('#pBarTitle').addEventListener('change', (e) => setSetting('barTitle', e.target.checked));
  $('#sAutoUpd').addEventListener('change', (e) => setSetting('autoUpdate', e.target.checked));
  $('#sWght').addEventListener('input', (e) => setSetting('edWeight', +e.target.value));
  $('#sRond').addEventListener('input', (e) => setSetting('alloRound', +e.target.value));
  $('#sTrack').addEventListener('input', (e) => setSetting('edTrack', +e.target.value));
  $('#updBtn').addEventListener('click', updateAction);
  $('#updSub').addEventListener('click', (e) => { if (e.target.id === 'updNotes' && UPD) openURL(UPD.page); });

  // Settings → Tags: the starter set. An edit is kept when you press Enter or leave the field. It never rewrites
  // pages: renaming #deep here leaves every #deep in the text as it is (the Settings page says so).
  function setTags(list) {
    S.settings.tags = list.map((s) => ({ name: s.name, hint: s.hint, color: s.color })); save();
    applyTagTints(); lastGuide = ''; renderTagSettings(); renderAll();
  }
  function renderTagSettings() {
    if (!settingsOn) return;
    $('#sTagStarters').checked = S.settings.tagStarters !== false;
    $('#sHideDone').checked = !!S.settings.hideDone;
    const list = starterTags();
    $('#setTags').innerHTML = list.length ? list.map((s, i) => `<div class="tg-row" data-t="${esc(s.name)}">
        <button type="button" class="tg-dot" data-tgc="${i}" title="Colour: ${s.color}. Click for the next one" aria-label="Colour of #${esc(s.name)}: ${s.color}. Change it"></button>
        <label class="tg-name"><span>#</span><input data-tgn="${i}" value="${esc(s.name)}" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Tag name"></label>
        <input class="tg-hint" data-tgh="${i}" value="${esc(s.hint)}" placeholder="What it’s for" spellcheck="false" aria-label="What #${esc(s.name)} is for">
        <button type="button" class="icon-btn sm tg-x" data-tgx="${i}" title="Take #${esc(s.name)} off the list" aria-label="Remove #${esc(s.name)}">✕</button></div>`).join('')
      : '<div class="set-sub tg-none">No starter tags. Tags you type still work as always.</div>';
  }
  $('#setTags').addEventListener('click', (e) => {
    const list = starterTags(), c = e.target.closest('[data-tgc]'), x = e.target.closest('[data-tgx]');
    if (c) { const s = list[+c.dataset.tgc]; s.color = TAG_COLORS[(TAG_COLORS.indexOf(s.color) + 1) % TAG_COLORS.length]; setTags(list); $(`[data-tgc="${c.dataset.tgc}"]`).focus(); }
    else if (x) { list.splice(+x.dataset.tgx, 1); setTags(list); }
  });
  $('#setTags').addEventListener('change', (e) => {
    const list = starterTags(), el = e.target;
    if (el.dataset.tgn != null) {
      const i = +el.dataset.tgn, name = cleanTagName(el.value);
      // Not a tag (a space, a leading digit) or already on the list: put the old name back.
      if (!TAG_NAME_RE.test(name) || list.some((s, j) => j !== i && s.name === name)) { el.value = list[i].name; el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); return; }
      list[i].name = name; setTags(list);
    } else if (el.dataset.tgh != null) { list[+el.dataset.tgh].hint = el.value.trim().slice(0, 120); setTags(list); }
  });
  // Enter keeps the edit instead of submitting the dialog.
  $('#setTags').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } });
  $('#tgAdd').addEventListener('click', () => {
    const list = starterTags(); let name = 'new', k = 2;
    while (list.some((s) => s.name === name)) name = `new${k++}`;
    list.push({ name, hint: '', color: 'violet' }); setTags(list);
    const inp = $(`[data-tgn="${list.length - 1}"]`); if (inp) { inp.focus(); inp.select(); }
  });
  $('#tgReset').addEventListener('click', (e) => arm(e.currentTarget, 'Click again to reset', () => setTags(DEFAULT_SETTINGS.tags)));
  $('#sTagStarters').addEventListener('change', (e) => { S.settings.tagStarters = e.target.checked; save(); renderAll(); });
  $('#sHideDone').addEventListener('change', (e) => setHideDone(e.target.checked));

  // ─── Back and forward ───
  // "I was just there, take me back." The main window remembers the places you've been this session, like a browser:
  // a page, a part of it you opened (zoom), a tag's list, Settings, and the every-page search list. Folds, a search on
  // the page and a tag filter are how you're looking at a place, not places. Nothing here is saved or touches the text.
  // Places aren't pushed by each way of getting somewhere (sidebar, ⌘1–9, links, backlinks, bullets, breadcrumbs, ⌘T,
  // the panel's Show…): renderAll() calls navNote(), and once the task's work is done navCheck() compares what's in
  // front of you with where history says you are. So a link that opens a page and then zooms is one step, and a new way
  // of getting around needs nothing here. Each entry also keeps how you left it: the scroll, and the caret if the page
  // had focus. `var`, not `let`: carryKeys (via navRekey) can run before this section does.
  var nav = null; // { list: [place], at, busy }
  const NAV_MAX = 50;
  function navPlace() {
    if (settingsOn) return { k: 'settings' };
    if (find && find.all) return { k: 'find', q: find.q };
    if (tagView) return { k: 'tag', tag: tagView };
    const d = curDoc();
    return { k: 'page', id: d.id, zoom: d.zoom || null, filter: tagFilter && tagFilter.docId === d.id ? tagFilter.tag : null };
  }
  const navSame = (a, b) => !!a && !!b && a.k === b.k && a.id === b.id && (a.zoom || null) === (b.zoom || null) && a.tag === b.tag && (a.filter || null) === (b.filter || null);
  // Settings, a tag's list, the every-page list and a page filtered to a tag are views you step into from a page.
  // Closing one (Done, Esc, ⌘,, Show everything) lands where you came from, which is a step back, so Forward reopens
  // it instead of Back ping-ponging into it.
  const navOverlay = (p) => p.k !== 'page' || !!p.filter;
  function navNote() {
    if (IS_POP) return;
    if (!nav) nav = { list: [navPlace()], at: 0, busy: false, blurAt: 0 };
    if (nav.queued) return;
    nav.queued = true;
    queueMicrotask(() => { nav.queued = false; navCheck(); });
  }
  function navCheck() {
    navPrune();
    const now = navPlace(), cur = nav.list[nav.at];
    if (!cur) { nav.list = [now]; nav.at = 0; return navButtons(); }
    if (navSame(now, cur)) { if (now.k === 'find') cur.q = now.q; return navButtons(); }
    if (nav.busy) { nav.list[nav.at] = { ...cur, ...now }; return navButtons(); } // a place that couldn't be restored as it was (a zoomed line gone)
    cur.focused = document.activeElement === homeEd.ta || Date.now() - nav.blurAt < 600; // a click elsewhere blurs the page first
    if (navOverlay(cur) && nav.at > 0 && navSame(now, nav.list[nav.at - 1])) { nav.at--; navLand(nav.list[nav.at]); }
    else {
      nav.list = nav.list.slice(0, nav.at + 1); nav.list.push(now);
      if (nav.list.length > NAV_MAX) nav.list.splice(0, nav.list.length - NAV_MAX);
      nav.at = nav.list.length - 1;
    }
    navButtons();
  }
  // Pages that were deleted drop out of the history; a zoom whose line is gone becomes its page; repeats collapse.
  function navPrune() {
    let at = nav.at;
    const out = [];
    nav.list.forEach((p, i) => {
      let q = p;
      if (p.k === 'page') {
        const d = docById(p.id);
        if (!d) { if (i <= nav.at) at--; return; }
        if (p.zoom && i !== nav.at && !parseLines(d.text, d.kind).some((l) => l.type !== 'blank' && l.key === p.zoom)) q = { ...p, zoom: null };
      }
      if (out.length && navSame(out[out.length - 1], q)) { if (i <= nav.at) at--; return; }
      out.push(q);
    });
    nav.list = out; nav.at = Math.max(0, Math.min(at, out.length - 1));
  }
  // What a place is called, for the buttons' tooltips: "Launch › Copy", "#deep", "Settings".
  function navName(p) {
    if (p.k === 'settings') return 'Settings';
    if (p.k === 'find') return p.q && p.q.trim() ? `search for “${p.q.trim()}”` : 'search every page';
    if (p.k === 'tag') return '#' + p.tag;
    const d = docById(p.id); if (!d) return '';
    const l = p.zoom ? parseLines(d.text, d.kind).find((x) => x.type !== 'blank' && x.key === p.zoom) : null;
    const clean = (t) => plainText(t).replace(TAG_RE, '$1').trim();
    const name = l ? [docName(d), ...(l.path.length ? ['…'] : []), clean(l.title)].join(' › ') : docName(d);
    return p.filter ? `${name}, #${p.filter} only` : name;
  }
  let navSig = '';
  function navButtons() {
    const b = nav.list[nav.at - 1], f = nav.list[nav.at + 1];
    const sig = `${b ? navName(b) : ''}|${f ? navName(f) : ''}`;
    if (sig === navSig) return;
    navSig = sig;
    const set = (el, p, word, key) => {
      if (!el) return;
      el.disabled = !p;
      el.title = p ? `${word} to ${navName(p)}  ${key}` : word;
      el.setAttribute('aria-label', p ? `${word} to ${navName(p)}` : word);
    };
    set($('#navBack'), b, 'Back', '⌘[');
    set($('#navFwd'), f, 'Forward', '⇧⌘]');
    native({ type: 'nav', back: !!b, forward: !!f });
  }
  // Go back (-1) or forward (1): put the place back as it was, then the caret and the scroll.
  function navGo(dir) {
    if (IS_POP || !nav) return;
    navPrune();
    const p = nav.list[nav.at + dir];
    if (!p) return shake();
    nav.at += dir; nav.busy = true;
    const y = p.y || 0;
    closeViewMenu();
    if (p.k === 'settings') { if (find) find = null; tagView = null; openSettings(); }
    else if (p.k === 'find') {
      settingsOn = false; tagView = null; tagFilter = null;
      find = { q: p.q || '', all: true, cur: -1, sel: 0, from: null };
      renderAll(); findInput.focus(); findInput.select();
    } else if (p.k === 'tag') openTag(p.tag);
    else {
      const d = docById(p.id);
      if (S.current !== d.id || settingsOn || tagView || (find && find.all)) {
        if (settingsOn) settingsOn = false;
        if (S.current !== d.id) select(d.id); else { tagView = null; if (find && find.all) find = null; renderAll(); }
      }
      const z = p.zoom && parseLines(d.text, d.kind).some((l) => l.type !== 'blank' && l.key === p.zoom) ? p.zoom : null;
      if ((d.zoom || null) !== z) setZoom(d, z);
      if ((tagFilter && tagFilter.docId === d.id ? tagFilter.tag : null) !== (p.filter || null)) filterPage(d, p.filter || null);
    }
    navCheck(); // record what was actually restored (busy: no new step)
    nav.busy = false;
    if (p.k === 'page') navLand(p, y);
  }
  // Back on a page: the caret where it was if the page had focus (no caret remembered: no focus, rather than a guess),
  // and, once it has re-rendered, the scroll where you left it (the caret was in view then).
  function navLand(p, y = p.y || 0) {
    if (p.focused && p.sel) { homeEd.focusSel(p.sel); homeEd.userAt = Date.now() + 1; } // your caret, back where you left it: ⌘↵ follows it
    else if (document.activeElement === homeEd.ta) homeEd.ta.blur();
    requestAnimationFrame(() => { if (navSame(nav.list[nav.at], p)) scrollTo(0, y); });
  }
  // Keep each place's scroll and caret as you go, so leaving it needs nothing (the page has already changed by then).
  if (!IS_POP) {
    addEventListener('scroll', () => { if (nav && !nav.busy) nav.list[nav.at].y = scrollY; }, { passive: true });
    document.addEventListener('selectionchange', () => {
      const p = nav && nav.list[nav.at];
      if (!p || p.k !== 'page' || p.id !== S.current || document.activeElement !== homeEd.ta) return;
      p.sel = homeEd.selection();
    });
    homeEd.ta.addEventListener('focusout', () => { if (nav) nav.blurAt = Date.now(); });
    // A mouse's back and forward buttons (WebKit and Chromium report them as buttons 3 and 4). Cancelled on the way
    // down too, so a browser tab (the try-it copy) never leaves the page for its own history.
    const navMouse = (e) => { if (e.button === 3 || e.button === 4) { e.preventDefault(); if (e.type === 'mouseup') navGo(e.button === 3 ? -1 : 1); } };
    addEventListener('mousedown', navMouse);
    addEventListener('mouseup', navMouse);
  }
  // Renaming a line renames its key (carryKeys); history keeps up so Back still finds the part you'd opened.
  function navRekey(doc, from, to) {
    if (!nav) return;
    nav.list.forEach((p) => { if (p.k === 'page' && p.id === doc.id && p.zoom === from) p.zoom = to; });
  }

  // ───────────────────────── Clicks (one delegated handler) ─────────────────────────
  const ACTS = {
    settings: () => (settingsOn && !IS_POP ? closeSettings() : openSettings()),
    closeSettings: () => closeSettings(),
    viewMenu: () => (viewOpen() ? closeViewMenu() : openViewMenu()),
    // The guide sits under the page; bring it into view, or it opens below the fold on a long page.
    guide: () => {
      S.settings.guide = !S.settings.guide; save(); renderAll();
      if (S.settings.guide) $('#guidePanel').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      else homeEd.ta.focus();
    },
    // The countdown on the running line (its name is older than this): click it for focus mode. Elsewhere it goes to the run.
    openFocus: (b) => (IS_POP ? native({ type: 'openApp', focus: true }) : b.closest('#ledger') ? toggleFocusMode() : revealRun()),
    reveal: () => revealRun(),
    // The title's Start: ⌘↵ by mouse (it keeps the caret, so it starts where you are).
    startHere: () => timerCommand('start'),
    chip: () => revealAsk() || revealRun(true),
    side: () => toggleSide(),
    back: () => navGo(-1),
    forward: () => navGo(1),
    closeTag: () => { tagView = null; renderAll(); },
    find: () => openFind(false),
    hideStarterTags: () => { S.settings.tagStarters = false; save(); renderAll(); },
    pip: () => native({ type: 'pip' }),
    stop: (b) => arm(b, 'End it?', () => cmd('stop')),
    toggle: () => window.Tempo.command('toggle'),
    skip: () => cmd('skip'),
    restart: () => cmd('restart'),
    add5: () => cmd('add5'),
    openApp: () => native({ type: 'openApp' }),
    quit: () => native({ type: 'quit' }),
    newPlan: () => newDoc('plan'),
    newProject: () => newDoc('project'),
    startPlan: (b) => startPlan(b.dataset.docid, b),
    startNext: (b) => {
      const d = docById(b.dataset.docid);
      const n = d && nextTask(d, S.run && S.run.docId === d.id ? S.run.lastKey : null, d.zoom);
      if (n) startPomodoro(d.id, n.key, b);
    },
    restartPlan: (b) => arm(b, 'Click again to restart', () => { const d = docById(b.dataset.docid); if (d) restartPlan(d.id, d.zoom); }),
    resetProg: (b) => arm(b, 'Click again to reset', () => { const d = docById(b.dataset.docid); if (d) { d.progress = {}; commit(); } }),
    deleteDoc: (b) => arm(b, 'Delete?', () => deleteDoc(S.current)),
    break: () => readyAction('break'),
    skipbreak: () => readyAction('skipbreak'),
    go: (b) => readyAction('go', b.dataset.key),
    clearRun: () => readyAction('clear'),
    again: () => { const r = S.run; if (r) restartPlan(r.docId, r.scope); },
    // Wins (finishing early) and time's up.
    doneRun: () => doneRun(),
    wonNext: () => wonPrimary(),
    breakNow: () => breakNow(),
    breather: () => takeBreather(),
    askDone: () => askAct('done'),
    askNotYet: () => askAct('notyet'),
    askMore: () => askAct('more'),
    askLater: () => askAct('later'),
    askOneMore: () => askAct('onemore'),
    askAgain: (b) => askAct('again', b),
  };
  document.addEventListener('click', (e) => {
    const t = e.target;
    let el;
    if ((el = t.closest('[data-url]'))) { e.preventDefault(); openURL(el.dataset.url); return; }
    if ((el = t.closest('.dot[data-key]'))) {
      const d = docById(el.dataset.docid); if (!d) return;
      const k = el.dataset.key, i = +el.dataset.i, n = d.progress[k] || 0;
      d.progress[k] = i < n ? i : i + 1; commit();
      if (i >= n) { const p = document.querySelector(`.dot[data-docid="${d.id}"][data-key="${CSS.escape(k)}"][data-i="${i}"]`); if (p) p.classList.add('pop'); }
      return;
    }
    if ((el = t.closest('[data-aq]'))) { answerLine(el.dataset.docid, el.dataset.key, el.dataset.aq); return; }
    if ((el = t.closest('.dot-add'))) { bumpEstimate(el.dataset.docid, el.dataset.key); return; }
    if ((el = t.closest('[data-split]'))) { splitTask(el.dataset.docid, +el.dataset.split, el.closest('.ledger'), !!el.dataset.end); return; }
    if ((el = t.closest('[data-startline]'))) { const d = docById(el.dataset.docid), tg = d && startTarget(d, +el.dataset.startline); if (tg) startAt(d, tg, el); else shake(); return; }
    if ((el = t.closest('[data-start]'))) { startPomodoro(el.dataset.docid, el.dataset.start, el); return; }
    if ((el = t.closest('[data-bar]'))) { setSetting('barStyle', el.dataset.bar); return; }
    if ((el = t.closest('[data-snd]'))) { setSetting('sound', el.dataset.snd); previewSound(el.dataset.snd); return; }
    if ((el = t.closest('[data-amb]'))) { setSetting('ambience', el.dataset.amb); previewAmb(el.dataset.amb); return; }
    if ((el = t.closest('[data-font]'))) { setSetting('font', el.dataset.font); return; }
    if ((el = t.closest('[data-caret]'))) { setSetting('caret', el.dataset.caret); return; }
    if ((el = t.closest('[data-start-next]'))) { setSetting('startNext', el.dataset.startNext); return; }
    if ((el = t.closest('[data-focus-start]'))) { setSetting('focusStart', el.dataset.focusStart); return; }
    if ((el = t.closest('[data-pop-style]'))) { setSetting('popStyle', el.dataset.popStyle); return; }
    if ((el = t.closest('[data-theme-pick]'))) { setSetting('theme', el.dataset.themePick); return; }
    if ((el = t.closest('[data-spacing]'))) { setSetting('edSpacing', el.dataset.spacing); return; }
    if ((el = t.closest('[data-early]'))) { setSetting('earlyFinish', el.dataset.early); return; }
    // Search results: a line (its page, searched, caret on it), "N more on this page", or a page to switch to.
    if ((el = t.closest('[data-fgo]'))) { const [id, f] = el.dataset.fgo.split(':'); openResult(id, +f); return; }
    if ((el = t.closest('[data-fon]'))) { openResult(el.dataset.fon, -1); return; }
    if ((el = t.closest('[data-fpage]'))) { const d = docById(el.dataset.fpage); find = null; if (d) { openPage(d); renderAll(); focusEditor(d); } return; }
    if ((el = t.closest('[data-goto]'))) {
      const [id, f] = el.dataset.goto.split(':'), d = docById(id); if (!d) return;
      const tag = el.dataset.tagfilter;
      if (+f < 0) { openPage(d); focusEditor(d); } else jumpTo(d, +f);
      if (tag) filterPage(d, tag);
      return;
    }
    if ((el = t.closest('[data-tag]'))) { if (!IS_POP && narrowMQ.matches) toggleSide(false); openTag(el.dataset.tag); return; }
    if ((el = t.closest('[data-doc]'))) { if (narrowMQ.matches) toggleSide(false); select(el.dataset.doc); return; }
    if ((el = t.closest('[data-act]'))) { const fn = ACTS[el.dataset.act]; if (fn) { e.preventDefault(); fn(el); } }
  });

  // ───────────────────────── Keys ─────────────────────────
  // Timer keys all carry ⌘ (timerKey, "Run on the page"), so they work while you type. Space, F and E work only when you aren't.
  document.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    const t = e.target, typing = t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable;
    // The View menu: Esc closes it. On the Settings page Esc goes back (other keys work as anywhere).
    if (e.key === 'Escape' && viewOpen()) { e.preventDefault(); closeViewMenu(true); return; }
    if (e.key === 'Escape' && settingsOn && !IS_POP && !(t.closest && t.closest('.tg-row'))) { e.preventDefault(); closeSettings(); return; }
    // The question on a line, focused (⌘T): Y done, + not yet, Esc later, ←/→ between its answers.
    const q = t.closest && t.closest('.aq');
    if (q && !mod && !e.altKey) {
      const k = e.key.toLowerCase(), bs = [...q.querySelectorAll('.aq-b')], i = bs.indexOf(t);
      const act = k === 'y' || k === 'd' ? 'done' : k === '+' || k === '=' || k === 'm' ? 'more' : k === 'escape' || k === 'l' ? 'later' : null;
      if (act) { e.preventDefault(); return pillKey(q, act); }
      if (k === 'arrowleft' || k === 'arrowright' || k === 'tab') { e.preventDefault(); const n = bs[(i + (k === 'arrowleft' || e.shiftKey ? -1 : 1) + bs.length) % bs.length]; if (n) n.focus(); return; }
    }
    // ⌘[ is Back and ⇧⌘] Forward ("Back and forward"; ⇧⌘[ is Back too), from anywhere, typing or not. The menu bar
    // panel has no history: there ⌘[ goes back up a level (the editor handles it itself while you type).
    const navBk = e.code === 'BracketLeft' || e.key === '[' || e.key === '{', navFw = e.shiftKey && (e.code === 'BracketRight' || e.key === ']' || e.key === '}');
    if (!IS_POP && mod && !e.altKey && (navBk || navFw)) { e.preventDefault(); navGo(navBk ? -1 : 1); return; }
    if (IS_POP && mod && !e.shiftKey && e.key === '[' && curDoc().zoom) { e.preventDefault(); zoomOutOf(curDoc()); return; }
    const tk = timerKey(e);
    if (tk && !(IS_POP && tk === 'sidebar')) { e.preventDefault(); timerCommand(tk); return; }
    if (IS_POP) {
      if (e.key === 'Escape' && !typing && tagFilter) { e.preventDefault(); filterPage(curDoc(), null); }
      else if (e.key === 'Escape' && !typing && curDoc().zoom) { e.preventDefault(); zoomOutOf(curDoc()); }
      else if (e.key === 'Escape') { e.preventDefault(); native({ type: 'closePop' }); }
      else if (mod && e.key === ',') { e.preventDefault(); openSettings(); }
      else if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); newDoc(e.shiftKey ? 'project' : 'plan'); }
      return;
    }
    if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); newDoc(e.shiftKey ? 'project' : 'plan'); return; }
    // Search: ⌘F this page (again: every page), ⌥⌘F every page, ⌘G / ⇧⌘G the next and previous match.
    if (mod && !e.shiftKey && e.code === 'KeyF') { e.preventDefault(); openFind(e.altKey || (!!find && document.activeElement === findInput && !find.all)); return; }
    if (mod && !e.altKey && e.code === 'KeyG') { e.preventDefault(); findStep(e.shiftKey ? -1 : 1); return; }
    // The Mac app's File menu owns these; in a browser the keys do the same.
    if (!isNative && mod && !e.shiftKey && e.key.toLowerCase() === 'o') { e.preventDefault(); pickImport(); return; }
    if (!isNative && mod && e.shiftKey && e.key.toLowerCase() === 'e') { e.preventDefault(); exportPage(curDoc()); return; }
    if (mod && /^[1-9]$/.test(e.key)) { const d = sidebarOrder()[+e.key - 1]; if (d) { e.preventDefault(); select(d.id); } return; }
    if (mod && e.key === ',') { e.preventDefault(); openSettings(); return; }
    if (mod && e.shiftKey && e.key.toLowerCase() === 'm') { e.preventDefault(); native({ type: 'pip' }); return; }
    // Zoom: in the Mac app (View menu keys reach the page first); a browser zooms by itself.
    if (isNative && mod && !e.altKey && /^[=+\-0]$/.test(e.key)) { e.preventDefault(); pageZoom(e.key === '0' ? 0 : e.key === '-' ? -1 : 1); return; }
    if (e.key === 'Escape' && document.body.classList.contains('side-over')) { e.preventDefault(); toggleSide(false); return; }
    // Esc while writing on a searched page ends the search and leaves the caret where it is.
    if (typing) { if (e.key === 'Escape' && !e.defaultPrevented) { if (find && t === homeEd.ta) { e.preventDefault(); closeFind(false); } else t.blur(); } return; }
    if (e.key === 'Escape' && find) { e.preventDefault(); closeFind(true); }
    else if (e.key === 'Escape' && tagView) { e.preventDefault(); tagView = null; renderAll(); }
    else if (e.key === 'Escape' && tagFilter && tagFilter.docId === curDoc().id) { e.preventDefault(); filterPage(curDoc(), null); }
    else if (e.key === 'Escape' && focusOn(curDoc())) { e.preventDefault(); toggleFocusMode(false); }
    else if (e.key === 'Escape' && curDoc().zoom) { e.preventDefault(); zoomOutOf(curDoc()); }
    else if (mod || e.altKey) return;
    else if (S.run && e.key === ' ') { e.preventDefault(); timerCommand('toggle'); }
    else if (S.run && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); toggleFocusMode(); }
    else if (e.key === 'Enter' || e.key === 'e') { e.preventDefault(); homeEd.focusEnd(); }
  });

  // ───────────────────────── Render loop ─────────────────────────
  function renderAll() {
    applyType();
    if (IS_POP) renderPop();
    else { applySide(); renderSide(); renderHome(); renderMini(); renderTitle(); watchRun(); renderSettingsMode(); renderViewMenu(); navNote(); }
    markFocus();
    renderTick();
  }
  function renderTick() {
    const r = S.run;
    if (isActive(r)) {
      const clock = fmtClock(remainingMs()), frac = fracDone();
      $$('[data-live]').forEach((el) => {
        const k = el.dataset.live;
        if (k === 'clock') setTextEl(el, clock);
        else if (k === 'pnring') el.style.strokeDashoffset = String(2 * Math.PI * 22 * frac);
        else if (k === 'band') el.style.setProperty('--p', `${frac * 100}%`);
        else if (k === 'runbar') { el.style.transform = `scaleX(${frac})`; el.classList.toggle('b', !!segInfo().isBreak); }
      });
    }
    else { const rb = $('#runbar'); if (rb) rb.style.transform = ''; }
    if (!IS_POP) renderTitle();
    if (!isNative) ambienceTick();
  }

  // ───────────────────────── Celebration ─────────────────────────
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
    const dpr = devicePixelRatio || 1; c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    const css = getComputedStyle(document.documentElement);
    const cols = ['--focus-a', '--focus-b', '--break-a', '--break-b', '--over', '--text'].map((v) => css.getPropertyValue(v).trim());
    const ps = Array.from({ length: 140 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.42, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 4, r: Math.random() * 6 + 3, c: cols[(Math.random() * cols.length) | 0], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3 }));
    const t0 = performance.now();
    (function frame(t) {
      const k = (t - t0) / 2600; x.clearRect(0, 0, innerWidth, innerHeight);
      ps.forEach((p) => { p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.globalAlpha = Math.max(0, 1 - k); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); });
      if (k < 1) requestAnimationFrame(frame); else c.remove();
    })(t0);
  }

  // ───────────────────────── Boot ─────────────────────────
  bootDisk(); // the Mac app: pages come from their Markdown files
  if (!IS_POP) bindDrop();
  if (!IS_POP) $('#docSum').addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  S.docs.forEach(tidyKeys);
  if (S.run && S.run.kind === 'plan') syncRunFromDoc();
  applyTagTints();
  renderAll();
  if (PRIMARY) { if (S.run && S.run.phase === 'running') advance(); syncNative(); }
  if (!IS_POP) native({ type: 'zoom', level: +S.settings.zoom || 1 });
  // The window opens on the page; with a block running, the caret waits at the end of the running line.
  if (!IS_POP && !narrowMQ.matches) setTimeout(() => (runTaskLine(S.run, docById(S.run && S.run.docId)) >= 0 ? revealRun(true) : homeEd.focusEnd()), 100);
  else if (!IS_POP && isActive(S.run)) revealRun();
  // The main window persists what loading changed (a migration, pages found on disk). In the Mac app the menu bar
  // panel doesn't: its copy would overwrite the main window's and race it for the files.
  if (PRIMARY) save();
  // The Mac app shows the window once this first frame (in its font) is on screen, never an empty one.
  const T_BOOTED = performance.now();
  if (!IS_POP) document.fonts.ready.then(() => { const T_FONTS = performance.now(); requestAnimationFrame(() => {
    const ms = (v) => Math.round(v), nav = performance.getEntriesByType('navigation')[0] || {};
    native({ type: 'ready', t: { html: ms(nav.responseEnd || 0), script: ms(T_SCRIPT), booted: ms(T_BOOTED), fonts: ms(T_FONTS), frame: ms(performance.now()) } });
  }); });

  // The card changes shape at a few moments mid-block: the last minute, and a roll-on note running out.
  let moment = '';
  setInterval(() => {
    const r = S.run;
    if (PRIMARY && r && r.phase === 'running' && Date.now() >= r.segStart + segTotal()) advance();
    else renderTick();
    const m = `${lastMinute()}|${!!(r && r.toast && r.toast.until > Date.now())}`;
    if (m !== moment) { const first = !moment; moment = m; if (!first) renderAll(); }
  }, 250);
  // Keep "done by" times fresh while planning.
  setInterval(() => {
    if (document.querySelector('[data-armed]') || editors.some((e) => document.activeElement === e.ta)) return;
    renderAll();
  }, 30000);
  // A browser tab that's been hidden a while gets its repeating timers run about once a minute (Chrome's intensive
  // throttling), so a block could end, and chime, up to a minute late. One timeout aimed at the block's end, set
  // when the tab hides, isn't held back like that. The Mac app voices block ends natively.
  let wakeT;
  function armWake() {
    clearTimeout(wakeT);
    const r = S.run;
    if (isNative || !PRIMARY || !document.hidden || !r || r.phase !== 'running') return;
    wakeT = setTimeout(() => {
      if (S.run && S.run.phase === 'running' && Date.now() >= S.run.segStart + segTotal()) advance();
      armWake();
    }, Math.max(0, remainingMs()) + 40);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && PRIMARY && S.run && S.run.phase === 'running') advance();
    armWake();
  });
  // Browser: keep two tabs (e.g. ?view=pop) in sync.
  if (!isNative) window.addEventListener('storage', (e) => { if (e.key === STORE && e.newValue) { try { external(JSON.parse(e.newValue)); } catch (err) {} } });
})();
