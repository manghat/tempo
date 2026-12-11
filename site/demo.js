// Dynadoro launch page: a small, faithful copy of the app's ledger (parser, answers, timer) so the page shows the product working.
// Syntax rules match web/app.js. No dependencies, no network.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const POMO = 25, SHORT = 5, LONG = 15, EVERY = 4;
  // The page demos run on a fast clock (one real second is a minute) so visitors can watch blocks finish.
  const SPEED = 60, T0 = Date.now(), demoNow = () => T0 + (Date.now() - T0) * SPEED;

  // ───────────── Format ─────────────
  const fmtDur = (m) => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`; };
  const fmtClock = (ms) => {
    const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, p = (n) => String(n).padStart(2, '0');
    return h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`;
  };
  const TF = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const fmtTime = (t) => {
    const parts = TF.formatToParts(new Date(t));
    const clock = parts.filter((p) => p.type !== 'dayPeriod').map((p) => p.value).join('').trim();
    const period = (parts.find((p) => p.type === 'dayPeriod') || {}).value || '';
    return period ? `${clock} ${period.toLowerCase().replace(/\./g, '')}` : clock;
  };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);

  // ───────────── Parser (rules from web/app.js) ─────────────
  const BREAK_RE = /\b(break|rest|lunch|dinner|breakfast|brunch|snack|coffee|tea|walk|nap|stretch|breather|meditat\w*|recharge)\b/i;
  const UNIT = 'hours?|hrs?|h|minutes?|mins?|m|pomodoros?|pomos?|p|x';
  const SEP_RE = new RegExp(`^(.*?\\S)(?:\\s+[-–—:|=@]\\s*|\\s*[-–—:|=@]\\s+)(\\d+(?:\\.\\d+)?)\\s*(${UNIT})?\\.?\\s*$`, 'iu');
  const UNIT_RE = new RegExp(`^(.*?\\S)\\s+(\\d+(?:\\.\\d+)?)\\s*(${UNIT})\\.?\\s*$`, 'iu');
  const TAIL_RE = new RegExp(`^(.*?)(\\d+(?:\\.\\d+)?\\s*(?:${UNIT})?\\.?\\s*)$`, 'iu');
  const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"')]+[^\s<>"').,;:!?]/gi;
  const DONE_RE = /^(?:✓|✔|\[x\])\s*/i;
  // `#` then a letter is a tag, not a comment (same rule as web/app.js).
  const isComment = (t) => /^(#(?!\p{L})|\/\/)/u.test(t);
  const isQuestion = (t) => /^\?/.test(t);
  const indentOf = (raw) => { let c = 0; for (const ch of raw) { if (ch === ' ') c++; else if (ch === '\t') c += 2; else break; } return c; };
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  function taskMatch(line) {
    const m = line.match(SEP_RE) || line.match(UNIT_RE);
    return m && m[1].trim() && !/^[-–—:|=@]+$/.test(m[1].trim()) ? m : null;
  }

  // Units are per line, as measure() in web/app.js: m, h and p mean the same on every page; a bare number takes the
  // page's default (plan: minutes, project: pomodoros). `mins` includes the breaks inside a line in pomodoros;
  // `count` is set only on lines in pomodoros. A break word (`coffee - 10`) is a rest block in minutes on any page.
  // (The demo runs a plan's 2p as one 55 min block, and the break between two pomodoro lines as part of the second;
  // the app runs the parts.)
  const withBreaks = (n) => n * POMO + Math.max(0, n - 1) * SHORT + Math.floor(Math.max(0, n - 1) / EVERY) * (LONG - SHORT);
  function measureUnit(n, u, kind, brk) {
    u = (u || '').toLowerCase();
    const unit = !u ? (brk || kind === 'plan' ? 'm' : 'p') : /^h/.test(u) ? 'h' : /^m/.test(u) ? 'm' : 'p';
    if (unit !== 'p') { const mins = Math.round((unit === 'h' ? n * 60 : n) * 100) / 100; return { mins, focus: mins }; }
    const count = Math.max(1, Math.round(n));
    return { count, focus: count * POMO, mins: withBreaks(count) };
  }
  function parse(text, kind) {
    const L = text.split('\n').map((raw, i) => {
      const t = raw.trim();
      const l = { i, ind: t ? indentOf(raw) : -1, parent: -1, end: i, depth: 0, kids: false, done: false, name: '', type: 'blank' };
      if (!t) return l;
      if (isComment(t)) return Object.assign(l, { type: 'comment', name: t.toLowerCase() });
      if (isQuestion(t)) return Object.assign(l, { type: 'q', q: t.slice(1).trim().toLowerCase(), name: t.toLowerCase() });
      const own = DONE_RE.test(t), line = t.replace(DONE_RE, '').trim();
      const label = line.replace(/\s+[-–—:|=@]+$/, '') || line;
      Object.assign(l, { own, done: own, type: 'note', name: label.toLowerCase(), title: cap(label) });
      const m = taskMatch(line);
      if (!m) return l;
      let name = m[1].trim();
      const pm = name.match(/^(.*?)\s*\((.*)\)\s*$/);
      if (pm) name = pm[1].trim() || pm[2].trim();
      const item = { type: 'task', title: cap(name), name: m[1].trim().toLowerCase(), isBreak: BREAK_RE.test(line) };
      Object.assign(item, measureUnit(parseFloat(m[2]), m[3], kind, item.isBreak));
      if (item.isBreak && item.count != null) { delete item.count; item.focus = 0; }
      if (!(item.mins > 0)) return l;
      return Object.assign(l, item);
    });
    const stack = [];
    L.forEach((l, i) => {
      if (l.type === 'blank') return;
      while (stack.length && L[stack[stack.length - 1]].ind >= l.ind) stack.pop();
      const p = stack.length ? stack[stack.length - 1] : -1;
      if (p >= 0) {
        const P = L[p];
        l.parent = p; l.depth = P.depth + 1; P.kids = true; if (P.done) l.done = true;
        l.key = `${P.key} › ${l.name}`;
        for (let a = p; a >= 0; a = L[a].parent) L[a].end = i;
      } else l.key = l.name;
      stack.push(i);
    });
    L.forEach((l) => { if (l.type === 'task') for (let a = l.parent; a >= 0; a = L[a].parent) L[a].group = true; });
    L.forEach((l) => { l.step = l.type === 'task' && !l.group; });
    return L;
  }
  const inside = (L, g, l) => l.i > g.i && l.i <= g.end;
  const scopeOf = (L, l) => (l.parent >= 0 && L[l.parent].group ? L[l.parent] : null);

  // Roll-up, as rollup() in the app: a parent's own number is its size until it's broken down, so it counts
  // max(own number, children). gap = the part not split into steps yet ("spare"), over = children past it (gold).
  // Everything is in minutes: focus minutes in a project (a pomodoro is POMO of them, a rest block none), clock time in
  // a plan. `u` is the unit a line reads in: its own number's, else the page's. open = open steps plus open gaps.
  function rollup(L, kind, P = {}) {
    const R = new Map(), plan = kind === 'plan', base = plan ? 'm' : 'p';
    const get = (i) => R.get(i) || R.set(i, { u: base, size: 0, kids: 0, budget: 0, gap: 0, over: 0, gaps: 0, counted: 0, open: 0 }).get(i);
    get(-1);
    const all = plan ? withLeads(L.filter((l) => l.step)) : [];
    for (let i = L.length - 1; i >= 0; i--) {
      const l = L[i];
      if (l.type !== 'task' && !l.group) continue;
      const g = get(i);
      if (l.step) {
        const d = P[l.key] || 0, ok = plan || l.count == null ? l.done : l.done || d >= l.count;
        g.size = plan ? l.mins : l.isBreak ? 0 : l.focus;
        g.counted = plan ? 0 : ok ? g.size : l.count == null ? 0 : Math.min(d, l.count) * POMO;
        g.open = ok || (!plan && l.isBreak) ? 0 : 1;
      } else {
        if (l.type === 'task') { g.u = l.count != null ? 'p' : 'm'; g.budget = g.u === 'p' ? l.focus : l.mins; }
        let kids = g.kids;
        if (plan) { const xs = all.filter((x) => inside(L, l, x.l)); kids = g.u === 'p' ? sum(xs, (x) => (x.l.isBreak ? 0 : x.l.focus)) : sum(xs, (x) => x.l.mins + x.lead) - (xs.length ? xs[0].lead : 0); }
        g.size = plan ? g.kids : Math.max(g.budget, kids); g.gap = Math.max(0, g.budget - kids); g.over = g.budget ? Math.max(0, kids - g.budget) : 0;
        if (l.done) { g.counted = plan ? 0 : g.size; g.open = 0; g.gaps = 0; } else if (g.gap) { g.gaps += g.gap; if (!plan) g.open++; }
      }
      const p = get(l.parent); p.kids += g.size; p.counted += g.counted; p.open += g.open; p.gaps += g.gaps;
    }
    R.get(-1).size = R.get(-1).kids;
    return R;
  }
  // The break before a pomodoro line that follows another one (long every EVERY, counted across the run).
  function withLeads(steps) {
    let n = 0, prev = false;
    return steps.map((l) => {
      const p = l.count != null, lead = p && prev ? (n % EVERY === 0 ? LONG : SHORT) : 0;
      if (p) n += l.count; prev = p;
      return { l, lead };
    });
  }
  // Minutes in a unit, as fmtU() in the app: "1h 20m", or "2p 10m" (a bare "2" when it's whole pomodoros).
  const whole = (m) => m % POMO === 0;
  const fmtP = (m, bare) => { const p = Math.floor(m / POMO), r = m - p * POMO; return r ? `${p ? `${p}p ` : ''}${fmtDur(r)}` : bare || !p ? String(p) : `${p}p`; };
  const fmtU = (m, u) => (u === 'p' ? fmtP(m, true) : fmtDur(m));
  const pomoWords = (m) => (whole(m) ? plural(m / POMO, 'pomodoro') : fmtP(m));
  const frac = (g) => (g.u === 'm' ? [fmtDur(g.counted), fmtDur(g.size)] : [g.counted, g.size].map((m) => fmtP(m, whole(g.counted) && whole(g.size))));
  // Next to a parent with its own number: "15m over" (gold) or "45m spare" (quiet).
  const sizeNote = (g) => (g.over ? `<span class="a-over">${fmtU(g.over, g.u)} over</span>` : g.gap ? `<span class="a-gap">${fmtU(g.gap, g.u)} spare</span>` : '');

  // Syntax colouring, as hlLine() in the app.
  // Links, [[wiki links]], [label](url) and #tags, as decorate() in the app.
  const TAG_RE = /(^|[\s(])#(\p{L}[\p{L}\p{N}_-]*(?:\/[\p{L}\p{N}_-]+)*)/gu;
  const linkify = (h) => h
    .replace(/\[\[([^[\]\n]+?)\]\]/g, '<span class="hl-wiki">$&</span>')
    .replace(/\[([^[\]\n]+)\]\(((?:https?:\/\/|www\.)[^\s)]+)\)/gi, '<span class="hl-mdl">[<span class="hl-link">$1</span>](<span class="hl-url">$2</span>)</span>')
    .replace(URL_RE, (u, i, s) => (s.slice(Math.max(0, i - 19), i).endsWith('class="hl-url">') ? u : `<span class="hl-link">${u}</span>`))
    .replace(TAG_RE, '$1<span class="hl-tag">#$2</span>');
  // `bud` marks a parent's own number as an estimate ('est', or 'over' in gold), never the total.
  function hl(raw, kind, bud) {
    const t = raw.trim();
    if (!t) return esc(raw);
    const dm = !isComment(t) && !isQuestion(t) && raw.match(/^([ \t]*)(✓|✔|\[x\])(\s*)/i);
    if (dm) return `${esc(dm[1])}<span class="hl-check">${esc(dm[2])}</span>${esc(dm[3])}<span class="hl-done">${hl(raw.slice(dm[0].length), kind, bud)}</span>`;
    if (isComment(t)) return `<span class="hl-comment">${linkify(esc(raw))}</span>`;
    if (isQuestion(t)) return `<span class="hl-q">${esc(raw)}</span>`;
    const m = taskMatch(t) && raw.match(TAIL_RE);
    if (!m || !m[1].trim()) return `<span class="hl-note">${linkify(esc(raw))}</span>`;
    const brk = BREAK_RE.test(raw), cls = brk ? 'hl-break' : 'hl-task';
    const pre = linkify(esc(m[1]))
      .replace(/\(([^)]*)\)/g, '<span class="hl-paren">($1)</span>')
      .replace(/([-–—:|=@])(\s*)$/, '<span class="hl-sep">$1</span>$2');
    // A bare number shows the page's unit faintly after it (drawn by CSS from data-u, not part of the text).
    const est = bud ? ` hl-est${bud === 'over' ? ' over' : ''}` : '', g = m[2].match(/^(\d+(?:\.\d+)?)(\s*)$/);
    const num = g ? `<span class="hl-num${est}">${g[1]}</span><span class="hl-u" data-u="${brk || kind === 'plan' ? 'm' : 'p'}"></span>${g[2]}` : `<span class="hl-num${est}">${esc(m[2])}</span>`;
    return `<span class="${cls}">${pre}${num}</span>`;
  }
  const budMarks = (L, R) => { const b = []; L.forEach((l) => { if (l.group && l.type === 'task') b[l.i] = R.get(l.i).over ? 'over' : 'est'; }); return b; };

  // ───────────── Plan model ─────────────
  function planModel(ed, now) {
    const L = parse(ed.text, 'plan'), r = ed.run, RU = rollup(L, 'plan'), steps = planSteps(L);
    if (r && r.phase !== 'done') {
      const k = steps.findIndex((s) => s.key === r.key);
      if (k >= 0) r.idx = k;
      if (r.phase === 'running') {
        while (r.idx < steps.length && now - r.segStart >= steps[r.idx].mins * 60000) { r.segStart += steps[r.idx].mins * 60000; r.idx++; }
      }
      if (r.idx >= steps.length) { r.phase = 'done'; ed.total = sum(steps, (s) => s.mins); }
      else r.key = steps[r.idx].key;
    }
    const live = !!r && (r.phase === 'running' || r.phase === 'paused'), done = !!r && r.phase === 'done';
    const at = new Map();
    let t = now;
    if (live) t = now - ((r.phase === 'paused' ? r.pausedAt : now) - r.segStart);
    steps.forEach((s, k) => { if (done || (live && k < r.idx)) return; at.set(s.i, t); t += s.mins * 60000; });
    const passed = (s) => done || (live && steps.indexOf(s) < r.idx);
    const cur = live ? steps[r.idx] : null;
    const endOf = (list) => { const left = list.filter((s) => !passed(s)); if (!left.length) return now; const z = left[left.length - 1]; return at.get(z.i) + z.mins * 60000; };

    const rows = [], dim = new Set(), bands = [];
    L.forEach((l) => {
      if (l.done && l.type !== 'blank') { dim.add(l.i); if (l.type === 'task' && (l.own || l.step)) rows[l.i] = { html: '<span class="a-ok">✓</span>', cls: 'done' }; return; }
      if (l.type === 'q') { rows[l.i] = planQ(l.q, scopeOf(L, l) ? steps.filter((s) => inside(L, scopeOf(L, l), s)) : steps); return; }
      if (l.group) {
        const mine = steps.filter((s) => inside(L, l, s)), total = sum(mine, (s) => s.mins) - (mine.length ? mine[0].lead : 0);
        if (!mine.length) return;
        if (mine.every(passed)) { dim.add(l.i); rows[l.i] = { html: `<span class="a-ok">✓</span><span class="a-d">${fmtDur(RU.get(l.i).size)}</span>`, cls: 'group done' }; return; }
        const first = mine.find((s) => !passed(s)), running = cur && mine.includes(cur);
        const over = running ? '' : sizeNote(RU.get(l.i));
        // The demo cards are narrow: next to a note, the start time (the same as its first step's) makes room.
        const when = running ? `until ${fmtTime(endOf(mine))}` : over ? '' : fmtTime(at.get(first.i) + first.lead * 60000);
        rows[l.i] = { html: `<span class="a-t">${when}</span>${over}<span class="a-d">${fmtDur(total)}</span>`, cls: 'group' + (ed.glow === l.key ? ' glow' : '') };
        return;
      }
      if (!l.step) return;
      const b = l.isBreak ? ' b' : '';
      if (passed(l)) { dim.add(l.i); rows[l.i] = { html: `<span class="a-ok">✓</span><span class="a-d">${fmtDur(l.mins - l.lead)}</span>`, cls: 'done' }; return; }
      if (l === cur) {
        const el = (r.phase === 'paused' ? r.pausedAt : now) - r.segStart, rem = l.mins * 60000 - el;
        bands.push({ i: l.i, p: Math.min(100, (el / (l.mins * 60000)) * 100), b: l.isBreak });
        rows[l.i] = { html: `<span class="a-live${b}">${r.phase === 'paused' ? 'paused · ' : ''}${fmtClock(rem)}</span>` };
        return;
      }
      const split = !l.isBreak && l.mins > 4 * POMO ? '<span class="a-split">split</span>' : '';
      rows[l.i] = { html: `${split}<span class="a-t">${fmtTime(at.get(l.i) + l.lead * 60000)}</span><span class="a-d${b}">${fmtDur(l.mins - l.lead)}</span>` };
    });

    function planQ(q, pick) {
      const hint = { html: '<span class="a-q">ask finish · left · focus · breaks · next</span>', cls: 'a-hint' };
      if (!q) return hint;
      if (!pick.length) return { html: '<span class="a-q">no blocks yet</span>', cls: 'a-hint' };
      const left = pick.filter((s) => !passed(s)), total = sum(pick, (s) => s.mins), focus = sum(pick.filter((s) => !s.isBreak), (s) => s.focus), end = endOf(pick);
      const a = (h) => ({ html: `<span class="a-q">${h}</span>` });
      if (/finish|end|done|when|until/.test(q)) return a(left.length ? `${live ? '' : 'if you start now, '}${fmtTime(end)}` : 'done');
      if (/left|remain/.test(q)) return a(live ? `${fmtDur(Math.max(0, Math.ceil((end - now) / 60000)))} left` : `${fmtDur(total)} planned`);
      if (/focus|work/.test(q)) return a(`${fmtDur(focus)} of focus`);
      if (/break|rest/.test(q)) return a(total - focus ? `${fmtDur(total - focus)} of breaks` : 'no breaks planned');
      if (/total|plan|long|length/.test(q)) return a(`${fmtDur(total)} · ${plural(pick.length, 'block')}`);
      if (/now|current/.test(q)) return a(cur ? esc(cur.title) : 'not running');
      if (/next/.test(q)) { const n = left.find((s) => s !== cur); return a(n ? `${esc(n.title)} at ${fmtTime(at.get(n.i) + n.lead * 60000)}` : 'nothing after this'); }
      return hint;
    }

    // Dock
    const total = sum(steps, (s) => s.mins), end = endOf(steps);
    let dock;
    if (done) dock = { sum: 'Done', sub: `Planned ${fmtDur(ed.total || total)}. Nice work.`, pri: ['again', 'Run it again'] };
    else if (live) {
      dock = {
        chip: { t: fmtClock(cur.mins * 60000 - ((r.phase === 'paused' ? r.pausedAt : now) - r.segStart)), title: cur.title, b: cur.isBreak, paused: r.phase === 'paused' },
        sum: fmtTime(end), sub: `finish · ${fmtDur(Math.ceil((end - now) / 60000))} left`,
        sec: ['skip', 'Finish block'], pri: r.phase === 'paused' ? ['toggle', 'Resume'] : ['toggle', 'Pause'],
      };
    } else if (steps.length) dock = { sum: fmtDur(total), sub: `finish ${fmtTime(end)} if you start now`, pri: ['start', 'Start plan', '⌘↵'] };
    else dock = { sum: '', sub: 'Write a block, like Read - 25', pri: null };
    return { rows, dim, bands, dock, L, bud: budMarks(L, RU) };
  }
  // The blocks a plan runs, in order: its open steps. A parent's spare time is shown, never run.
  // The break between two pomodoro lines runs as the start of the second (`lead`, included in its mins here).
  const planSteps = (L) => { const xs = withLeads(L.filter((l) => l.step && !l.done)); xs.forEach(({ l, lead }) => { l.lead = lead; l.mins += lead; }); return xs.map((x) => x.l); };

  // ───────────── Project model ─────────────
  function projModel(ed, now) {
    const L = parse(ed.text, 'project'), P = ed.progress, r = ed.run;
    const steps = L.filter((l) => l.step && l.count != null), got = (s) => P[s.key] || 0;
    const isDone = (s) => s.done || got(s) >= s.count;
    if (r && r.phase === 'running' && now - r.segStart >= POMO * 60000) logPomo(ed);
    const RU = rollup(L, 'project', P);
    // The same numbers everywhere: a branch's (or the page's) roll-up node.
    const stats = (g) => ({ planned: g.size, counted: g.counted, left: Math.max(0, g.size - g.counted), gap: g.gaps });
    // What's left on the clock, in order: a break only between two pomodoros; the spare part comes last.
    const runMins = (list, gap) => {
      const seq = []; list.forEach((s) => { if (s.count == null) { if (!s.done) seq.push(s.mins); } else if (!isDone(s)) for (let k = got(s); k < s.count; k++) seq.push('p'); });
      for (; gap >= POMO; gap -= POMO) seq.push('p'); if (gap) seq.push(gap);
      let t = 0, n = 0; seq.forEach((x, i) => { if (x !== 'p') { t += x; return; } if (i && seq[i - 1] === 'p') t += n % EVERY === 0 ? LONG : SHORT; t += POMO; n++; });
      return t;
    };
    const next = steps.find((s) => !isDone(s));
    const run = ed.run, runStep = run && steps.find((s) => s.key === run.key);
    const rows = [], dim = new Set(), bands = [];
    L.forEach((l) => {
      if (l.type === 'q') { const g = scopeOf(L, l); rows[l.i] = projQ(l.q, L.filter((s) => s.step && (!g || inside(L, g, s))), RU.get(g ? g.i : -1)); return; }
      if (l.group) {
        const G = RU.get(l.i), st = stats(G), all = !G.open, [dn, sz] = frac(G); if (!G.size) return;
        if (all || l.done) dim.add(l.i);
        const pct = st.planned ? Math.min(100, (st.counted / st.planned) * 100) : 0;
        rows[l.i] = {
          html: all ? `<span class="a-ok">✓</span><span class="a-d">${dn}</span>` : `${l.done ? '' : sizeNote(G)}<span class="a-bar"><i style="width:${pct}%"></i></span><span class="a-d">${dn}/${sz}</span>`,
          cls: 'group' + (all ? ' done' : '') + (ed.glow === l.key ? ' glow' : ''),
        };
        return;
      }
      if (!l.step) { if (l.done && l.type !== 'blank') dim.add(l.i); return; }
      // A line in minutes is a small chore: one block of its minutes, no dots.
      if (l.count == null) { if (l.done) dim.add(l.i); rows[l.i] = { html: `${l.done ? '<span class="a-ok">✓</span>' : ''}<span class="a-d">${fmtDur(l.mins)}</span>`, cls: l.done ? 'done' : '' }; return; }
      const g = got(l), n = Math.max(l.count, g), running = runStep === l;
      let dots = '';
      for (let k = 0; k < n; k++) {
        const c = k < g ? (k < l.count ? ' on' : ' over') : running && k === g ? ' cur' : '';
        dots += `<button class="dot${c}" data-dot="${k}" data-key="${esc(l.key)}" aria-label="${esc(l.title)}: ${k < g ? 'unlog' : 'log'} pomodoro ${k + 1}"></button>`;
      }
      if (isDone(l)) dim.add(l.i);
      const count = l.done && g < l.count ? `${g}/${l.count} ✓` : `${g}/${l.count}`;
      const live = running ? `<span class="a-live">${run.phase === 'paused' ? 'paused · ' : ''}${fmtClock(POMO * 60000 - ((run.phase === 'paused' ? run.pausedAt : now) - run.segStart))}</span>` : '';
      if (running) bands.push({ i: l.i, p: Math.min(100, (((run.phase === 'paused' ? run.pausedAt : now) - run.segStart) / (POMO * 60000)) * 100) });
      const play = !run && l === next ? `<button class="a-play" data-play="${esc(l.key)}" aria-label="Start a pomodoro on ${esc(l.title)}"><svg viewBox="0 0 12 12" fill="currentColor"><path d="M3 1.8v8.4L10 6z"/></svg></button>` : '';
      const split = !isDone(l) && l.count > 4 ? '<span class="a-split">split</span>' : '';
      rows[l.i] = { html: `${split}${live}<span class="a-dots">${dots}</span><span class="a-d${g > l.count ? ' a-over' : ''}">${count}</span>${play}`, cls: isDone(l) ? 'done' : '' };
    });
    function projQ(q, pick, G) {
      const hint = { html: '<span class="a-q">ask left · days · done · next</span>', cls: 'a-hint' };
      if (!q) return hint;
      const st = stats(G), a = (h) => ({ html: `<span class="a-q">${h}</span>` });
      if (!st.planned) return { html: '<span class="a-q">no tasks yet</span>', cls: 'a-hint' };
      const clock = runMins(pick, st.gap);
      if (/day/.test(q)) return a(st.left ? `${plural(Math.ceil(st.left / POMO / 8), 'day')} at 8 a day` : 'all done');
      // A time that includes breaks says so; one that's only focus says "of focus" (docs/MODES.md).
      if (/left|remain/.test(q)) return a(st.left ? `${pomoWords(st.left)}${st.gap ? ` (${fmtP(st.gap, whole(st.left))} spare)` : ''} · ${fmtDur(clock)} with breaks` : 'all done');
      if (/done|progress/.test(q)) return a(frac({ ...G, u: 'p' }).join(' of '));
      if (/total|estimate/.test(q)) return a(`${pomoWords(st.planned)} · ${fmtDur(st.planned)} of focus`);
      if (/finish|when|end/.test(q)) return a(st.left ? `${fmtTime(now + clock * 60000)}, with breaks, if nonstop` : 'all done');
      if (/next/.test(q)) { const n = pick.find((s) => (s.count == null ? !s.done : !isDone(s))); return a(n ? esc(n.title) : st.left ? 'no step planned yet' : 'all done'); }
      return hint;
    }
    const st = stats(RU.get(-1)), [pd, ps] = frac(RU.get(-1)), unit = whole(st.counted) && whole(st.planned);
    let dock;
    if (runStep) {
      dock = {
        chip: { t: fmtClock(POMO * 60000 - ((run.phase === 'paused' ? run.pausedAt : now) - run.segStart)), title: runStep.title, paused: run.phase === 'paused' },
        sum: `${pd}/${ps}`, sub: unit ? 'pomodoros done' : 'done', sec: ['skip', 'Finish'], pri: run.phase === 'paused' ? ['toggle', 'Resume'] : ['toggle', 'Pause'],
      };
    } else {
      if (run) ed.run = null;
      dock = { sum: `${pd} of ${ps}`, sub: ed.msg || `${unit ? 'pomodoros · ' : ''}${fmtP(st.left, unit)} left`, pri: next ? ['start', `Start · ${next.title}`] : null };
    }
    return { rows, dim, bands, dock, L, next, bud: budMarks(L, RU) };
  }

  // Finishing a pomodoro logs a dot; finishing a branch's last step makes its line glow once.
  function logPomo(ed) {
    const key = ed.run.key, before = parse(ed.text, 'project');
    // A branch is done when nothing in it is open: every step full and nothing left spare.
    const doneNow = (L, P) => { const RU = rollup(L, 'project', P); return L.filter((g) => g.group && !RU.get(g.i).open).map((g) => g.key); };
    const was = doneNow(before, ed.progress);
    ed.progress[key] = (ed.progress[key] || 0) + 1;
    const fresh = doneNow(before, ed.progress).filter((k) => !was.includes(k));
    ed.run = null;
    const step = before.find((l) => l.key === key);
    if (fresh.length) {
      const g = before.find((l) => l.key === fresh[fresh.length - 1]);
      ed.glow = g.key; ed.msg = `${g.title} is done. All of it.`;
    } else ed.msg = `Logged on ${step ? step.title : 'that step'}. Take five.`;
    clearTimeout(ed.msgT);
    ed.msgT = setTimeout(() => { ed.msg = ''; ed.glow = null; render(ed); }, 4200);
  }

  // ───────────── Ledger ─────────────
  const all = [];
  function makeLedger(host, opts) {
    host.innerHTML = '<div class="lg-bands"></div><div class="lg-text"><div class="lg-gut" aria-hidden="true"></div><div class="lg-mirror" aria-hidden="true"></div>' +
      `<textarea spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" wrap="off" aria-label="${esc(opts.label)}"></textarea></div><div class="lg-ans"></div>`;
    const ed = {
      host, kind: host.dataset.kind, text: opts.text, progress: opts.progress || {}, run: null, dock: opts.dock ? $(opts.dock) : null,
      ta: $('textarea', host), mirror: $('.lg-mirror', host), gut: $('.lg-gut', host), ans: $('.lg-ans', host), bandsEl: $('.lg-bands', host),
      rowEls: [], bandEls: [], lastMirror: '', lastGut: '', cw: 0,
    };
    ed.ta.value = ed.text;
    ed.ta.addEventListener('input', () => { ed.text = ed.ta.value; render(ed); });
    ed.ta.addEventListener('scroll', () => {
      ed.ta.scrollTop = 0;
      const x = `translateX(${-ed.ta.scrollLeft}px)`; ed.mirror.style.transform = x; ed.gut.style.transform = x;
    });
    ed.ta.addEventListener('keydown', (e) => keys(ed, e));
    ed.ans.addEventListener('click', (e) => {
      const d = e.target.closest('[data-dot]'), p = e.target.closest('[data-play]');
      if (d) { const k = d.dataset.key, i = +d.dataset.dot, g = ed.progress[k] || 0; ed.progress[k] = g === i + 1 ? i : i + 1; render(ed); }
      else if (p) act(ed, 'start', p.dataset.play);
    });
    if (ed.dock) ed.dock.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) act(ed, b.dataset.a); });
    if (window.ResizeObserver) new ResizeObserver(() => { ed.cw = 0; ed.lastGut = ''; render(ed); }).observe(host);
    all.push(ed);
    render(ed);
    return ed;
  }

  function act(ed, a, key) {
    const now = demoNow(), r = ed.run;
    if (a === 'start' || a === 'again') {
      if (ed.kind === 'plan') ed.run = { phase: 'running', idx: 0, key: null, segStart: now };
      else { const m = projModel(ed, now), k = key || (m.next && m.next.key); if (!k) return; ed.msg = ''; ed.run = { phase: 'running', key: k, segStart: now }; }
    } else if (a === 'toggle' && r) {
      if (r.phase === 'running') { r.phase = 'paused'; r.pausedAt = now; }
      else if (r.phase === 'paused') { r.segStart += now - r.pausedAt; r.phase = 'running'; }
    } else if (a === 'skip' && r) {
      if (ed.kind === 'project') logPomo(ed);
      else {
        const PL = parse(ed.text, 'plan'), steps = planSteps(PL), cur = steps[r.idx];
        if (cur) {
          // Finishing early: the next block starts now, as in the app.
          r.idx++; r.key = steps[r.idx] ? steps[r.idx].key : null; r.segStart = now;
          if (r.phase === 'paused') r.pausedAt = now;
          const L = PL;
          for (let g = cur.parent; g >= 0; g = L[g].parent) {
            const G = L[g], mine = steps.filter((s) => inside(L, G, s));
            if (mine.length && mine.every((s) => steps.indexOf(s) < r.idx)) { ed.glow = G.key; clearTimeout(ed.msgT); ed.msgT = setTimeout(() => { ed.glow = null; render(ed); }, 1700); }
          }
        }
      }
    }
    render(ed);
  }

  function measure(ed) {
    const c = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(ed.mirror);
    c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ed.cw = c.measureText('MMMMMMMMMM').width / 10;
    ed.lh = parseFloat(cs.lineHeight) || 30;
    ed.gw = parseFloat(getComputedStyle(ed.host).getPropertyValue('--gut')) || 18;
  }

  function render(ed) {
    const now = demoNow(), m = ed.kind === 'plan' ? planModel(ed, now) : projModel(ed, now);
    const lines = ed.text.split('\n');
    const mh = lines.map((raw, i) => `<div class="ln${m.dim.has(i) ? ' ln-done' : ''}">${hl(raw, ed.kind, m.bud[i])}</div>`).join('') + '<div class="ln"></div>';
    if (mh !== ed.lastMirror) { ed.mirror.innerHTML = mh; ed.lastMirror = mh; ed.ta.scrollTop = 0; }
    if (!ed.cw) measure(ed);

    // Bullets on parents only, in the margin, with faint indent guides.
    let gut = '';
    m.L.forEach((l) => {
      if (!l.kids) return;
      const x = ed.gw + l.ind * ed.cw;
      gut += `<span class="lg-bul" style="top:${l.i * ed.lh}px;left:${x - 18}px"><i></i></span>`;
      gut += `<span class="lg-guide" style="top:${(l.i + 1) * ed.lh + 4}px;height:${(l.end - l.i) * ed.lh - 8}px;left:${x + 2.5}px"></span>`;
    });
    if (gut !== ed.lastGut) { ed.gut.innerHTML = gut; ed.lastGut = gut; }

    // Answers, updated row by row so clicks never land on a replaced element.
    const n = Math.max(lines.length, ed.rowEls.length);
    for (let i = 0; i < n; i++) {
      const row = i < lines.length ? m.rows[i] : null, html = row ? row.html : '', cls = 'ans-row' + (row && row.cls ? ' ' + row.cls : '');
      let el = ed.rowEls[i];
      if (!html) { if (el) { el.remove(); ed.rowEls[i] = null; } continue; }
      if (!el) { el = ed.rowEls[i] = document.createElement('div'); el.style.top = `calc(${i} * var(--lh))`; ed.ans.appendChild(el); el._h = ''; el._c = ''; }
      if (el._h !== html) { el.innerHTML = html; el._h = html; }
      if (el._c !== cls) { el.className = cls; el._c = cls; }
    }
    ed.rowEls.length = lines.length;

    const bh = m.bands.map((b) => `<div class="band${b.b ? ' b' : ''}" style="top:calc(${b.i} * var(--lh));--p:${b.p.toFixed(2)}%"></div>`).join('');
    if (bh !== ed.lastBands) { ed.bandsEl.innerHTML = bh; ed.lastBands = bh; }
    if (ed.dock) renderDock(ed, m.dock);
  }

  function renderDock(ed, d) {
    const chip = d.chip ? `<div class="chip${d.chip.b ? ' b' : ''}${d.chip.paused ? ' paused' : ''}" aria-hidden="true"><span class="live-dot"></span><b>${d.chip.t}</b><span>${esc(d.chip.title)}</span></div>` : '';
    const btn = (x, c) => (x ? `<button class="btn ${c}" data-a="${x[0]}">${esc(x[1])}${x[2] ? `<kbd>${x[2]}</kbd>` : ''}</button>` : '');
    const html = `${chip}<div class="dock-sum" aria-live="polite"><b>${esc(d.sum)}</b><span>${esc(d.sub)}</span></div><div class="dock-act">${btn(d.sec, 'sec')}${btn(d.pri, 'pri')}</div>`;
    if (html === ed.lastDock) return;
    // Keep the clock ticking without re-announcing: only rebuild when the structure changes.
    const shape = html.replace(/<b>[^<]*<\/b>/g, '');
    if (shape === ed.lastShape && d.chip) { const b = ed.dock.querySelectorAll('b'); b[0].textContent = d.chip.t; b[1].textContent = d.sum; }
    else ed.dock.innerHTML = html;
    ed.lastDock = html; ed.lastShape = shape;
  }

  // ───────────── Keys (a subset of the app's) ─────────────
  function replace(ed, a, b, text, caret) {
    const ta = ed.ta;
    ta.focus(); ta.setSelectionRange(a, b);
    const ok = text ? document.execCommand('insertText', false, text) : document.execCommand('delete');
    if (!ok) ta.setRangeText(text, a, b, 'end');
    if (caret != null) ta.setSelectionRange(caret, caret);
    ed.text = ta.value; render(ed);
  }
  function keys(ed, e) {
    const ta = ed.ta, v = ta.value, s = ta.selectionStart, en = ta.selectionEnd, mod = e.metaKey || e.ctrlKey;
    const ls = v.lastIndexOf('\n', s - 1) + 1, le0 = v.indexOf('\n', en), le = le0 < 0 ? v.length : le0, line = v.slice(ls, le);
    if (mod && e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      const ind = line.match(/^[ \t]*/)[0], dm = line.slice(ind.length).match(/^(✓|✔|\[x\])\s*/i);
      const next = dm ? ind + line.slice(ind.length + dm[0].length) : ind + '✓ ' + line.slice(ind.length);
      return replace(ed, ls, le, next, ls + next.length);
    }
    if (mod && e.key === 'Enter') {
      e.preventDefault();
      const r = ed.run;
      return act(ed, !r ? 'start' : r.phase === 'done' ? 'again' : 'toggle');
    }
    if (e.key === 'Tab' && !mod) {
      e.preventDefault();
      const t = line.trim();
      if (!e.shiftKey && !e.altKey && s === en && s === le && t && !taskMatch(t) && !isComment(t) && !isQuestion(t) && !/[-–—:|=@]\s*$/.test(t)) {
        ed.tabAt = s + 3; return replace(ed, s, s, ' - ', s + 3);
      }
      if (!e.shiftKey && ed.tabAt === s && line.endsWith(' - ')) {
        ed.tabAt = null; const next = '  ' + line.slice(0, -3); return replace(ed, ls, le, next, ls + next.length);
      }
      ed.tabAt = null;
      const block = v.slice(ls, le).split('\n');
      const out = block.map((x) => (e.shiftKey ? x.replace(/^( {1,2}|\t)/, '') : x.trim() || block.length === 1 ? '  ' + x : x)).join('\n');
      const delta = out.split('\n')[0].length - block[0].length;
      replace(ed, ls, le, out);
      if (s === en) ta.setSelectionRange(Math.max(ls, s + delta), Math.max(ls, s + delta)); else ta.setSelectionRange(ls, ls + out.length);
      return;
    }
    if (e.key === 'Enter' && !mod && !e.altKey && !e.shiftKey) {
      e.preventDefault(); ed.tabAt = null;
      const ind = line.match(/^[ \t]*/)[0];
      if (!line.trim() && ind) { const out = ind.slice(2); return replace(ed, ls, le, out, ls + out.length); }
      const ins = '\n' + ind; return replace(ed, s, en, ins, s + ins.length);
    }
    ed.tabAt = null;
  }

  // ───────────── Typing the hero page ─────────────
  function typeInto(ed, full, then) {
    let i = 0; ed.typing = true;
    const stop = () => {
      if (!ed.typing) return;
      ed.typing = false; clearTimeout(ed.typeT);
      ed.text = full; ed.ta.value = full; render(ed); then(true);
    };
    ['pointerdown', 'keydown', 'focus'].forEach((ev) => ed.ta.addEventListener(ev, stop, { once: true }));
    ed.dock.addEventListener('pointerdown', stop, { once: true });
    const step = () => {
      if (!ed.typing) return;
      // Indentation appears at once; letters at a typing pace.
      i++; while (full[i - 1] === ' ' && full[i] === ' ') i++;
      ed.text = full.slice(0, i); ed.ta.value = ed.text; render(ed);
      if (i >= full.length) { ed.typing = false; then(false); return; }
      const ch = full[i - 1];
      ed.typeT = setTimeout(step, ch === '\n' ? 170 : 16 + Math.random() * 30);
    };
    step();
  }

  // ───────────── Pages ─────────────
  const HERO = `Write the proposal - 45
  use the old outline
break (walk) - 10
Design review: 30
Inbox zero 20m
lunch - 45
Ship pricing - 1.5h

? finish
? focus`;
  const PLAN = `Write proposal - 20
break (call mom) - 5
Draft the pitch - 30
break (lunch) - 40
Email the team: 15

? left
? breaks`;
  const PROJECT = `Launch the website
  Write the copy - 3
  Build - 5
  Deploy - 1
Market research - 3
  pricing, reviews
MVP scoping - 4

? done
? days`;
  const OUTLINE = `Launch the site - 3h
  Write the copy
    Hero copy - 45
    About page - 30
  Build - 2h
    rough is fine
  break (walk) - 15
  Deploy - 20

? focus
? breaks`;

  const hero = makeLedger($('#heroLedger'), { text: REDUCE ? HERO : '', label: 'Day plan. Edit it: each line with a number is a timed block.', dock: '#heroDock' });
  makeLedger($('#planLedger'), { text: PLAN, label: 'Day plan example' });
  makeLedger($('#projectLedger'), {
    text: PROJECT, label: 'Project example: numbers are pomodoros', dock: '#projectDock',
    progress: { 'launch the website › write the copy': 3, 'launch the website › build': 2, 'market research': 4 },
  });
  makeLedger($('#outlineLedger'), { text: OUTLINE, label: 'Outline example: indent a line to make it a step of the line above' });
  const NOTES = `Pricing #work/clients - 45
  tiers from [[Research]]
Call Priya #work - 30
Read [brief](https://a.co) - 20
Newsletter #writing - 1h
  see [[Launch › Ideas]]

# comments: # then a space`;
  makeLedger($('#notesLedger'), { text: NOTES, label: 'Tags and links example' });

  const autoStart = (interrupted) => { if (!interrupted) setTimeout(() => { if (!hero.run && document.activeElement !== hero.ta) act(hero, 'start'); }, 700); };
  if (REDUCE) autoStart(false);
  else setTimeout(() => typeInto(hero, HERO, autoStart), 500);

  // ───────────── Timer mock & menu bar ─────────────
  const FM_TOTAL = POMO * 60000, fmStart = Date.now() - 6 * 60000 - 18000, C = 2 * Math.PI * 92;
  const BAR = ['clock', 'minutes', 'pie', 'bar', 'dots', 'moon', 'face', 'words', 'hidden'];
  const BAR_NAMES = { clock: 'Clock', minutes: 'Minutes', pie: 'Pie', bar: 'Bar', dots: 'Dots', moon: 'Moon', face: 'Faces', words: 'Words', hidden: 'Hidden' };
  // Same steps as face() in mac/main.swift (focus blocks).
  const face = (f, s) => (s <= 60 ? '🥳' : f > 0.85 ? '😀' : f > 0.7 ? '🙂' : f > 0.55 ? '😌' : f > 0.4 ? '🧐' : f > 0.25 ? '😤' : f > 0.1 ? '😅' : '😮‍💨');
  let barStyle = 'clock';
  const barsEl = $('#barStyles');
  barsEl.setAttribute('role', 'group');
  barsEl.innerHTML = BAR.map((b) => `<button type="button" data-bar="${b}" aria-pressed="${b === barStyle}">${BAR_NAMES[b]}</button>`).join('');
  barsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bar]'); if (!b) return;
    barStyle = b.dataset.bar; barsEl.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); tickMock();
  });
  const words = (f, rem) => (rem <= 60 ? 'last minute' : f > 0.85 ? 'just started' : f > 0.62 ? '¾ left' : f > 0.38 ? 'half left' : f > 0.15 ? '¼ left' : 'almost done');
  function arc(f, r, cx, cy) {
    if (f >= 0.999) return `M${cx} ${cy - r}A${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r}`;
    const a = f * 2 * Math.PI, x = cx + r * Math.sin(a), y = cy - r * Math.cos(a);
    return `M${cx} ${cy - r}A${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  function barItem(f, rem) {
    const s = rem / 1000;
    switch (barStyle) {
      case 'minutes': return s < 60 ? '&lt;1m' : `${Math.ceil(s / 60)}m`;
      case 'pie': return `<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="${arc(f, 4.6, 8, 8).replace(/^M/, 'M8 8L')}Z" fill="currentColor"/></svg>`;
      case 'bar': return `<svg width="26" height="11" viewBox="0 0 26 11" aria-hidden="true"><rect x=".6" y=".6" width="24.8" height="9.8" rx="3" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="2.4" y="2.4" width="${(21.2 * f).toFixed(2)}" height="6.2" rx="1.6" fill="currentColor"/></svg>`;
      case 'dots': { const n = Math.max(0, Math.min(5, Math.ceil(f * 5))); return `<span class="mb-dots">${'●'.repeat(n)}${'○'.repeat(5 - n)}</span>`; }
      case 'moon': {
        const p = Math.round(f * 4) / 4, r = 6.5, rx = Math.abs(1 - 2 * p) * r;
        const lit = p <= 0 ? '' : `<path d="M8 ${8 - r}A${r} ${r} 0 0 1 8 ${8 + r}A${rx.toFixed(2)} ${r} 0 0 ${p > 0.5 ? 1 : 0} 8 ${8 - r}Z" fill="currentColor"/>`;
        return `<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="${r}" fill="rgba(255,246,232,.14)"/>${lit}</svg>`;
      }
      case 'face': return `<span class="mb-face">${face(f, s)}</span>`;
      case 'words': return words(f, s);
      case 'hidden': return `<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-opacity=".3" stroke-width="2"/><path d="${arc(f, 6, 8, 8)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
      default: return fmtClock(rem);
    }
  }
  const DF = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
  const mbItem = $('#mbItem'), mbClock = $('#mbClock'), fmTime = $('#fmTime'), fmProg = $('#fmProg'), fmUntil = $('#fmUntil');
  let lastBar = '';
  function tickMock() {
    const now = Date.now(), el = (now - fmStart) % FM_TOTAL, rem = FM_TOTAL - el, f = rem / FM_TOTAL;
    fmTime.textContent = fmtClock(rem);
    fmUntil.textContent = fmtTime(now + rem);
    fmProg.style.strokeDashoffset = (C * (1 - f)).toFixed(2);
    const b = barItem(f, rem);
    if (b !== lastBar) { mbItem.innerHTML = b; lastBar = b; mbItem.setAttribute('aria-label', `Dynadoro: ${fmtClock(rem)} left`); }
    mbClock.textContent = `${DF.format(now)} ${fmtTime(now)}`;
  }

  // ───────────── Sounds ─────────────
  const PACKS = [
    { id: 'bowl', name: 'Singing bowl', desc: 'Deep and grounding, slow to fade' },
    { id: 'kalimba', name: 'Kalimba', desc: 'Warm little plucks' },
    { id: 'glass', name: 'Glass', desc: 'Crisp, bright and clear' },
    { id: 'tide', name: 'Tide', desc: 'No attack. Just a slow breath' },
  ];
  const PLAY = '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M3 1.8v8.4L10 6z"/></svg>';
  const soundsEl = $('#sounds');
  soundsEl.innerHTML = PACKS.map((p) => `<div class="snd"><h3>${p.name}</h3><p>${p.desc}</p><div class="snd-btns">` +
    `<button type="button" data-snd="${p.id}-focus" aria-pressed="false" aria-label="Play ${p.name}, into focus">${PLAY}Into focus</button>` +
    `<button type="button" class="b" data-snd="${p.id}-break" aria-pressed="false" aria-label="Play ${p.name}, out of focus">${PLAY}Break</button></div></div>`).join('');
  let audio = null, playing = null;
  soundsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-snd]'); if (!b) return;
    if (audio) { audio.pause(); if (playing) playing.setAttribute('aria-pressed', 'false'); }
    if (playing === b) { playing = null; return; }
    audio = new Audio(`sounds/${b.dataset.snd}.m4a`); audio.volume = 0.8; playing = b;
    b.setAttribute('aria-pressed', 'true');
    audio.addEventListener('ended', () => { b.setAttribute('aria-pressed', 'false'); if (playing === b) playing = null; });
    audio.play().catch(() => { b.setAttribute('aria-pressed', 'false'); playing = null; });
  });

  // ───────────── Clock ─────────────
  tickMock();
  let lastSec = 0;
  setInterval(() => {
    if (document.hidden) return;
    all.forEach(render);
    const s = Math.floor(Date.now() / 1000); if (s === lastSec) return; lastSec = s;
    tickMock();
  }, 100);
})();
