/* Tempo — type your plan, then follow it. */
(() => {
  'use strict';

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
    font: 'mono', textSize: 100, edWeight: 400, alloRound: 50, zoom: 1,
  };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const blankDoc = (kind, name = '', text = '') => ({ id: uid(), kind, name, text, progress: {}, folded: {}, zoom: null, created: Date.now() });

  function fresh() {
    const a = blankDoc('plan', 'Today', SAMPLE_PLAN), b = blankDoc('project', 'Launch', SAMPLE_PROJECT);
    return { v: 3, current: a.id, docs: [a, b], settings: { ...DEFAULT_SETTINGS }, pomoStreak: 0, run: null };
  }

  function migrate(s) {
    if (!s || typeof s !== 'object') return fresh();
    // v3 adds outlining: per-page folds and zoom (view state, never part of the text).
    // Anything with a docs list is v2 or later. A newer shape (written by a later build) is read as v3
    // rather than as v1, which would replace the pages with samples.
    if (Array.isArray(s.docs)) {
      if (!(s.v > 3)) s.v = 3;
      s.settings = { ...DEFAULT_SETTINGS, ...s.settings };
      s.docs = s.docs.filter((d) => d && typeof d === 'object');
      s.docs.forEach((d) => {
        d.progress = d.progress || {}; d.text = d.text || ''; d.name = d.name || ''; if (!d.id) d.id = uid();
        d.folded = d.folded && typeof d.folded === 'object' ? d.folded : {}; if (d.zoom === undefined) d.zoom = null;
      });
      if (!s.docs.length) return fresh();
      if (!s.docs.some((d) => d.id === s.current)) s.current = s.docs[0].id;
      if (s.run && !s.docs.some((d) => d.id === s.run.docId)) s.run = null;
      if (s.run && s.run.kind === 'plan' && !Array.isArray(s.run.items)) s.run.items = [];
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
    const out = { v: 3, current: s.mode === 'project' ? proj.id : plan.id, docs: [plan, proj], settings, pomoStreak: s.pomoStreak || 0, run: null };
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

  function load() {
    let s = null;
    try { s = window.__TEMPO_STATE__ || JSON.parse(localStorage.getItem(STORE) || localStorage.getItem('tempo.v1') || 'null'); } catch (e) {}
    return migrate(s);
  }
  let S = load();

  let saveT, dirty = false;
  function save() {
    clearTimeout(saveT); dirty = true;
    saveT = setTimeout(writeNow, 150);
  }
  // Also called by the Mac app just before it quits, so the last keystrokes aren't lost.
  function writeNow() {
    clearTimeout(saveT); if (!dirty) return null; dirty = false;
    const data = JSON.stringify(S);
    try { localStorage.setItem(STORE, data); } catch (e) {}
    native({ type: 'save', data });
    return data;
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
  const timeParts = (t) => {
    const parts = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' }).formatToParts(new Date(t));
    const clock = parts.filter((p) => p.type !== 'dayPeriod').map((p) => p.value).join('').trim();
    const period = (parts.find((p) => p.type === 'dayPeriod') || {}).value || '';
    return { clock, period };
  };
  const fmtTime = (t) => { const p = timeParts(t); return p.period ? `${p.clock} ${p.period}` : p.clock; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const setTextEl = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };
  const setText = (sel, v) => setTextEl($(sel), v);
  const setHTML = (sel, v) => { const el = $(sel); if (el && el.innerHTML !== v) el.innerHTML = v; };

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
  const isComment = (t) => /^(#|\/\/)/.test(t);
  const isQuestion = (t) => /^\?/.test(t);
  function taskMatch(line) {
    const m = line.match(SEP_RE) || line.match(UNIT_RE);
    return m && m[1].trim() && !/^[-–—:|=@]+$/.test(m[1].trim()) ? m : null;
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
    const pomo = S.settings.pomo, mk = `${kind}|${pomo}|${text}`;
    if (parseMemo.has(mk)) return parseMemo.get(mk);
    const L = (text || '').split('\n').map((raw, i) => {
      const t = raw.trim();
      const l = { line: i, ind: t ? indentOf(raw) : -1, parent: -1, end: i, depth: 0, kids: false, own: false, done: false };
      if (!t) return Object.assign(l, { type: 'blank' });
      if (isComment(t)) return Object.assign(l, { type: 'comment', name: t.toLowerCase(), title: t.replace(/^(#+|\/\/)\s*/, '') });
      if (isQuestion(t)) return Object.assign(l, { type: 'q', q: t.slice(1).trim().toLowerCase(), name: t.toLowerCase(), title: t });
      const own = DONE_RE.test(t), line = t.replace(DONE_RE, '').replace(BULLET_RE, '').trim();
      Object.assign(l, { own, type: 'note', name: line.toLowerCase(), title: cap(line) });
      const m = taskMatch(line);
      if (!m) return l;
      let name = m[1].trim(), note = '';
      const pm = name.match(/^(.*?)\s*\((.*)\)\s*$/);
      if (pm) { if (pm[1].trim()) { name = pm[1].trim(); note = pm[2].trim(); } else { name = pm[2].trim(); } }
      const item = { type: 'task', title: cap(name), note, name: m[1].trim().toLowerCase(), isBreak: kind === 'plan' && BREAK_RE.test(line), error: false };
      const n = parseFloat(m[2]); const u = (m[3] || '').toLowerCase();
      const isH = /^h/.test(u), isM = /^m/.test(u), isP = /^(p|🍅|x)/u.test(u);
      if (kind === 'plan') item.mins = Math.round((isH ? n * 60 : isP ? n * pomo : n) * 100) / 100;
      else item.count = Math.max(1, Math.round(isH ? (n * 60) / pomo : isM ? n / pomo : n));
      if (!(item.mins > 0 || item.count > 0)) return l;
      return Object.assign(l, item);
    });
    const stack = [];
    L.forEach((l, i) => {
      if (l.type === 'blank') return;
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
      if (l.type === 'task') l.budget = kind === 'plan' ? l.mins : l.count;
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

  // Each parent's totals, added up from the steps under it.
  function rollup(doc, L) {
    const R = new Map(), prog = doc.progress || {};
    const get = (i) => { let g = R.get(i); if (!g) R.set(i, (g = { mins: 0, all: 0, total: 0, done: 0, counted: 0, steps: 0, open: 0, first: -1, last: -1 })); return g; };
    L.forEach((l) => {
      if (l.type !== 'task') return;
      const d = prog[l.key] || 0, complete = doc.kind === 'plan' ? l.done : l.done || d >= l.count;
      for (let a = l.parent; a >= 0; a = L[a].parent) {
        const g = get(a); g.steps++;
        if (doc.kind === 'plan') { g.all += l.mins; if (!l.done) { g.mins += l.mins; g.open++; if (g.first < 0) g.first = l.line; g.last = l.line; } }
        else { g.total += l.count; g.done += d; g.counted += complete ? l.count : Math.min(d, l.count); if (!complete) { g.open++; if (g.first < 0) g.first = l.line; } }
      }
    });
    // Pomodoros logged on a task before it was split still count.
    if (doc.kind === 'project') L.forEach((l) => {
      const d = l.type === 'group' && prog[l.key]; if (!d) return;
      for (let a = l.line; a >= 0; a = L[a].parent) { const g = get(a); g.total += d; g.done += d; g.counted += d; }
    });
    return R;
  }

  // The editor shows leading whitespace as one tab per column, and CSS gives a tab a fixed width (`tab-size`),
  // so a level of indentation is equally wide in any font. Only leading whitespace differs between a view line
  // and its page line: view → page turns each leading character back into a space (one column each).
  const LEAD_RE = /^[ \t]*/;
  const toView = (s) => { const w = s.match(LEAD_RE)[0]; return w ? '\t'.repeat(indentOf(w)) + s.slice(w.length) : s; };
  const fromView = (s) => { const w = s.match(LEAD_RE)[0]; return w ? ' '.repeat(w.length) + s.slice(w.length) : s; };
  // Offset c on page line r ↔ offset on its view line (dedented by `base` columns).
  function p2v(r, base, c) {
    const w = r.match(LEAD_RE)[0];
    if (c >= w.length) return Math.max(0, indentOf(w) - base) + (c - w.length);
    return Math.max(0, indentOf(r.slice(0, c)) - base);
  }
  function v2p(r, base, o) {
    const w = r.match(LEAD_RE)[0], vl = Math.max(0, indentOf(w) - base);
    if (o >= vl) return w.length + (o - vl);
    let i = 0, c = 0; while (i < w.length && c < o + base) { c += w[i] === '\t' ? 2 : 1; i++; }
    return i;
  }

  // What an editor shows of a page: the zoomed branch (dedented to the left edge) with folded children hidden.
  // `vis[k]` is the page line shown on view line k; hidden lines ride along with the visible line above them.
  function projectView(doc) {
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
    const vis = [];
    for (let i = from; i <= to; i++) { vis.push(i); if (L[i].kids && folded[L[i].key]) i = L[i].end; }
    return { root, base, from, to, vis, empty: !vis.length, lines: vis.length ? vis.map((i) => toView(dedent(raws[i], base))) : [''], full: doc.text };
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
  function carryKeys(doc, oldText, newText) {
    if (oldText === newText) return;
    const A = parseLines(oldText, doc.kind), B = parseLines(newText, doc.kind);
    const a = oldText.split('\n'), b = newText.split('\n'), pairs = [];
    let p = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++;
    let s = 0; while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
    for (let i = 0; i < p; i++) pairs.push([i, i]);
    if (a.length === b.length) for (let i = p; i < a.length - s; i++) pairs.push([i, i]);
    for (let k = 0; k < s; k++) pairs.push([a.length - 1 - k, b.length - 1 - k]);
    const keysOf = (L) => new Set(L.filter((l) => l.type !== 'blank').map((l) => l.key));
    const oldKeys = keysOf(A), newKeys = keysOf(B), r = S.run, mine = r && r.docId === doc.id;
    doc.folded = doc.folded || {};
    pairs.forEach(([i, j]) => {
      const o = A[i], n = B[j];
      if (o.type === 'blank' || n.type === 'blank' || o.key === n.key || newKeys.has(o.key) || oldKeys.has(n.key)) return;
      if (doc.progress[o.key] && !doc.progress[n.key]) { doc.progress[n.key] = doc.progress[o.key]; delete doc.progress[o.key]; }
      if (doc.folded[o.key]) { doc.folded[n.key] = true; delete doc.folded[o.key]; }
      if (doc.zoom === o.key) doc.zoom = n.key;
      if (mine) {
        if (r.taskKey === o.key) { r.taskKey = n.key; r.title = n.title; r.note = n.note || ''; }
        if (r.lastKey === o.key) r.lastKey = n.key;
        if (r.curKey === o.key) r.curKey = n.key;
        if (r.scope === o.key) r.scope = n.key;
        if (r.items) r.items.forEach((it) => { if (it.key === o.key) it.key = n.key; });
      }
    });
    if (doc.zoom && !newKeys.has(doc.zoom)) doc.zoom = null;
  }

  // Runnable steps of a plan (in reading order, depth first), as the timer will walk them.
  function planSnapshot(doc, scope) {
    const L = parseLines(doc.text, 'plan'), rg = scopeRange(L, scope); if (!rg) return [];
    const leaves = L.filter((l) => l.type === 'task' && !l.done && inRange(rg, l.line));
    const cut = rg[2] != null && rg[0] !== rg[2] ? L[rg[2]].depth : 0, last = new Map(); // the path keeps the zoomed branch's own name
    leaves.forEach((l) => { for (let a = l.parent; a >= 0 && (rg[2] == null || a > rg[2]); a = L[a].parent) last.set(a, l.line); });
    return leaves.map(({ key, title, note, mins, isBreak, line, path, parent }) => {
      const ends = []; for (let a = parent; a >= 0 && (rg[2] == null || a > rg[2]); a = L[a].parent) if (last.get(a) === line) ends.unshift(L[a].title);
      return { key, title, note, mins, isBreak, line, path: path.slice(cut), ends };
    });
  }
  const projectTasks = (doc) => parse(doc.text, 'project');
  const isOpen = (doc, x) => !x.done && (doc.progress[x.key] || 0) < x.count;

  // ───────────────────────── Syntax colour ─────────────────────────
  const linkify = (html) => html.replace(URL_RE, (u) => `<span class="hl-link">${u}</span>`);
  function hlLine(raw, kind) {
    const t = raw.trim();
    if (!t) return esc(raw);
    const dm = !isComment(t) && !isQuestion(t) && raw.match(/^([ \t]*)(✓|✔|\[x\])(\s*)/i);
    if (dm) return `${esc(dm[1])}<span class="hl-check">${esc(dm[2])}</span>${esc(dm[3])}<span class="hl-done">${hlLine(raw.slice(dm[0].length), kind)}</span>`;
    if (isComment(t)) return `<span class="hl-comment">${linkify(esc(raw))}</span>`;
    if (isQuestion(t)) return `<span class="hl-q">${esc(raw)}</span>`;
    const tm = taskMatch(raw.replace(BULLET_RE, '').trim());
    const m = tm && raw.match(TAIL_RE);
    if (!m || !m[1].trim()) return `<span class="hl-note">${linkify(esc(raw))}</span>`;
    const cls = kind === 'plan' && BREAK_RE.test(raw) ? 'hl-break' : 'hl-task';
    const pre = linkify(esc(m[1]))
      .replace(/\(([^)]*)\)/g, '<span class="hl-paren">($1)</span>')
      .replace(/([-–—:|=@])(\s*)$/, '<span class="hl-sep">$1</span>$2');
    return `<span class="${cls}">${pre}<span class="hl-num">${esc(m[2])}</span></span>`;
  }
  // The URL under a text offset, for ⌘-click.
  function urlAt(text, pos) {
    const ls = text.lastIndexOf('\n', pos - 1) + 1, le = text.indexOf('\n', pos), line = text.slice(ls, le < 0 ? undefined : le);
    let m; URL_RE.lastIndex = 0;
    while ((m = URL_RE.exec(line))) { if (pos - ls >= m.index && pos - ls <= m.index + m[0].length) return /^www\./i.test(m[0]) ? 'https://' + m[0] : m[0]; }
    return null;
  }
  function openURL(u) { if (isNative) native({ type: 'openURL', url: u }); else window.open(u, '_blank', 'noopener'); }

  // ───────────────────────── Docs ─────────────────────────
  const docById = (id) => S.docs.find((d) => d.id === id);
  const curDoc = () => docById(S.current) || S.docs[0];
  const docName = (d) => d.name || (d.kind === 'plan' ? 'Untitled plan' : 'Untitled project');
  const sidebarOrder = () => [...S.docs.filter((d) => d.kind === 'plan'), ...S.docs.filter((d) => d.kind === 'project')];

  function select(id) {
    if (!docById(id)) return;
    S.current = id; save(); renderAll();
  }
  function newDoc(kind) {
    const d = blankDoc(kind);
    S.docs.push(d); S.current = d.id; save();
    if (focusOpen) closeFocus();
    renderAll();
    setTimeout(() => { const n = $(IS_POP ? '#pName' : '#docName'); if (n) n.focus(); }, 60);
  }
  function deleteDoc(id) {
    const i = S.docs.findIndex((d) => d.id === id); if (i < 0) return;
    if (S.run && S.run.docId === id) { S.run = null; if (focusOpen) closeFocus(); }
    S.docs.splice(i, 1);
    if (!S.docs.length) S.docs.push(blankDoc('plan', 'Today', ''));
    S.current = (S.docs[Math.min(i, S.docs.length - 1)] || S.docs[0]).id;
    commit();
  }
  // Renaming or re-parenting a line keeps its logged pomodoros, fold and zoom (carryKeys).
  function onDocText(doc, text) {
    carryKeys(doc, doc.text, text);
    doc.text = text; doc.updated = Date.now();
    save();
    if (S.run && S.run.docId === doc.id) scheduleRunSync();
    renderAll();
  }

  // ───────────────────────── Projects ─────────────────────────
  // "+" next to a task's dots plans one more pomodoro: the number in the text goes up,
  // so the text stays the single source of truth.
  function bumpEstimate(docId, key) {
    const doc = docById(docId); if (!doc) return;
    const task = projectTasks(doc).find((x) => x.key === key); if (!task) return;
    const lines = doc.text.split('\n');
    const next = Math.max(task.count, doc.progress[key] || 0) + 1;
    lines[task.line] = lines[task.line].replace(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:${UNIT})?\\.?(\\s*)$`, 'iu'), `${next}$2`);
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
  function projectStats(doc, scope) {
    const L = parseLines(doc.text, 'project'), rg = scopeRange(L, scope) || scopeRange(L, null);
    const tasks = L.filter((x) => x.type === 'task' && inRange(rg, x.line));
    let planned = 0, done = 0, counted = 0, over = 0; const overTasks = [];
    tasks.forEach((x) => {
      const d = doc.progress[x.key] || 0;
      planned += x.count; done += d; counted += x.done ? x.count : Math.min(d, x.count);
      if (d > x.count) { over += d - x.count; overTasks.push(x.title); }
    });
    // Pomodoros logged on a task before it was split still count.
    L.forEach((x) => { const d = x.type === 'group' && inRange(rg, x.line) && doc.progress[x.key]; if (d) { planned += d; done += d; counted += d; } });
    return { tasks, planned, done, counted, over, overTasks, left: Math.max(0, planned - counted) };
  }
  // Branches (parents with steps) whose every step is done.
  function doneBranches(doc) {
    const L = parseLines(doc.text, doc.kind), R = rollup(doc, L), out = new Set();
    L.forEach((l) => { if (l.type === 'group') { const g = R.get(l.line); if (g && g.steps && !g.open) out.add(l.key); } });
    return out;
  }
  function remainingWithBreaks(n) {
    const { pomo, short, long, longEvery } = S.settings;
    if (!n) return 0;
    const breaks = n - 1, longs = Math.floor(breaks / longEvery);
    return n * pomo + (breaks - longs) * short + longs * long;
  }
  function previewBreak() {
    const isLong = ((S.pomoStreak || 0) + 1) % S.settings.longEvery === 0;
    return { long: isLong, mins: isLong ? S.settings.long : S.settings.short, title: isLong ? 'Long break' : 'Short break' };
  }

  // ───────────────────────── Timer engine ─────────────────────────
  // Timestamps, never decrements: accurate through sleep, throttling and relaunches.
  // A block's length is read live from the plan, so edits apply to the running block too.
  const isActive = (r) => !!r && (r.phase === 'running' || r.phase === 'paused');
  function segMins() {
    const r = S.run; if (!r) return 0;
    if (r.kind === 'plan') { const it = r.items[r.index]; return it ? it.mins : 0; }
    return r.isBreak ? (r.long ? S.settings.long : S.settings.short) : S.settings.pomo;
  }
  const segTotal = () => Math.max(0, segMins() * 60000 + (S.run.extra || 0));
  const elapsedMs = () => (S.run.pausedAt || Date.now()) - S.run.segStart;
  const remainingMs = () => isActive(S.run) ? Math.max(0, segTotal() - elapsedMs()) : 0;
  const fracDone = () => { const t = segTotal(); return t ? Math.min(1, Math.max(0, 1 - remainingMs() / t)) : 0; };
  function segInfo() {
    const r = S.run; if (!r) return null;
    if (r.kind === 'plan') { const it = r.items[r.index] || {}; return { title: it.title || '', note: it.note || '', isBreak: !!it.isBreak, path: it.path || [] }; }
    if (r.isBreak) return { title: r.long ? 'Long break' : 'Short break', note: r.branchDone ? `${r.branchDone} is finished, every piece of it.` : r.long ? 'You earned it. Go further than the kitchen.' : 'Stand up, breathe, look at something far away.', isBreak: true, path: [] };
    return { title: r.title || '', note: r.note || '', isBreak: false, path: taskPath(docById(r.docId), r.taskKey, r.scope) };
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
  function busyRun() { const r = S.run; return isActive(r) && !(r.kind === 'project' && r.isBreak); }

  function startPlan(docId, btn) {
    const doc = docById(docId); if (!doc) return;
    const r = S.run;
    if (r && r.docId === docId && r.kind === 'plan' && isActive(r)) return openFocus();
    const go = () => restartPlan(docId, doc.zoom);
    if (busyRun() && btn) return arm(btn, 'Replace the running timer?', go);
    go();
  }
  // `within` keeps a run inside the branch it started in (the next pomodoro after a break); otherwise the zoom decides.
  function startPomodoro(docId, key, btn, within) {
    const doc = docById(docId); if (!doc) return;
    const task = projectTasks(doc).find((x) => x.key === key); if (!task) return;
    const r = S.run;
    if (r && r.docId === docId && r.kind === 'project' && !r.isBreak && isActive(r) && r.taskKey === key) return openFocus();
    const go = () => {
      const now = Date.now();
      // Zoomed in, the run stays inside that branch.
      const L = parseLines(doc.text, 'project'), want = within !== undefined ? within : doc.zoom, zr = want && scopeRange(L, want);
      const scope = zr && inRange(zr, task.line) ? want : null;
      S.run = { docId, kind: 'project', phase: 'running', isBreak: false, long: false, taskKey: key, lastKey: key, title: task.title, note: task.note, scope, segStart: now, pausedAt: null, extra: 0, startedAt: now };
      afterStart('focus');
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
  function afterStart(cue) {
    unlockAudio(); cueFired(cue, true); commit();
    if (!IS_POP) openFocus(true);
  }

  function cmd(c) {
    const r = S.run; if (!r) return;
    const now = Date.now();
    switch (c) {
      case 'toggle':
        if (r.phase === 'running') { r.pausedAt = now; r.phase = 'paused'; }
        else if (r.phase === 'paused') { r.segStart += now - r.pausedAt; r.pausedAt = null; r.phase = 'running'; }
        else if (r.phase === 'ready') return readyPrimary();
        else return;
        break;
      case 'skip':
        if (!isActive(r)) return;
        if (r.phase === 'paused') { r.segStart += now - r.pausedAt; r.pausedAt = null; r.phase = 'running'; }
        r.extra = (r.extra || 0) - remainingMs();
        advance(true); return;
      case 'restart':
        if (!isActive(r)) return;
        r.segStart = now; r.extra = 0; if (r.phase === 'paused') r.pausedAt = now;
        jumpRing();
        break;
      case 'add5':
        if (!isActive(r)) return;
        r.extra = (r.extra || 0) + 300000;
        break;
      case 'stop': S.run = null; closeFocus(); break;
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
      if (r.kind === 'plan') {
        // How long the block really took (+5 min, early finishes), for an honest estimate vs actual.
        const it = r.items[r.index];
        if (it) (r.log = r.log || []).push({ key: it.key, mins: segTotal() / 60000, planned: it.mins });
      }
      r.extra = 0;
      if (r.kind === 'plan') {
        r.index++;
        if (r.index >= r.items.length) { r.phase = 'done'; r.finishedAt = end; cue = 'done'; break; }
        r.curKey = r.items[r.index].key; r.segStart = end;
        cue = r.items[r.index].isBreak ? 'break' : 'focus';
      } else if (!r.isBreak) {
        const doc = docById(r.docId), before = doc ? doneBranches(doc) : new Set();
        if (doc && r.taskKey) doc.progress[r.taskKey] = (doc.progress[r.taskKey] || 0) + 1;
        S.pomoStreak = (S.pomoStreak || 0) + 1;
        r.branchDone = doc ? finishedBranch(doc, before, r.scope) : null;
        r.lastKey = r.taskKey; r.taskKey = null;
        r.isBreak = true; r.long = S.pomoStreak % S.settings.longEvery === 0;
        cue = doc && (!nextTask(doc, null, r.scope) || r.branchDone) ? 'done' : 'break';
        if (S.settings.autoBreak) r.segStart = end; else { r.phase = 'ready'; r.pending = true; }
      } else {
        r.phase = 'ready'; r.pending = false; cue = 'focus';
      }
    }
    if (cue) cueFired(cue, manual);
    commit();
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
      const items = planSnapshot(doc, r.scope);
      const old = r.items || [], gone = isActive(r) && r.curKey != null && old.length && !items.some((x) => x.key === r.curKey);
      if (gone) {
        const now = Date.now(), it = old[r.index], spent = Math.max(0, (r.pausedAt || now) - r.segStart) / 60000;
        if (it) (r.log = r.log || []).push({ key: it.key, mins: spent, planned: it.mins });
        r.extra = 0; r.segStart = now; if (r.phase === 'paused') r.pausedAt = now;
        // Carry on with the first step after it that still exists (or after the last step already passed).
        const has = (x) => items.some((y) => y.key === x.key);
        const after = old.slice(r.index + 1).find(has), before = old.slice(0, r.index).reverse().find(has);
        const idx = after ? locate(items, after.key, r.index) : before ? locate(items, before.key, r.index - 1) + 1 : 0;
        if (idx >= items.length) { r.items = old; r.index = old.length; r.phase = 'done'; r.pausedAt = null; r.finishedAt = now; return 'done'; }
        r.items = items; r.index = idx; r.curKey = items[idx].key;
        return items[idx].isBreak ? 'break' : 'focus';
      }
      if (!items.length) return false;
      const idx = locate(items, r.curKey, r.index);
      r.items = items; r.index = idx; r.curKey = items[idx].key;
      return true;
    }
    if (r.taskKey) { const t = projectTasks(doc).find((x) => x.key === r.taskKey); if (t) { r.title = t.title; r.note = t.note; } }
    return true;
  }

  function readyAction(act, key) {
    const r = S.run; if (!r) return;
    if (act === 'break') { r.pending = false; r.phase = 'running'; r.segStart = Date.now(); r.pausedAt = null; r.extra = 0; cueFired('break', true); commit(); }
    else if (act === 'skipbreak') { r.pending = false; commit(); }
    else if (act === 'go') startPomodoro(r.docId, key, null, r.scope || undefined);
    else if (act === 'clear') { S.run = null; closeFocus(); commit(); }
  }
  function readyPrimary() {
    const r = S.run; if (!r || r.phase !== 'ready') return;
    if (r.pending) return readyAction('break');
    const n = nextTask(docById(r.docId), r.lastKey, r.scope); if (n) readyAction('go', n.key);
  }
  // Runs the plan from the top, or just one branch of it (scope = the zoomed line's key).
  function restartPlan(docId, scope = null) {
    const doc = docById(docId); if (!doc) return;
    const items = planSnapshot(doc, scope); if (!items.length) return shake();
    const now = Date.now();
    S.run = { docId, kind: 'plan', phase: 'running', items, index: 0, curKey: items[0].key, scope, log: [], segStart: now, pausedAt: null, extra: 0, startedAt: now };
    afterStart(items[0].isBreak ? 'break' : 'focus');
  }

  function commit() { save(); syncNative(); renderAll(); }

  // ───────────────────────── Native bridge ─────────────────────────
  function timeline() {
    const r = S.run; if (!r || r.phase !== 'running') return [];
    const out = [];
    let end = Date.now() + remainingMs(), start = end - segTotal();
    if (r.kind === 'plan') {
      for (let i = r.index; i < r.items.length; i++) {
        const it = r.items[i];
        if (i > r.index) { start = end; end = start + it.mins * 60000; }
        const nx = r.items[i + 1];
        out.push({
          startAt: start, endAt: end, title: it.title, isBreak: it.isBreak,
          cue: nx ? (nx.isBreak ? 'break' : 'focus') : 'done',
          // Finishing the last step of a branch is worth saying out loud.
          nTitle: nx ? (it.ends && it.ends.length ? `${it.ends[0]} is done` : nx.isBreak ? `Break · ${nx.title}${nx.note ? ` (${nx.note})` : ''}` : `Up next: ${nx.title}`) : 'Plan complete',
          nBody: nx ? `${it.ends && it.ends.length ? 'All of it. ' : `${it.title} is done. `}${nx.isBreak ? `${fmtDur(nx.mins)} to recharge.` : `Up next: ${nx.title}, ${fmtDur(nx.mins)}.`}` : `All ${plural(r.items.length, 'block')} done. Nice work.`,
        });
      }
    } else if (!r.isBreak) {
      const doc = docById(r.docId), b = previewBreak();
      const d = doc ? (doc.progress[r.taskKey] || 0) + 1 : 1;
      // What this pomodoro will finish: the project (or zoomed branch), or a branch inside it.
      let last = false, branch = null;
      if (doc && r.taskKey) {
        const after = { ...doc, progress: { ...doc.progress, [r.taskKey]: d } };
        last = !nextTask(after, null, r.scope);
        branch = finishedBranch(after, doneBranches(doc), r.scope);
      }
      out.push({ startAt: start, endAt: end, title: r.title, isBreak: false, cue: last || branch ? 'done' : 'break',
        nTitle: last ? (r.scope ? `${scopeTitle(doc, r.scope)} is done` : 'Project complete') : branch ? `${branch} is done` : 'Pomodoro complete',
        nBody: `${r.title}: ${d} done. ${S.settings.autoBreak ? `${b.title}, ${b.mins} min.` : 'Time for a break.'}` });
      if (S.settings.autoBreak) out.push({ startAt: end, endAt: end + b.mins * 60000, title: b.title, isBreak: true, cue: 'focus', nTitle: 'Break is over', nBody: 'Ready for the next pomodoro?' });
    } else {
      out.push({ startAt: start, endAt: end, title: segInfo().title, isBreak: true, cue: 'focus', nTitle: 'Break is over', nBody: 'Ready for the next pomodoro?' });
    }
    return out;
  }
  const scopeTitle = (doc, key) => { const L = parseLines(doc.text, doc.kind), rg = scopeRange(L, key); return rg && rg[2] != null ? L[rg[2]].title : docName(doc); };
  function syncNative() {
    if (!isNative || !PRIMARY) return;
    const r = S.run, active = isActive(r), seg = active ? segInfo() : null, st = S.settings;
    native({
      type: 'state', phase: r ? r.phase : 'idle',
      title: seg ? seg.title : '', isBreak: !!(seg && seg.isBreak),
      remaining: remainingMs(), total: active ? segTotal() : 0,
      timeline: timeline(),
      settings: { sound: st.sound, ambience: st.ambience, volume: st.volume, warn: st.warn, barStyle: st.barStyle, barTitle: st.barTitle, autoUpdate: st.autoUpdate },
    });
  }

  // Updates: the native shell checks GitHub releases and tells us where it stands (Tempo.update);
  // the buttons here only ask it to check or install.
  let UPD = null;
  function renderUpdate() {
    if (!UPD) return;
    const { status, current, latest, error } = UPD, ready = status === 'available' || status === 'downloading';
    const title = ready ? `Tempo ${latest} is ready` : `Tempo ${current}`;
    const sub = error || {
      checking: 'Checking…', current: 'You have the latest version.', downloading: 'Downloading. Tempo restarts by itself.',
      available: `You have ${current}. Tempo restarts to update; your pages and timer carry over.`,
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
    clearTimeout(saveT); dirty = false;
    const focusedEd = editors.find((e) => document.activeElement === e.ta);
    const wasRun = !!S.run;
    S = migrate(s);
    // The editor you're typing in wins (its full page text, not just the visible part).
    if (focusedEd && focusedEd.lastFull != null) { const d = docById(focusedEd.docId); if (d && d.text !== focusedEd.lastFull) { d.text = focusedEd.lastFull; save(); } }
    if (S.run && S.run.kind === 'plan' && !S.run.items.length) syncRunFromDoc();
    if (PRIMARY) { syncNative(); if (S.run && S.run.phase === 'running') advance(); }
    if (wasRun && !S.run && focusOpen) closeFocus();
    renderAll();
  }

  window.Tempo = {
    command(c) {
      if (c === 'show') { if (S.run) openFocus(); return; }
      if (c === 'tick') { advance(); return; }
      if (c === 'settings') return openSettings();
      if (c === 'newPlan' || c === 'newProject') return newDoc(c === 'newPlan' ? 'plan' : 'project');
      if (c === 'popShown') { renderAll(); if (popEd) popEd.focusEnd(); return; }
      if (c === 'zoomIn' || c === 'zoomOut' || c === 'zoomReset') { if (!IS_POP) pageZoom(c === 'zoomIn' ? 1 : c === 'zoomOut' ? -1 : 0); return; }
      if (c === 'toggle' && S.run && S.run.phase === 'ready') return readyPrimary();
      cmd(c);
    },
    external,
    flush: writeNow,
    update(info) { UPD = info; renderUpdate(); if (!IS_POP) renderSide(); },
    pip(on) {
      document.body.classList.toggle('pip', !!on);
      if (on) { toggleDrawer(false); if (S.run) openFocus(); }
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
    if (isNative) { if (manual) native({ type: 'cue', cue }); }
    else { playFile(`${S.settings.sound}-${cue}`); browserNotify(cue); }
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
    if (isNative || !window.Notification || Notification.permission !== 'granted' || !document.hidden) return;
    const seg = isActive(S.run) ? segInfo() : null;
    const title = kind === 'done' ? 'All done' : kind === 'break' ? 'Break time' : seg ? `Up next: ${seg.title}` : 'Break is over';
    try { new Notification(title, { body: seg ? seg.title : 'Ready when you are.', silent: true }); } catch (e) {}
  }

  // ───────────────────────── Icons & copy ─────────────────────────
  const ICON = {
    play: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/></svg>',
    playS: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    pauseS: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/></svg>',
    skipS: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l10 7-10 7z"/><path d="M19 5v14"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  };
  const COPY = {
    plan: {
      placeholder: 'Write proposal - 25\n  outline first, links and notes can go on any line\nbreak (stretch) - 5\nInbox zero - 15\n\n? finish',
      zoomPlaceholder: "What's the smallest next step? Give it a number.\n  e.g. Outline the first section - 20",
    },
    project: {
      placeholder: 'Research - 3\n  competitors, pricing pages, reviews\nOutline - 2\nFirst draft - 4\n\n? left',
      zoomPlaceholder: "What's the smallest next step? Give it a number.\n  e.g. Outline the first section - 1",
    },
  };
  const BAR_STYLES = [
    { id: 'clock', name: 'Clock', prev: '<span class="bp-txt">12:34</span>' },
    { id: 'minutes', name: 'Minutes', prev: '<span class="bp-txt">13m</span>' },
    { id: 'pie', name: 'Pie', prev: '<svg width="14" height="14" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 8V3.5A4.5 4.5 0 1 1 3.5 8z" fill="currentColor"/></svg>' },
    { id: 'bar', name: 'Bar', prev: '<svg width="26" height="10" viewBox="0 0 26 10"><rect x=".6" y=".6" width="24.8" height="8.8" rx="3" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="2.4" y="2.4" width="14" height="5.2" rx="1.6" fill="currentColor"/></svg>' },
    { id: 'dots', name: 'Dots', prev: '<span class="bp-txt" style="font-size:8px;letter-spacing:1px">●●●○○</span>' },
    { id: 'moon', name: 'Moon', prev: '<span class="bp-emoji">🌖</span>' },
    { id: 'words', name: 'Words', prev: '<span class="bp-txt">½ left</span>' },
    { id: 'icon', name: 'Hidden', prev: '<svg width="14" height="14" viewBox="0 0 16 16"><path d="M8 2a6 6 0 1 1-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' },
  ];

  // ───────────────────────── Editors ─────────────────────────
  const editors = [];
  function zoomOutOf(doc) {
    const L = parseLines(doc.text, doc.kind), r = L.findIndex((l) => l.type !== 'blank' && l.key === doc.zoom);
    setZoom(doc, r >= 0 && L[r].parent >= 0 ? L[L[r].parent].key : null);
  }
  function lineMarks(doc) {
    const marks = {}, r = S.run, L = parseLines(doc.text, doc.kind);
    L.forEach((l) => { if (l.done) marks[l.line] = 'ln-done'; });
    doneBranches(doc).forEach((k) => { const l = L.find((x) => x.key === k); if (l) marks[l.line] = 'ln-done'; });
    if (doc.kind === 'plan') {
      if (!r || r.docId !== doc.id || r.kind !== 'plan' || !r.items) return marks;
      const items = planSnapshot(doc, r.scope);
      const idx = r.phase === 'done' ? items.length : locate(items, r.curKey, r.index);
      items.forEach((x, i) => {
        if (i < idx) marks[x.line] = 'ln-done';
        else if (i === idx && isActive(r)) marks[x.line] = 'ln-now' + (x.isBreak ? ' b' : '');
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
        if (x.key === liveKey) marks[x.line] = 'ln-now';
        else if (!isOpen(doc, x)) marks[x.line] = 'ln-done';
      });
    }
    return marks;
  }

  // ───────────────────────── Ledger (the one editor, used everywhere) ─────────────────────────
  // Numi-style: you write on the left, Tempo answers on the same line on the right.
  // Any line without a time is a note; lines starting with ? are questions; indentation nests (docs/OUTLINE.md).
  // The textarea shows a *view* of the page (zoomed branch, folded children hidden); edits are mapped back onto the full text.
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

  // Where a character of a mirror line is drawn: { x, y, h } relative to the text column, or null.
  // At the end of a line (off = length) it's the right edge of the last character. The mirror's text is
  // the textarea's text character for character (an empty line holds one zero-width space).
  function charBox(el, off, origin) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n, seen = 0, last = null, node = null, at = 0, end = false;
    while ((n = w.nextNode())) {
      if (!n.data.length) continue;
      if (off < seen + n.data.length) { node = n; at = off - seen; break; }
      seen += n.data.length; last = n;
    }
    if (!node) { if (!last) return null; node = last; at = last.data.length - 1; end = true; }
    const code = node.data.charCodeAt(at);
    if (end && at > 0 && code >= 0xdc00 && code <= 0xdfff) at--; // keep surrogate pairs whole
    let to = at + 1; if (!end && code >= 0xd800 && code <= 0xdbff && to < node.data.length) to++;
    const r = document.createRange(); r.setStart(node, at); r.setEnd(node, Math.min(to, node.data.length));
    const rs = r.getClientRects(), b = end ? rs[rs.length - 1] : rs[0];
    if (!b) return null;
    return { x: (end ? b.right : b.left) - origin.left, y: b.top - origin.top, h: b.height };
  }

  function makeLedger(host, getDoc, opts = {}) {
    if (!host) return null;
    host.classList.add('ledger');
    if (opts.compact) host.classList.add('compact');
    host.innerHTML = `<div class="lg-bands" aria-hidden="true"></div>
      <div class="lg-text"><div class="lg-mirror" aria-hidden="true"></div><div class="lg-gut"></div><textarea spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Plan text"></textarea><div class="lg-caret" aria-hidden="true"></div></div>
      <div class="lg-ans"></div>`;
    // Above the page when zoomed: breadcrumbs, then the zoomed line as an editable heading with its total.
    const crumbs = document.createElement('div'); crumbs.className = 'lg-zoom';
    crumbs.innerHTML = `<div class="zc-path"></div><div class="zc-head"><button class="zc-out" data-zoom="" title="Back a level  ⌘[" aria-label="Back a level"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button><span class="zc-title" role="textbox" aria-label="Name of this part" spellcheck="false"></span><span class="zc-ans"></span></div>`;
    host.parentNode.insertBefore(crumbs, host);
    const zPath = crumbs.querySelector('.zc-path'), zOut = crumbs.querySelector('.zc-out'), zTitle = crumbs.querySelector('.zc-title'), zAns = crumbs.querySelector('.zc-ans');
    zTitle.setAttribute('contenteditable', 'plaintext-only');
    if (!zTitle.isContentEditable) zTitle.setAttribute('contenteditable', 'true');
    const ta = host.querySelector('textarea'), mirror = host.querySelector('.lg-mirror'), gut = host.querySelector('.lg-gut');
    const ans = host.querySelector('.lg-ans'), bands = host.querySelector('.lg-bands'), textEl = host.querySelector('.lg-text'), caretEl = host.querySelector('.lg-caret');
    let lastMirror = '', lastAns = '', lastBands = '', lastGut = '', lastPath = '', lastTitle = '', caret = -1, sig = '', pending = null, hov = -1;
    let prevDone = null; const glow = new Map();
    const doc = () => docById(ed.docId);
    const rawLine = (view, f) => view.full.split('\n')[f] || '';
    const ed = {
      ta, docId: null, view: null, lastFull: null,
      refresh() {
        const d = getDoc(); if (!d) return;
        const s = `${d.text}\u0000${d.zoom || ''}\u0000${JSON.stringify(d.folded || {})}`;
        const focused = document.activeElement === ta;
        if (d.id !== ed.docId) { ed.docId = d.id; prevDone = null; ed.reproject(false); }
        else if (focused ? d.text !== ed.lastFull : s !== sig) ed.reproject(focused);
        sig = s;
        ta.placeholder = ed.view.root >= 0 && ed.view.empty ? COPY[d.kind].zoomPlaceholder : COPY[d.kind].placeholder;
        paint();
      },
      // Show the page again from scratch (after a fold, zoom or an edit made elsewhere), keeping the caret on its line.
      reproject(keepCaret = document.activeElement === ta) {
        const d = doc(); if (!d) return;
        let at = null;
        if (keepCaret && ed.view && !ed.view.empty) {
          const k = lineOf(ta.selectionStart), f = ed.view.vis[k];
          at = { f, col: v2p(rawLine(ed.view, f), ed.view.base, ta.selectionStart - lineStart(k)) };
        }
        ed.view = projectView(d); ed.lastFull = d.text;
        const v = ed.view.lines.join('\n');
        if (ta.value !== v) ta.value = v;
        if (at) placeCaret(at.f, at.col);
        sig = '';
      },
      focusEnd() { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); },
      focusLine(f, col) { ta.focus(); placeCaret(f, col == null ? Infinity : col); },
      layout() { if (ed.view) paint(); },
      animate(dir) {
        if (host.offsetParent === null) return; // hidden (e.g. the drawer while closed)
        [host, crumbs].forEach((el) => { el.classList.remove('z-in', 'z-out'); void el.offsetWidth; el.classList.add('z-' + dir); });
      },
    };
    [host, crumbs].forEach((el) => el.addEventListener('animationend', (e) => { if (e.target === el) el.classList.remove('z-in', 'z-out'); }));
    const lineOf = (pos) => ta.value.slice(0, pos).split('\n').length - 1;
    const lineStart = (k) => { let i = 0; for (let n = 0; n < k; n++) i = ta.value.indexOf('\n', i) + 1; return i; };
    // Put the caret on page line f (or the nearest visible line above it), at a page column.
    function placeCaret(f, col) {
      const v = ed.view; if (v.empty) return ta.setSelectionRange(0, 0);
      let k = 0; v.vis.forEach((x, i) => { if (x <= f) k = i; });
      const s = lineStart(k), len = v.lines[k].length;
      const c = v.vis[k] === f ? Math.max(0, Math.min(len, p2v(rawLine(v, f), v.base, col))) : len;
      ta.setSelectionRange(s + c, s + c);
    }

    function paint() {
      const d = doc(); if (!d || !ed.view) return;
      const v = ed.view, L = parseLines(d.text, d.kind), marks = lineMarks(d), now = Date.now();
      // A branch that just finished glows once.
      const doneNow = new Set(L.filter((l) => l.type === 'group' && /ln-done/.test(marks[l.line] || '')).map((l) => l.key));
      if (prevDone) doneNow.forEach((k) => { if (!prevDone.has(k)) { glow.set(k, now + 1700); setTimeout(paint, 1750); } });
      prevDone = doneNow;
      const html = v.lines.map((raw, k) => {
        const f = v.empty ? -1 : v.vis[k], l = L[f];
        const g = l && glow.get(l.key) > now ? ' ln-glow' : '';
        return `<div class="ln ${(f >= 0 && marks[f]) || ''}${g}">${hlLine(raw, d.kind) || '​'}</div>`;
      }).join('');
      if (html !== lastMirror) { mirror.innerHTML = html; lastMirror = html; }
      host.classList.toggle('empty', !ta.value);
      // An outlined page (anything nested) gets bullets on every line, and room on the left for them.
      host.classList.toggle('outlined', !v.empty && v.vis.some((f) => L[f] && L[f].kids));
      const y = window.scrollY;
      ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight, mirror.scrollHeight) + 'px';
      if (window.scrollY !== y) window.scrollTo(0, y);
      layoutAnswers(d, L);
      renderCrumbs(d, L);
      drawCaret();
    }
    function layoutAnswers(d, L) {
      const v = ed.view, rows = ledgerRows(d), lines = mirror.children, folded = d.folded || {};
      const outlined = host.classList.contains('outlined'), origin = textEl.getBoundingClientRect();
      let a = '', b = '', g = '';
      for (let k = 0; k < lines.length; k++) {
        const el = lines[k], f = v.empty ? -1 : v.vis[k], r = rows[f], top = el.offsetTop, l = L[f];
        if (r && r.html) a += `<div class="ans-row ${r.cls || ''} ${k === caret ? 'caret' : ''}" data-i="${k}" style="top:${top}px">${r.html}</div>`;
        if (r && r.band) b += `<div class="band ${r.band}" data-live="band" style="top:${top}px;height:${el.offsetHeight}px"></div>`;
        else if (l && glow.get(l.key) > Date.now()) b += `<div class="band glow" style="top:${top}px;height:${el.offsetHeight}px"></div>`;
        // Nested lines get a bullet, placed where their text starts (measured, so any font works). Parents get one
        // too, even at the top, since clicking it opens them; top-level lines with nothing under them stay bare.
        const atTop = l && (l.parent < 0 || l.parent === v.root);
        if (!outlined || !l || l.type === 'blank' || (atTop && (!l.kids || l.type === 'q'))) continue;
        const box = charBox(el, v.lines[k].match(LEAD_RE)[0].length, origin); if (!box) continue;
        const x = Math.round(box.x), shut = !!(l.kids && folded[l.key]), name = esc(l.title || '');
        g += `<button class="lg-bul ${l.kids ? 'par' : ''} ${shut ? 'shut' : ''}" data-k="${k}" style="top:${top}px;left:${x}px" title="Zoom in  ⌘." aria-label="Zoom into ${name}"><i></i></button>`;
        if (!l.kids) continue;
        g += `<button class="lg-fold ${shut ? 'shut' : ''} ${k === hov ? 'hov' : ''}" data-k="${k}" style="top:${top}px;left:${x}px" title="${shut ? 'Unfold' : 'Fold'}" aria-label="${shut ? 'Unfold' : 'Fold'} ${name}" aria-expanded="${!shut}"><svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5l3 3 3-3"/></svg></button>`;
        if (!shut) {
          let m = k; while (m + 1 < v.vis.length && v.vis[m + 1] <= l.end) m++;
          if (m > k) { const y0 = top + el.offsetHeight, y1 = lines[m].offsetTop + lines[m].offsetHeight; g += `<span class="lg-guide" style="top:${y0}px;height:${y1 - y0}px;left:${x}px"></span>`; }
        }
      }
      if (a !== lastAns) { ans.innerHTML = a; lastAns = a; }
      if (b !== lastBands) { bands.innerHTML = b; lastBands = b; }
      if (g !== lastGut) { gut.innerHTML = g; lastGut = g; }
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
        const t = hlLine(d.text.split('\n')[v.root].trim(), d.kind);
        if (t !== lastTitle) { zTitle.innerHTML = t; lastTitle = t; }
      }
      const s = zoomSummary(d, L, v.root);
      if (zAns.innerHTML !== s) zAns.innerHTML = s;
    }
    function caretLine() { return lineOf(ta.selectionStart); }
    function markCaret() {
      const c = document.activeElement === ta ? caretLine() : -1;
      if (c === caret) return; caret = c;
      ans.querySelectorAll('.ans-row').forEach((el) => el.classList.toggle('caret', +el.dataset.i === caret));
      lastAns = ans.innerHTML;
    }

    // ─── The caret: drawn from the mirror, as tall as the letters (not the 36px line), with a calm blink that waits while you type ───
    let caretRaf = 0, blinkT = 0, caretAt = '', composing = false;
    function drawCaret() {
      caretRaf = 0;
      const on = document.activeElement === ta && document.hasFocus() && ta.selectionStart === ta.selectionEnd && !composing && !!ed.view;
      const pos = on ? ta.selectionStart : 0, k = on ? lineOf(pos) : -1, el = on ? mirror.children[k] : null;
      const box = el && charBox(el, pos - lineStart(k), textEl.getBoundingClientRect());
      host.classList.toggle('caret-on', !!box);
      if (!box) { caretAt = ''; return; }
      const dpr = window.devicePixelRatio || 1, snap = (n) => Math.round(n * dpr) / dpr;
      // The character box spans ascender to descender; trim it a little so the bar reads as part of the word.
      const h = snap(box.h * 0.84), x = snap(box.x - 1), y = snap(box.y + (box.h - h) / 2), at = `${x}|${y}|${h}`;
      if (at === caretAt) return;
      caretAt = at;
      caretEl.style.transform = `translate(${x}px, ${y}px)`; caretEl.style.height = `${h}px`;
      wake();
    }
    // Solid while you type or move, blinking once you pause.
    function wake() { caretEl.classList.remove('blink'); clearTimeout(blinkT); blinkT = setTimeout(() => caretEl.classList.add('blink'), 550); }
    const scheduleCaret = () => { if (!caretRaf) caretRaf = requestAnimationFrame(drawCaret); };
    ['focus', 'blur', 'select', 'mouseup', 'keyup'].forEach((ev) => ta.addEventListener(ev, scheduleCaret));
    ta.addEventListener('keydown', () => { wake(); scheduleCaret(); });
    ta.addEventListener('mousedown', () => requestAnimationFrame(scheduleCaret));
    document.addEventListener('selectionchange', () => { if (document.activeElement === ta) scheduleCaret(); });
    window.addEventListener('focus', scheduleCaret); window.addEventListener('blur', scheduleCaret);
    ta.addEventListener('compositionstart', () => { composing = true; host.classList.add('composing'); drawCaret(); });
    ta.addEventListener('compositionend', () => { composing = false; host.classList.remove('composing'); scheduleCaret(); });

    // Typing: map the visible text back onto the full page.
    ta.addEventListener('input', () => {
      const d = doc(); if (!d) return;
      let full;
      if (pending) { full = pending.full; ed.view = pending.view; pending = null; }
      else { const m = mapEdit(ed.view, ta.value.split('\n')); full = m.full; ed.view = m.view; }
      ed.lastFull = full;
      onDocText(d, full);
      ed.lastFull = d.text;
      markCaret(); drawCaret();
    });
    ['keyup', 'click', 'focus', 'blur'].forEach((ev) => ta.addEventListener(ev, markCaret));
    ta.addEventListener('blur', () => {
      if (S.run && S.run.docId === ed.docId) flushRunSync();
      // Once you stop typing, the view settles (e.g. a line typed under a folded parent folds away).
      setTimeout(() => { if (document.activeElement !== ta && doc()) { sig = ''; ed.refresh(); } }, 0);
    });

    // The textarea holds tabs for indentation; the clipboard gets the page's spaces, and pasted indentation becomes tabs.
    const inLead = (s, i) => { for (let j = i - 1; j >= 0 && s[j] !== '\n'; j--) if (s[j] !== ' ' && s[j] !== '\t') return false; return true; };
    function copySel(e) {
      const a = ta.selectionStart, b = ta.selectionEnd, v = ta.value; if (a === b || !e.clipboardData) return false;
      let s = ''; for (let i = a; i < b; i++) s += v[i] === '\t' && inLead(v, i) ? ' ' : v[i];
      e.preventDefault(); e.clipboardData.setData('text/plain', s); return true;
    }
    ta.addEventListener('copy', copySel);
    ta.addEventListener('cut', (e) => { if (copySel(e)) insert(''); });
    ta.addEventListener('paste', (e) => {
      const t = e.clipboardData && e.clipboardData.getData('text/plain');
      if (!t || !/(^|\n)[ \t]/.test(t)) return;
      e.preventDefault();
      const first = inLead(ta.value, ta.selectionStart);
      insert(t.replace(/\r\n?/g, '\n').split('\n').map((line, i) => (i || first ? toView(line) : line)).join('\n'));
    });

    // ─── Structural edits: computed on the full page, applied through the textarea so ⌘Z still works ───
    function selLines() {
      const v = ta.value, a = lineOf(ta.selectionStart); let e = ta.selectionEnd;
      if (e > ta.selectionStart && v[e - 1] === '\n') e--;
      return [a, lineOf(e)];
    }
    // Type through the browser's own editing so ⌘Z keeps working. An empty replacement is a delete.
    function insert(text) {
      const ok = text ? document.execCommand('insertText', false, text) : ta.selectionStart === ta.selectionEnd || document.execCommand('delete');
      if (!ok) {
        ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
        ta.dispatchEvent(new Event('input'));
      }
    }
    // Swap in a new full page: replace only the part of the view that changed, then select page positions.
    function applyFull(d, full, sel) {
      carryKeys(d, d.text, full);
      d.text = full;
      if (sel.unfold) sel.unfold(d);
      const nv = projectView(d), nt = nv.lines.join('\n'), old = ta.value, raws = full.split('\n');
      let a = 0; while (a < old.length && a < nt.length && old[a] === nt[a]) a++;
      let b = 0; while (b < old.length - a && b < nt.length - a && old[old.length - 1 - b] === nt[nt.length - 1 - b]) b++;
      pending = { full, view: nv };
      ta.focus(); ta.setSelectionRange(a, old.length - b);
      const ins = nt.slice(a, nt.length - b);
      if (ins) insert(ins); else if (a < old.length - b) document.execCommand('delete');
      if (pending) { ta.value = nt; ta.dispatchEvent(new Event('input')); }
      const pos = (f, col) => { let k = 0; nv.vis.forEach((x, i) => { if (x <= f) k = i; }); let s = 0; for (let n = 0; n < k; n++) s += nv.lines[n].length + 1; return s + Math.max(0, Math.min(nv.lines[k].length, nv.vis[k] === f ? p2v(raws[f] || '', nv.base, col) : Infinity)); };
      const s0 = pos(sel.f0, sel.c0), s1 = sel.f1 == null ? s0 : pos(sel.f1, sel.c1);
      ta.setSelectionRange(s0, s1);
      markCaret(); drawCaret();
    }
    const selFull = () => {
      const v = ed.view, a = lineOf(ta.selectionStart), b = lineOf(ta.selectionEnd);
      return { fa: v.vis[a], ca: v2p(rawLine(v, v.vis[a]), v.base, ta.selectionStart - lineStart(a)), fb: v.vis[b], cb: v2p(rawLine(v, v.vis[b]), v.base, ta.selectionEnd - lineStart(b)) };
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
        f0: sf.fa, c0: stripSep ? Infinity : cut(sf.fa, sf.ca), f1: sf.fb, c1: stripSep ? Infinity : cut(sf.fb, sf.cb),
        // Indenting under a folded line opens it, so the line doesn't vanish.
        unfold: (dd) => { const L2 = parseLines(dd.text, dd.kind); tops.forEach((f) => { const p = L2[f].parent; if (p >= 0 && dd.folded) delete dd.folded[L2[p].key]; }); },
      });
    }
    // ⌥⇧↑ / ⌥⇧↓: move the line with its children past the sibling above or below.
    function moveOp(dir) {
      const d = doc(), v = ed.view; if (!d || v.empty) return;
      const raws = d.text.split('\n'), L = parseLines(d.text, d.kind), [a] = selLines(), f = v.vis[a], l = L[f], sf = selFull();
      if (l.type === 'blank') return;
      let A, B;
      if (dir < 0) {
        let g = -1; for (let i = f - 1; i >= v.from; i--) { if (L[i].type === 'blank') continue; if (i === l.parent || L[i].ind < l.ind) break; if (L[i].parent === l.parent) { g = i; break; } }
        if (g < 0) return; A = [g, L[g].end]; B = [f, l.end];
      } else {
        let h = -1; for (let i = l.end + 1; i <= v.to; i++) { if (L[i].type === 'blank') continue; if (L[i].parent === l.parent) h = i; break; }
        if (h < 0) return; A = [f, l.end]; B = [h, L[h].end];
      }
      const blockA = raws.slice(A[0], A[1] + 1), gap = raws.slice(A[1] + 1, B[0]), blockB = raws.slice(B[0], B[1] + 1);
      const out = [...raws.slice(0, A[0]), ...blockB, ...gap, ...blockA, ...raws.slice(B[1] + 1)];
      const nf = dir < 0 ? A[0] : A[0] + blockB.length + gap.length, off = nf - f;
      const inBlock = (x) => x >= f && x <= l.end;
      applyFull(d, out.join('\n'), { f0: sf.fa + off, c0: sf.ca, f1: inBlock(sf.fb) ? sf.fb + off : sf.fa + off, c1: inBlock(sf.fb) ? sf.cb : sf.ca });
    }
    // ⌘⇧↵: check off / uncheck.
    function checkOp() {
      const d = doc(), v = ed.view; if (!d || v.empty) return;
      const raws = d.text.split('\n'), L = parseLines(d.text, d.kind), [a, b] = selLines(), sf = selFull();
      const fs = []; for (let k = a; k <= b; k++) { const l = L[v.vis[k]]; if (l && !['blank', 'q', 'comment'].includes(l.type)) fs.push(v.vis[k]); }
      if (!fs.length) return;
      const allOn = fs.every((f) => L[f].own), delta = new Map();
      fs.forEach((f) => {
        const lead = raws[f].match(/^[ \t]*/)[0], rest = raws[f].slice(lead.length);
        if (allOn) { const m = rest.match(DONE_RE); raws[f] = lead + rest.slice(m[0].length); delta.set(f, -m[0].length); }
        else if (!L[f].own) { raws[f] = lead + '✓ ' + rest; delta.set(f, 2); }
      });
      applyFull(d, raws.join('\n'), { f0: sf.fa, c0: sf.ca + (delta.get(sf.fa) || 0), f1: sf.fb, c1: sf.cb + (delta.get(sf.fb) || 0) });
    }
    function tabKey(alt) {
      const v = ta.value, st = ta.selectionStart, en = ta.selectionEnd;
      const ls = v.lastIndexOf('\n', st - 1) + 1; let le = v.indexOf('\n', st); if (le < 0) le = v.length;
      const line = v.slice(ls, le), atEnd = st === en && !v.slice(st, le).trim();
      if (!alt && st === en && !line.trim()) return insert('\t\t'); // one level: two columns, shown as tabs
      if (!alt && atEnd && /\S\s+[-–—:]\s*$/.test(line) && !taskMatch(line.replace(BULLET_RE, '').trim())) return indentOp(1, true);
      // Tab after a name inserts " - " (the fastest way to type "Task - 20").
      if (!alt && atEnd && !/[-–—:]\s*$/.test(line) && !taskMatch(line.replace(BULLET_RE, '').trim())) return insert(line.endsWith(' ') ? '- ' : ' - ');
      indentOp(1);
    }
    function enterKey() {
      const v = ta.value, st = ta.selectionStart, en = ta.selectionEnd;
      const ls = v.lastIndexOf('\n', st - 1) + 1; let le = v.indexOf('\n', st); if (le < 0) le = v.length;
      const line = v.slice(ls, le), lead = line.match(/^[ \t]*/)[0];
      // Enter on an empty indented line steps it out a level.
      if (st === en && !line.trim() && lead) { ta.setSelectionRange(ls, ls + lead.length); return insert(lead.slice(2)); } // each leading character is one column
      // Caret before the text: open a sibling above.
      if (st === en && st <= ls + lead.length && line.trim()) { ta.setSelectionRange(ls, ls); insert(lead + '\n'); const c = ls + lead.length * 2 + 1; return ta.setSelectionRange(c, c); }
      let nl = lead;
      const atEnd = st === en && !v.slice(st, le).trim(), k = lineOf(st), d = doc();
      if (atEnd && d && !ed.view.empty) {
        const L = parseLines(d.text, d.kind), l = L[ed.view.vis[k]];
        // On a parent with its children showing, the new line is its first child.
        if (l && l.kids && !(d.folded || {})[l.key] && ed.view.lines[k + 1] != null) nl = ed.view.lines[k + 1].match(/^[ \t]*/)[0];
      }
      const bm = line.slice(lead.length).replace(DONE_RE, '').match(/^([-*•])\s+\S/);
      if (bm && nl === lead) nl += bm[1] + ' ';
      insert('\n' + nl);
    }
    // Zoom into a line: it becomes the page's heading and only what's under it is left. The caret goes to the top.
    function openLine(l) {
      const d = doc(); if (!d || !l || l.type === 'blank') return;
      setZoom(d, l.key);
      ta.focus({ preventScroll: true });
      const e1 = ta.value.indexOf('\n'), c = e1 < 0 ? ta.value.length : e1; ta.setSelectionRange(c, c);
      if (crumbs.getBoundingClientRect().top < 0) crumbs.scrollIntoView({ block: 'start' });
    }
    function zoomIn() {
      const d = doc(), v = ed.view; if (!d || v.empty) return;
      openLine(parseLines(d.text, d.kind)[v.vis[lineOf(ta.selectionStart)]]);
    }
    function zoomOut() {
      const d = doc(), v = ed.view; if (!d || v.root < 0) return;
      const L = parseLines(d.text, d.kind), root = L[v.root];
      setZoom(d, root.parent >= 0 ? L[root.parent].key : null);
      ed.focusLine(v.root, Infinity);
    }
    ta.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      const mod = e.metaKey || e.ctrlKey;
      if (e.key === 'Tab' && !mod) { e.preventDefault(); return e.shiftKey ? indentOp(-1) : tabKey(e.altKey); }
      if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); return moveOp(e.key === 'ArrowUp' ? -1 : 1); }
      if (mod && e.shiftKey && e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); return checkOp(); }
      if (mod && e.code === 'Period') { e.preventDefault(); e.stopPropagation(); return e.shiftKey ? zoomOut() : zoomIn(); }
      // ⌘[ goes back up a level (⌘] is Finish Block in the Mac menu).
      if (mod && !e.shiftKey && e.key === '[' && ed.view.root >= 0) { e.preventDefault(); e.stopPropagation(); return zoomOut(); }
      if (e.key === 'Enter' && !mod && !e.altKey && !e.shiftKey) { e.preventDefault(); return enterKey(); }
    });
    // A bullet opens its line as a page (Dynalist); the chevron beside a parent's bullet folds it (so does ⌥-click).
    gut.addEventListener('mousedown', (e) => { if (e.target.closest('.lg-bul, .lg-fold')) e.preventDefault(); });
    // Pressing a button in the answer column mustn't blur the page: the blur re-renders the column,
    // which replaced the button under the pointer before mouseup, so split, dots and play missed the click.
    ans.addEventListener('mousedown', (e) => { if (e.target.closest('button') && document.activeElement === ta) e.preventDefault(); });
    gut.addEventListener('click', (e) => {
      const b = e.target.closest('.lg-bul, .lg-fold'); if (!b) return;
      const d = doc(), L = parseLines(d.text, d.kind), l = L[ed.view.vis[+b.dataset.k]]; if (!l) return;
      if (b.classList.contains('lg-fold') || e.altKey) { if (l.kids) toggleFold(d, l.key); return; }
      openLine(l);
    });
    // The fold chevron shows while the pointer is on its line.
    const lineAtY = (y) => {
      const o = textEl.getBoundingClientRect(), ls = mirror.children;
      for (let k = 0; k < ls.length; k++) { const t = o.top + ls[k].offsetTop; if (y >= t && y < t + ls[k].offsetHeight) return k; }
      return -1;
    };
    const setHov = (k) => { if (k === hov) return; hov = k; gut.querySelectorAll('.lg-fold').forEach((b) => b.classList.toggle('hov', +b.dataset.k === k)); lastGut = gut.innerHTML; };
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
        ta.focus({ preventScroll: true }); ta.setSelectionRange(0, 0);
      }
    });
    zTitle.addEventListener('paste', (e) => {
      const t = e.clipboardData && e.clipboardData.getData('text/plain'); if (t == null) return;
      e.preventDefault(); document.execCommand('insertText', false, t.replace(/\s+/g, ' '));
    });
    zTitle.addEventListener('blur', () => { lastTitle = ''; const d = doc(); if (d && ed.view) renderCrumbs(d, parseLines(d.text, d.kind)); });
    ta.addEventListener('click', (e) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const u = urlAt(ta.value, ta.selectionStart); if (u) { e.preventDefault(); openURL(u); }
    });
    // Re-measure after a resize, on the next frame (painting inside the callback can resize the ledger again).
    let roRaf = 0;
    if (window.ResizeObserver) new ResizeObserver(() => { if (!roRaf) roRaf = requestAnimationFrame(() => { roRaf = 0; lastMirror = ''; paint(); }); }).observe(host);
    editors.push(ed);
    return ed;
  }

  // A step that's bigger than about 4 pomodoros gets a "split" that opens a line under it.
  function splitTask(docId, line, hostEl) {
    const d = docById(docId); if (!d) return;
    const raws = d.text.split('\n'), L = parseLines(d.text, d.kind), l = L[line]; if (!l) return;
    raws.splice(line + 1, 0, ' '.repeat(l.ind + 2));
    if (d.folded) delete d.folded[l.key];
    onDocText(d, raws.join('\n'));
    const ed = editors.find((e) => e.docId === d.id && hostEl && hostEl.contains(e.ta)) || editors.find((e) => e.docId === d.id);
    if (ed) { ed.reproject(false); ed.focusLine(line + 1, Infinity); }
  }

  // When each block of a plan starts and ends, honouring a live run. Runs the run's branch, or the zoomed one.
  function planSchedule(doc) {
    const r = S.run, now = Date.now();
    const mine = !!r && r.docId === doc.id && r.kind === 'plan';
    const live = mine && isActive(r), finished = mine && r.phase === 'done';
    const tasks = planSnapshot(doc, live || finished ? r.scope : doc.zoom);
    const idx = live ? locate(tasks, r.curKey, r.index) : -1;
    const at = new Map(); let t = now;
    tasks.forEach((x, i) => {
      if (live && i < idx) return;
      if (live && i === idx) { at.set(x.line, now - elapsedMs()); t = now + remainingMs(); return; }
      at.set(x.line, t); t += x.mins * 60000;
    });
    const total = tasks.reduce((a, x) => a + x.mins, 0);
    const focus = tasks.filter((x) => !x.isBreak).reduce((a, x) => a + x.mins, 0);
    return { tasks, live, finished, idx, at, endT: t, total, focus, breaks: total - focus };
  }
  // When a step ends on the current schedule.
  const stepEnd = (P, i) => (P.live && i === P.idx ? Date.now() + remainingMs() : P.at.get(P.tasks[i].line) + P.tasks[i].mins * 60000);

  // Questions answer for the branch they sit in (scope = parent line's key); top-level ones for the page.
  function answerQ(q, doc, scope = null) {
    const hint = doc.kind === 'plan' ? 'ask finish · left · focus · breaks · next' : 'ask left · days · done · next';
    if (!q) return { html: hint, cls: 'a-hint' };
    if (doc.kind === 'plan') {
      const P = planSchedule(doc), L = parseLines(doc.text, 'plan'), rg = scope ? scopeRange(L, scope) : null;
      const pick = P.tasks.map((x, i) => ({ x, i })).filter(({ x }) => !rg || inRange(rg, x.line));
      if (!pick.length) return { html: 'no blocks yet', cls: 'a-hint' };
      const left = pick.filter(({ i }) => !P.live || i >= P.idx);
      const sum = (arr) => arr.reduce((a, { x }) => a + x.mins, 0);
      const total = sum(pick), focus = sum(pick.filter(({ x }) => !x.isBreak)), endT = left.length ? stepEnd(P, left[left.length - 1].i) : Date.now();
      if (/finish|end|done|when|until/.test(q)) return { html: left.length ? `${P.live ? '' : 'if you start now, '}${fmtTime(endT)}` : 'done' };
      if (/left|remain/.test(q)) return { html: P.live ? `${fmtDur(Math.max(0, Math.ceil((endT - Date.now()) / 60000)))} left` : `${fmtDur(total)} planned` };
      if (/focus|work/.test(q)) return { html: `${fmtDur(focus)} of focus` };
      if (/break|rest/.test(q)) return { html: total - focus ? `${fmtDur(total - focus)} of breaks` : 'no breaks planned' };
      if (/total|plan|long|length|duration/.test(q)) return { html: `${fmtDur(total)} · ${plural(pick.length, 'block')}` };
      if (/now|current/.test(q)) return { html: P.live ? esc(P.tasks[P.idx].title) : 'not running' };
      if (/next/.test(q)) { const n = pick.find(({ i }) => i > (P.live ? P.idx : -1)); return { html: n ? `${esc(n.x.title)} at ${fmtTime(P.at.get(n.x.line))}` : 'nothing after this' }; }
      return { html: hint, cls: 'a-hint' };
    }
    const st = projectStats(doc, scope), pomo = S.settings.pomo;
    if (!st.planned) return { html: 'no tasks yet', cls: 'a-hint' };
    if (/day/.test(q)) return { html: st.left ? `${plural(Math.ceil(st.left / 8), 'day')} at 8 a day` : 'all done' };
    if (/left|remain/.test(q)) return { html: st.left ? `${plural(st.left, 'pomodoro')} · ${fmtDur(remainingWithBreaks(st.left))}` : 'all done' };
    if (/done|progress|complete/.test(q)) return { html: `${st.counted} of ${st.planned}${st.over ? ` · ${st.over} over` : ''}` };
    if (/total|plan|estimate/.test(q)) return { html: `${plural(st.planned, 'pomodoro')} · ${fmtDur(st.planned * pomo)} focus` };
    if (/focus|hour|time/.test(q)) return { html: `${fmtDur(st.left * pomo)} of focus left` };
    if (/finish|when|end/.test(q)) return { html: st.left ? `today at ${fmtTime(Date.now() + remainingWithBreaks(st.left) * 60000)} if nonstop` : 'all done' };
    if (/next/.test(q)) { const n = nextTask(doc, null, scope); return { html: n ? esc(n.title) : 'all done' }; }
    return { html: hint, cls: 'a-hint' };
  }

  const splitBtn = (doc, l) => `<button class="a-split" data-split="${l.line}" data-docid="${doc.id}" title="Big steps are easier to start in pieces. Opens a line under it">split</button>`;
  // A goal with nothing runnable under it yet quietly asks for a first step.
  function wantsStep(L, l) {
    if (!l.kids || (l.type !== 'note' && l.type !== 'comment')) return false;
    for (let a = l.parent; a >= 0; a = L[a].parent) if (L[a].type === 'task') return false;
    return true;
  }
  // What each line "means" right now, as HTML for the answer column. Indexed by page line.
  function ledgerRows(doc) {
    const L = parseLines(doc.text, doc.kind), R = rollup(doc, L), out = [], r = S.run, big = 4 * S.settings.pomo;
    const qRow = (l) => { const a = answerQ(l.q, doc, parentKey(L, l)); out[l.line] = { html: `<span class="a-q">${a.html}</span>`, cls: a.cls }; };
    const stepHint = (l) => { out[l.line] = { html: '<span class="a-step">first step?</span>', cls: 'step-hint' }; };
    if (doc.kind === 'plan') {
      const P = planSchedule(doc), pos = new Map(P.tasks.map((x, i) => [x.line, i]));
      const log = r && r.docId === doc.id && r.kind === 'plan' && r.log ? r.log : [];
      const took = (x, i) => { const e = log[i] && log[i].key === x.key ? log[i] : log.find((y) => y.key === x.key); return e ? e.mins : null; };
      L.forEach((l) => {
        if (l.type === 'q') return qRow(l);
        if (wantsStep(L, l)) return stepHint(l);
        if (l.type === 'group') {
          const g = R.get(l.line), mine = P.tasks.map((x, i) => (x.line > l.line && x.line <= l.end ? i : -1)).filter((i) => i >= 0);
          const left = mine.filter((i) => !P.live || i >= P.idx);
          const over = l.budget && g.all > l.budget ? `<span class="a-over" title="Its steps add up to more than the ${fmtDur(l.budget)} you first planned">of ${fmtDur(l.budget)}</span>` : '';
          if (!g.open || (mine.length && !left.length)) { out[l.line] = { html: `<span class="a-ok">✓</span><span class="a-d">${fmtDur(g.all)}</span>`, cls: 'group done' }; return; }
          if (!mine.length) { out[l.line] = { html: `${over}<span class="a-d">${fmtDur(g.mins)}</span>`, cls: 'group' }; return; }
          const live = P.live && mine.includes(P.idx);
          const start = live ? '' : timeParts(P.at.get(P.tasks[left[0]].line)).clock;
          const rest = left.reduce((a, i) => a + (P.live && i === P.idx ? remainingMs() / 60000 : P.tasks[i].mins), 0);
          out[l.line] = { html: `<span class="a-t">${live ? `until ${timeParts(stepEnd(P, left[left.length - 1])).clock}` : start}</span>${over}<span class="a-d">${fmtDur(live ? Math.ceil(rest) : rest)}</span>`, cls: 'group' + (live ? ' live' : '') };
          return;
        }
        if (l.type !== 'task') return;
        const brk = l.isBreak ? ' b' : '', i = pos.get(l.line);
        if (l.done) { out[l.line] = { html: `<span class="a-ok">✓</span><span class="a-d">${fmtDur(l.mins)}</span>`, cls: 'done' }; return; }
        if (i == null) { out[l.line] = { html: `<span class="a-d${brk}">${fmtDur(l.mins)}</span>`, cls: 'oos' }; return; }
        if (P.live && i < P.idx) {
          const m = took(l, i), diff = m != null && Math.round(m) !== Math.round(l.mins);
          out[l.line] = { html: `<span class="a-ok">✓</span><span class="a-d${diff && m > l.mins ? ' a-over' : ''}" ${diff ? `title="Planned ${fmtDur(l.mins)}"` : ''}>${fmtDur(m != null ? m : l.mins)}</span>`, cls: 'done' };
          return;
        }
        if (P.live && i === P.idx) {
          out[l.line] = { html: `<button class="a-live${brk}" data-act="openFocus" title="Open timer"><span data-live="clock"></span> left</button>`, cls: 'now', band: 'now' + brk };
          return;
        }
        out[l.line] = { html: `${!l.isBreak && l.mins > big ? splitBtn(doc, l) : ''}<span class="a-t">${timeParts(P.at.get(l.line)).clock}</span><span class="a-d${brk}">${fmtDur(l.mins)}</span>` };
      });
      return out;
    }
    const liveKey = r && r.docId === doc.id && r.kind === 'project' && !r.isBreak && isActive(r) ? r.taskKey : null;
    const nx = !liveKey && nextTask(doc, r && r.docId === doc.id ? r.lastKey : null, doc.zoom);
    L.forEach((l) => {
      if (l.type === 'q') return qRow(l);
      if (wantsStep(L, l)) return stepHint(l);
      if (l.type === 'group') {
        const g = R.get(l.line), pct = g.total ? Math.round((g.counted / g.total) * 100) : 0;
        const over = l.budget && g.total > l.budget ? `<span class="a-over" title="Its steps add up to more than the ${l.budget} you first planned">of ${l.budget}</span>` : '';
        out[l.line] = !g.open
          ? { html: `<span class="a-ok">✓</span><span class="a-d${g.done > g.total ? ' a-over' : ''}" title="${g.done} pomodoros logged for ${g.total} planned">${g.done}/${g.total}</span>`, cls: 'group done' }
          : { html: `${over}<span class="a-bar"><i style="width:${pct}%"></i></span><span class="a-d">${g.counted}/${g.total}</span>`, cls: 'group' };
        return;
      }
      if (l.type !== 'task') return;
      const d = doc.progress[l.key] || 0, working = liveKey === l.key, complete = !isOpen(doc, l);
      const n = Math.max(l.count, d + (working ? 1 : 0));
      let dots = '';
      for (let k = 0; k < n; k++) dots += `<button class="dot ${k < d ? (k >= l.count ? 'over' : 'on') : ''} ${working && k === d ? 'cur' : ''}" data-docid="${doc.id}" data-key="${esc(l.key)}" data-i="${k}" aria-label="Pomodoro ${k + 1}"></button>`;
      if (!l.done) dots += `<button class="dot-add" data-docid="${doc.id}" data-key="${esc(l.key)}" title="Plan one more pomodoro" aria-label="Add a pomodoro to the estimate"><svg viewBox="0 0 16 16" width="9" height="9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 3v10M3 8h10"/></svg></button>`;
      const tail = working
        ? `<button class="a-live" data-act="openFocus" title="Open timer"><span data-live="clock"></span></button>`
        : complete ? `<span class="a-slot"></span><span class="a-d a-ok" ${l.done && d < l.count ? 'title="Finished under the estimate"' : ''}>${d}/${l.count}${l.done ? ' ✓' : ''}</span>`
        : `<button class="a-play" data-start="${esc(l.key)}" data-docid="${doc.id}" title="Start a pomodoro on this" aria-label="Start ${esc(l.title)}">${ICON.playS}</button><span class="a-d">${d}/${l.count}</span>`;
      const cls = (working ? 'now' : complete ? 'done' : '') + (nx && nx.line === l.line ? ' next' : '');
      out[l.line] = { html: `${!complete && !working && l.count > 4 ? splitBtn(doc, l) : ''}<span class="a-dots">${dots}</span>${tail}`, cls, band: working ? 'now' : '' };
    });
    return out;
  }
  // The total shown next to a zoomed branch's name.
  function zoomSummary(doc, L, root) {
    const g = rollup(doc, L).get(root), l = L[root];
    if (!g) return l.type === 'task' ? (doc.kind === 'plan' ? fmtDur(l.mins) : plural(l.count, 'pomodoro')) : 'no steps yet';
    if (doc.kind === 'plan') return g.open ? `<b>${fmtDur(g.mins)}</b> · ${plural(g.open, 'step')}` : `<b>✓</b> ${fmtDur(g.all)}`;
    return `<b>${g.counted} / ${g.total}</b> pomodoros`;
  }

  const homeEd = IS_POP ? null : makeLedger($('#ledger'), curDoc);
  const drawerEd = IS_POP ? null : makeLedger($('#drawerEditor'), () => S.run && docById(S.run.docId), { compact: true });
  const popEd = IS_POP ? makeLedger($('#popEditor'), curDoc, { compact: true }) : null;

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
    const row = (code, read) => `<div class="g-row"><code>${hlLine(code, kind)}</code><span class="g-arrow">→</span><span class="g-read">${read}</span></div>`;
    const plan = (code) => parse(code, 'plan')[0];
    const proj = (code) => parse(code, 'project')[0];
    const shared = (qs) => `
          ${row('  links, ideas, anything', 'a note. Any line without a time is just text. ⌘-click a link to open it')}
          ${row('    First draft - ' + (kind === 'plan' ? '30' : '2'), 'indented: a step inside the line above. Parents add up their steps')}
          ${row('✓ Outline - ' + (kind === 'plan' ? '20' : '1'), 'checked off (⌘⇧↵)')}
          ${row(qs, 'a question, answered on the right')}
          ${row('# later', 'a comment')}`;
    const outlineFoot = `<p class="g-foot g-outline">Go deeper: <b>Tab</b> / <b>⇧Tab</b> indents a line with everything under it, <b>⌥⇧↑↓</b> moves it. Click a bullet (or <b>⌘.</b>) to open that line as its own page, so only that part exists (Start then runs just that part). <b>⌘[</b>, <b>Esc</b> or the path above it goes back. The arrow beside a bullet folds.</p>`;
    if (kind === 'plan') {
      const p2 = plan('Write pitch - 2p');
      return `<p class="g-lead">Write your day like a list. A number after a <b>-</b> is <b>minutes</b>. Blocks run back to back, top to bottom.</p>
        <div class="g-rows">
          ${row('Write proposal - 20', '20 minutes')}
          ${row('Deep work - 1.5h', `${fmtDur(plan('Deep work - 1.5h').mins)} (<b>h</b> for hours)`)}
          ${row('Write pitch - 2p', `${fmtDur(p2.mins)}: 2 pomodoros of ${pomo} min (<b>p</b> = pomodoro)`)}
          ${row('break (call mom) - 5', '5 min rest. Break, lunch, walk and coffee make rest blocks')}
          ${shared('? finish')}
        </div>
        <p class="g-foot">Questions you can ask: <b>finish</b>, <b>left</b>, <b>focus</b>, <b>breaks</b>, <b>next</b>. Want to count pomodoros across days instead? Use a <button class="g-link" data-act="newProject">project</button>.</p>
        ${outlineFoot}`;
    }
    return `<p class="g-lead">A number after a <b>-</b> is <b>how many pomodoros</b> a task will take, not minutes. One pomodoro is ${pomo} minutes of focus, then a ${S.settings.short}-minute break. Fill them in over as many days as it takes.</p>
        <div class="g-rows">
          ${row('Research - 3', `3 pomodoros, about ${fmtDur(3 * pomo)} of focus`)}
          ${row('Outline - 90m', `rounded to ${plural(proj('Outline - 90m').count, 'pomodoro')}`)}
          ${shared('? left')}
        </div>
        <div class="g-tips"><div class="g-tips-h">How many pomodoros?</div>
          <div class="g-tip"><b>1</b><span>small and clear, like an email or a quick fix</span></div>
          <div class="g-tip"><b>2–4</b><span>most real work, like a draft or a feature</span></div>
          <div class="g-tip"><b>5+</b><span>probably several tasks. Try splitting it up</span></div>
          <p class="g-foot">Click a dot to log a pomodoro, or <b>+</b> to plan one more. Questions: <b>left</b>, <b>days</b>, <b>done</b>, <b>next</b>.</p>
        </div>
        ${outlineFoot}`;
  }

  let lastGuide = '';
  function renderHome() {
    const d = curDoc();
    syncNameInput($('#docName'), d);
    setText('#docKind', d.kind === 'plan' ? 'Day plan · numbers are minutes' : 'Project · numbers are pomodoros');
    const show = S.settings.guide || !d.text.trim();
    const gk = show ? `${d.kind}:${S.settings.pomo}:${S.settings.short}` : '';
    if (lastGuide !== gk) {
      lastGuide = gk;
      $('#guidePanel').innerHTML = show ? `<div class="guide"><div class="g-head"><span>${d.kind === 'plan' ? 'How day plans work' : 'How projects work'}</span>${S.settings.guide ? '<button class="icon-btn sm" data-act="guide" aria-label="Close">✕</button>' : ''}</div>${guideHTML(d.kind)}</div>` : '';
    }
    $('#guideBtn').setAttribute('aria-pressed', String(!!S.settings.guide));
    homeEd.refresh();
    renderDock(d);
  }

  // The bar along the bottom: what's running, a summary of this page, and the one action that matters.
  function renderDock(d) {
    const el = $('#dock'), html = dockHTML(d, true);
    if (el._html !== html && !el.querySelector('[data-armed]')) { el._html = html; el.innerHTML = html; }
  }
  function dockHTML(d, withChip) {
    const r = S.run;
    let chip = '';
    if (withChip && r && !focusOpen && r.phase !== 'done') {
      const seg = isActive(r) ? segInfo() : null, brk = !!(seg && seg.isBreak);
      const runDoc = docById(r.docId);
      chip = `<div class="run-chip ${brk ? 'b' : ''} ${r.phase !== 'running' ? 'paused' : ''}" data-act="openFocus" role="button" tabindex="0" title="Open timer">
        <span class="mini-dot"></span><b>${isActive(r) ? '<span data-live="clock"></span>' : 'Ready'}</b>
        <span class="rc-t">${r.phase === 'ready' ? (r.pending ? 'Time for a break' : 'Pick the next pomodoro') : esc(seg.title)}${runDoc && runDoc.id !== d.id ? ` · ${esc(docName(runDoc))}` : ''}</span>
        ${isActive(r) ? `<button class="mini-btn" data-act="toggle" aria-label="${r.phase === 'running' ? 'Pause' : 'Resume'}">${r.phase === 'running' ? ICON.pauseS : ICON.playS}</button>` : ''}</div>`;
    }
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
        ? `<button class="link-btn danger" data-act="restartPlan" data-docid="${d.id}">Restart</button><button class="primary small" data-act="openFocus">Open timer</button>`
        : `<button class="primary small" data-act="startPlan" data-docid="${d.id}" ${P.tasks.length ? '' : 'disabled'}>${P.finished ? 'Run it again' : zt ? `Start · ${esc(zt)}` : 'Start plan'}<kbd>⌘↵</kbd></button>`;
    } else {
      const st = projectStats(d, d.zoom);
      const liveHere = r && r.docId === d.id && r.kind === 'project' && isActive(r) && !r.isBreak;
      const nxt = nextTask(d, r && r.docId === d.id ? r.lastKey : null, d.zoom);
      if (st.planned) sum = `<b>${st.counted} / ${st.planned}</b><span>pomodoros · ${fmtDur(st.left * S.settings.pomo)} of focus left</span>`;
      btn = (st.done ? `<button class="link-btn danger" data-act="resetProg" data-docid="${d.id}">Reset</button>` : '') + (liveHere
        ? '<button class="primary small" data-act="openFocus">Open timer</button>'
        : `<button class="primary small" data-act="startNext" data-docid="${d.id}" ${nxt ? '' : 'disabled'}>${nxt ? `Start · ${esc(nxt.title)}` : st.planned ? 'All done ✦' : 'Start'}<kbd>⌘↵</kbd></button>`);
    }
    return `${chip}<div class="dock-sum">${sum}</div><div class="dock-act">${btn}</div>`;
  }

  function renderSide() {
    const C = 2 * Math.PI * 8;
    const item = (d) => {
      const r = S.run, live = !!r && r.docId === d.id && r.phase !== 'done';
      let frac = 0, sub;
      if (d.kind === 'plan') {
        const v = parse(d.text, 'plan').filter((x) => !x.done);
        if (live && r.kind === 'plan') { frac = r.index / Math.max(1, r.items.length); sub = `Block ${r.index + 1} of ${r.items.length}`; }
        else sub = v.length ? `${fmtDur(v.reduce((a, x) => a + x.mins, 0))} · ${plural(v.length, 'block')}` : 'Empty';
      } else {
        const st = projectStats(d);
        frac = st.planned ? st.counted / st.planned : 0;
        sub = st.planned ? `${st.counted} of ${st.planned} pomodoros` : 'Empty';
      }
      return `<button class="side-item ${live ? 'live' : ''}" data-doc="${d.id}" aria-current="${d.id === S.current}">
        <span class="side-ring"><svg class="mini-ring" viewBox="0 0 20 20"><circle class="mr-track" cx="10" cy="10" r="8"/><circle class="mr-prog ${frac ? '' : 'zero'}" cx="10" cy="10" r="8" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}"/></svg></span>
        <span class="side-text"><span class="side-name">${esc(docName(d))}</span><span class="side-sub">${esc(sub)}</span></span>
        <span class="side-meta">${live && isActive(r) ? `<span data-live="clock">${fmtClock(remainingMs())}</span>` : ''}</span></button>`;
    };
    const plans = S.docs.filter((d) => d.kind === 'plan'), projects = S.docs.filter((d) => d.kind === 'project');
    $('#side').innerHTML =
      `<div class="side-label"><span>Plans</span><button class="side-add" data-act="newPlan" title="New plan  ⌘N" aria-label="New plan">+<span class="lbl">Plan</span></button></div>
      ${plans.map(item).join('') || '<button class="side-empty" data-act="newPlan">+ New plan</button>'}
      <div class="side-label"><span>Projects</span><button class="side-add" data-act="newProject" title="New project  ⇧⌘N" aria-label="New project">+<span class="lbl">Project</span></button></div>
      ${projects.map(item).join('') || '<button class="side-empty" data-act="newProject">+ New project</button>'}
      ${UPD && (UPD.status === 'available' || UPD.status === 'downloading') ? `<button class="side-update" data-act="settings"><span>Tempo ${esc(UPD.latest)} is ready</span><b>Update</b></button>` : ''}`;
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

  // ───────────────────────── Focus view ─────────────────────────
  const focusEl = $('#focus'), ringProg = $('#ringProg');
  const CIRC = 2 * Math.PI * 92;
  let focusOpen = false, drawerOpen = false, panelKey = '', footKey = '';
  function jumpRing() { if (!ringProg) return; ringProg.classList.add('jump'); setTimeout(() => ringProg.classList.remove('jump'), 900); }
  function openFocus(fromStart) {
    if (IS_POP) { native({ type: 'openApp', focus: true }); return; }
    if (!S.run) return;
    focusOpen = true; focusEl.classList.add('open');
    if (homeEd && document.activeElement === homeEd.ta) homeEd.ta.blur();
    if (fromStart) jumpRing();
    panelKey = footKey = '';
    renderAll();
  }
  function closeFocus() {
    if (IS_POP) return;
    if (document.body.classList.contains('pip')) native({ type: 'pip' });
    focusOpen = false; toggleDrawer(false); focusEl.classList.remove('open');
    renderAll();
  }
  function toggleDrawer(on) {
    if (IS_POP) return;
    on = on == null ? !drawerOpen : on;
    if (on && !S.run) return;
    drawerOpen = on; focusEl.classList.toggle('drawer-open', on);
    if (on) { renderDrawer(); setTimeout(() => drawerEd.focusEnd(), 380); }
    else if (drawerEd && document.activeElement === drawerEd.ta) drawerEd.ta.blur();
    const b = $('#fDrawerBtn'); if (b) b.setAttribute('aria-pressed', String(on));
  }
  function renderDrawer() {
    const doc = S.run && docById(S.run.docId); if (!doc) return;
    setText('#drawerTitle', docName(doc));
    drawerEd.refresh();
    const sum = $('#drawerPreview'), h = `<div class="dock pop-dock">${dockHTML(doc, false)}</div>`;
    if (sum._html !== h && !sum.querySelector('[data-armed]')) { sum._html = h; sum.innerHTML = h; }
  }

  function renderFocus() {
    const r = S.run; if (!r || !focusOpen) return;
    const doc = docById(r.docId);
    const active = isActive(r), seg = active ? segInfo() : null;
    focusEl.dataset.kind = r.phase === 'ready' ? (r.pending ? 'break' : 'focus') : r.phase === 'done' ? 'focus' : seg.isBreak ? 'break' : 'focus';
    focusEl.dataset.phase = r.phase;
    setText('#fMode', doc ? docName(doc) : '');
    $('#fStop').style.visibility = r.phase === 'done' ? 'hidden' : '';
    if (active) {
      setText('#fTitle', seg.title); setText('#fPath', (seg.path || []).join('  ›  ')); renderNotes(r, doc, seg);
      const t = $('#cToggle'), want = r.phase === 'running' ? 'pause' : 'play';
      if (t.dataset.icon !== want) { t.innerHTML = ICON[want]; t.dataset.icon = want; t.setAttribute('aria-label', want === 'pause' ? 'Pause' : 'Resume'); }
      if (r.kind === 'plan') {
        setText('#fEyebrow', `${seg.isBreak ? 'Break' : 'Focus'} · ${r.index + 1} of ${r.items.length}`);
        setHTML('#fNext', r.items[r.index + 1] ? '' : 'Last block. Finish strong.');
        renderPeek(r, doc);
      } else {
        const key = seg.isBreak ? r.lastKey : r.taskKey;
        const task = doc && projectTasks(doc).find((x) => x.key === key);
        const d = doc ? doc.progress[key] || 0 : 0;
        if (!seg.isBreak) {
          setText('#fEyebrow', task ? `Pomodoro ${d + 1} of ${Math.max(task.count, d + 1)}` : 'Pomodoro');
          const b = previewBreak();
          setHTML('#fNext', `Then a <b>${b.long ? 'long' : 'short'} break</b> · ${b.mins} min`);
        } else {
          setText('#fEyebrow', r.branchDone ? `${r.branchDone} · done` : 'Recharge');
          const n = nextTask(doc, r.lastKey, r.scope);
          setHTML('#fNext', n ? `Then <b>${esc(n.title)}</b>` : 'Then you are all done');
        }
        renderPeek(r, doc);
      }
    } else if (r.phase === 'ready') renderReady(r, doc);
    else if (r.phase === 'done') renderDone(r);
    if (drawerOpen) renderDrawer();
    focusTick();
  }
  function focusTick() {
    const r = S.run; if (!focusOpen || !isActive(r)) return;
    const rem = remainingMs(), total = segTotal() || 1;
    setText('#fTime', fmtClock(rem));
    ringProg.style.strokeDashoffset = String(CIRC * Math.min(1, Math.max(0, 1 - rem / total)));
    setText('#fSub', r.phase === 'paused' ? 'Paused' : `until ${fmtTime(Date.now() + rem)}`);
  }
  // The lines you wrote under a task (until the next task, question or blank line).
  // They follow the task into the timer, so links and details are one click away.
  function taskNotes(doc, line) {
    const lines = parseLines(doc.text, doc.kind), raw = doc.text.split('\n'), out = [], ind = lines[line] ? lines[line].ind : 0;
    for (let i = line + 1; i < lines.length && lines[i].type === 'note' && lines[i].ind >= ind; i++) out.push(raw[i].trim());
    return out;
  }
  function runTaskLine(r, doc) {
    if (!doc) return -1;
    if (r.kind === 'plan') { const t = parse(doc.text, 'plan'); return t.length ? t[locate(t, r.curKey, r.index)].line : -1; }
    const t = !r.isBreak && projectTasks(doc).find((x) => x.key === r.taskKey);
    return t ? t.line : -1;
  }
  const linkHTML = (t) => esc(t).replace(URL_RE, (u) => `<a class="f-link" href="#" data-url="${/^www\./i.test(u) ? 'https://' + u : u}">${u}</a>`);
  function renderNotes(r, doc, seg) {
    const line = runTaskLine(r, doc), notes = line >= 0 ? taskNotes(doc, line) : [];
    setHTML('#fNote', (seg.note ? `<div class="f-paren">${esc(seg.note)}</div>` : '')
      + (notes.length ? `<div class="f-notes">${notes.slice(0, 4).map((n) => `<div>${linkHTML(n)}</div>`).join('')}${notes.length > 4 ? `<div class="f-more">+${notes.length - 4} more lines</div>` : ''}</div>` : ''));
  }
  // A few lines of the page itself, under the timer: what's done, what's on, what's next.
  function renderPeek(r, doc) {
    const foot = $('#fFoot');
    if (!doc) { foot.innerHTML = ''; footKey = ''; return; }
    const raw = doc.text.split('\n'), rows = [];
    const row = (cls, line, side) => `<div class="pk ${cls}"><span class="pk-t">${hlLine(raw[line], doc.kind)}</span><span class="pk-a">${side}</span></div>`;
    if (r.kind === 'plan') {
      // Three lines: the one just done, the one on now, the next one (or the next two at the start).
      const P = planSchedule(doc), i0 = Math.max(0, P.idx - 1);
      P.tasks.slice(i0, i0 + 3).forEach((x, k) => {
        const i = i0 + k;
        if (i < P.idx) rows.push(row('done', x.line, '✓'));
        else if (i === P.idx) rows.push(row('now' + (x.isBreak ? ' b' : ''), x.line, '<span data-live="clock"></span>'));
        else rows.push(row('', x.line, timeParts(P.at.get(x.line)).clock));
      });
    } else {
      const cur = r.isBreak ? r.lastKey : r.taskKey;
      const tasks = projectTasks(doc), mine = tasks.find((x) => x.key === cur);
      const L = parseLines(doc.text, 'project'), rg = scopeRange(L, r.scope) || scopeRange(L, null);
      const open = tasks.filter((x) => x.key !== cur && isOpen(doc, x) && inRange(rg, x.line)).slice(0, 2);
      const count = (x) => `${doc.progress[x.key] || 0}/${x.count}`;
      if (mine) rows.push(row(r.isBreak ? 'done' : 'now', mine.line, r.isBreak ? count(mine) : '<span data-live="clock"></span>'));
      open.forEach((x) => rows.push(row('', x.line, count(x))));
    }
    const key = `peek:${rows.join('')}:${Math.floor(Date.now() / 60000)}`;
    if (footKey === key) return; footKey = key;
    foot.innerHTML = rows.length ? `<div class="peek">${rows.join('')}</div>` : '';
    renderTick();
  }
  function renderReady(r, doc) {
    const key = `ready:${r.pending}:${r.lastKey}:${doc ? doc.text + JSON.stringify(doc.progress) : ''}`;
    if (panelKey === key) return; panelKey = key; footKey = '';
    $('#fFoot').innerHTML = '';
    $('#fReadyPanel').innerHTML = readyHTML(r, doc, false);
  }
  function readyHTML(r, doc, small) {
    const last = doc && projectTasks(doc).find((x) => x.key === r.lastKey);
    const d = last ? doc.progress[last.key] || 0 : 0;
    // Finishing a whole branch gets its own moment.
    const head = r.branchDone ? `${esc(r.branchDone)} is done. All of it` : 'Pomodoro done';
    if (r.pending) {
      const b = segInfo();
      const mins = r.long ? S.settings.long : S.settings.short;
      return small
        ? `<div class="pn-msg"><h4>${head}</h4><p>${last ? `${esc(last.title)} is at ${d} of ${last.count}. ` : ''}${mins} minutes off?</p><div class="row"><button class="primary small" data-act="break">Start ${b.title.toLowerCase()}</button><button class="secondary small" data-act="skipbreak">Skip</button></div></div>`
        : `<div class="panel-mark ${r.branchDone ? 'done' : 'b'}"></div><h2 class="panel-title">${head}.</h2>
          <p class="panel-sub">${last ? `${esc(last.title)} is at ${d} of ${last.count}. ` : ''}Your brain has earned ${mins} minutes off.</p>
          <div class="panel-actions"><button class="primary" data-act="break">Start ${b.title.toLowerCase()}<kbd>Space</kbd></button><button class="secondary" data-act="skipbreak">Skip the break</button></div>`;
    }
    const n = nextTask(doc, r.lastKey, r.scope);
    if (!n) {
      const what = r.scope ? `${esc(scopeTitle(doc, r.scope))} is done` : 'The whole project is done';
      return small
        ? `<div class="pn-msg"><h4>${what}</h4><p>Every pomodoro is filled in.</p><div class="row"><button class="secondary small" data-act="clearRun">Clear</button></div></div>`
        : `<div class="panel-mark done"></div><h2 class="panel-title">${what}.</h2><p class="panel-sub">Every pomodoro is filled in. ${r.scope ? 'Zoom out to see what\'s next.' : 'Take the rest of the day if you can.'}</p>
          <div class="panel-actions"><button class="secondary" data-act="clearRun">Back to the plan</button></div>`;
    }
    const same = n.key === r.lastKey;
    const sub = same ? `${esc(n.title)} has ${plural(n.count - (doc.progress[n.key] || 0), 'pomodoro')} left.` : r.branchDone ? `Up next is ${esc(n.title)}.` : last ? `${esc(last.title)} is done. Up next is ${esc(n.title)}.` : `Up next is ${esc(n.title)}.`;
    if (small) return `<div class="pn-msg"><h4>${r.branchDone ? head : same ? 'Back to it?' : 'On to the next one'}</h4><p>${sub}</p><div class="row"><button class="primary small" data-act="go" data-key="${esc(n.key)}">${same ? 'Continue' : 'Start'} · ${esc(n.title)}</button><button class="secondary small" data-act="clearRun">Later</button></div></div>`;
    const L = parseLines(doc.text, 'project'), rg = scopeRange(L, r.scope) || scopeRange(L, null);
    const others = projectTasks(doc).filter((x) => isOpen(doc, x) && x.key !== n.key && inRange(rg, x.line));
    return `<div class="panel-mark ${r.branchDone ? 'done' : ''}"></div><h2 class="panel-title">${r.branchDone ? `${head}.` : same ? 'Back to it?' : 'On to the next one.'}</h2>
      <p class="panel-sub">${sub}</p>
      <div class="panel-actions"><button class="primary" data-act="go" data-key="${esc(n.key)}">${same ? 'Continue' : 'Start'} · ${esc(n.title)}<kbd>Space</kbd></button></div>
      ${others.length ? `<div class="choice-list">${others.map((x) => `<button class="choice" data-act="go" data-key="${esc(x.key)}"><span class="ch-t">${hlLine(doc.text.split('\n')[x.line], 'project')}</span><span>${doc.progress[x.key] || 0}/${x.count}</span></button>`).join('')}</div>` : ''}`;
  }
  function renderDone(r) {
    const key = `done:${r.startedAt}`;
    if (panelKey === key) return; panelKey = key; footKey = '';
    $('#fFoot').innerHTML = '';
    const focused = focusMins(r);
    const doc = docById(r.docId), what = r.scope && doc ? `${esc(scopeTitle(doc, r.scope))} is done` : "That's the plan. All done";
    $('#fDonePanel').innerHTML = `<div class="panel-mark done"></div><h2 class="panel-title">${what}.</h2>
      <p class="panel-sub">${plural(r.items.length, 'block')} and ${fmtDur(focused)} of focus, ${fmtTime(r.startedAt)} to ${fmtTime(r.finishedAt || Date.now())}.${estimateLine(r)}</p>
      <div class="panel-actions"><button class="primary" data-act="again">Run it again</button><button class="secondary" data-act="clearRun">Back to the plan</button></div>`;
  }

  // Minutes of focus a finished plan really had (from the log when there is one).
  function focusMins(r) {
    const brk = new Set(r.items.filter((x) => x.isBreak).map((x) => x.key));
    return r.log && r.log.length ? r.log.filter((x) => !brk.has(x.key)).reduce((a, x) => a + x.mins, 0) : r.items.filter((x) => !x.isBreak).reduce((a, x) => a + x.mins, 0);
  }
  // Planned vs how long the blocks really took. Information, not judgement.
  function estimateLine(r) {
    const log = r.log || []; if (!log.length) return '';
    const planned = log.reduce((a, x) => a + (x.planned || 0), 0), took = log.reduce((a, x) => a + x.mins, 0);
    return Math.round(planned) === Math.round(took) ? ' Right on your estimate.' : ` Planned ${fmtDur(planned)} · took ${fmtDur(took)}.`;
  }

  // ───────────────────────── Window title ─────────────────────────
  function renderTitle() {
    const r = S.run;
    document.title = isActive(r) ? `${r.phase === 'paused' ? '❙❙ ' : ''}${fmtClock(remainingMs())} · ${segInfo().title}` : 'Tempo';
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
  if (IS_POP && window.ResizeObserver) new ResizeObserver(() => {
    const h = Math.ceil($('#pop').getBoundingClientRect().height);
    if (Math.abs(h - lastPopH) > 1) { lastPopH = h; native({ type: 'size', h }); }
  }).observe($('#pop'));
  function popNowHTML() {
    const r = S.run; if (!r) return '';
    const doc = docById(r.docId);
    if (isActive(r)) {
      const seg = segInfo(), C = 2 * Math.PI * 22;
      const eyebrow = r.kind === 'plan' ? `${seg.isBreak ? 'Break' : 'Focus'} · ${r.index + 1} of ${r.items.length}` : seg.isBreak ? 'Break' : 'Pomodoro';
      let next;
      if (r.kind === 'plan') { const n = r.items[r.index + 1]; next = n ? `Next <b>${esc(n.title)}</b> · ${fmtDur(n.mins)}` : 'Last block. Finish strong.'; }
      else if (!seg.isBreak) { const b = previewBreak(); next = `Then a ${b.long ? 'long' : 'short'} break · ${b.mins} min`; }
      else { const n = nextTask(doc, r.lastKey, r.scope); next = n ? `Then <b>${esc(n.title)}</b>` : 'Then you are all done'; }
      return `<div class="pn ${seg.isBreak ? 'b' : ''}">
          <div class="pn-ring"><svg viewBox="0 0 52 52"><circle class="pn-track" cx="26" cy="26" r="22"/><circle class="pn-prog" data-live="pnring" cx="26" cy="26" r="22" stroke-dasharray="${C}" stroke-dashoffset="${C * fracDone()}"/></svg></div>
          <div style="min-width:0"><div class="pn-eyebrow">${eyebrow}</div>${seg.path && seg.path.length ? `<div class="pn-path">${esc(seg.path.join(' › '))}</div>` : ''}<div class="pn-title">${esc(seg.title)}</div>
            <div class="pn-time">${r.phase === 'paused' ? 'Paused · ' : ''}<b data-live="clock">${fmtClock(remainingMs())}</b> left${doc ? ` · ${esc(docName(doc))}` : ''}</div></div>
          <div class="pn-ctl"><button class="main" data-act="toggle" aria-label="${r.phase === 'running' ? 'Pause' : 'Resume'}">${r.phase === 'running' ? ICON.pauseS : ICON.playS}</button><button data-act="skip" aria-label="Finish block" title="Finish block">${ICON.skipS}</button></div>
        </div>
        <div class="pn-sub"><span>${next}</span><span class="links"><button class="link-btn" data-act="add5">+5 min</button><button class="link-btn" data-act="openFocus">Open</button></span></div>`;
    }
    if (r.phase === 'ready') return readyHTML(r, doc, true);
    if (r.phase === 'done') {
      const focused = focusMins(r);
      return `<div class="pn-msg"><h4>That's the plan. All done</h4><p>${plural(r.items.length, 'block')} and ${fmtDur(focused)} of focus.${estimateLine(r)}</p><div class="row"><button class="primary small" data-act="again">Run it again</button><button class="secondary small" data-act="clearRun">Clear</button></div></div>`;
    }
    return '';
  }

  // ───────────────────────── Type & zoom ─────────────────────────
  // The page's font is a setting. Every position in a ledger is measured from the rendered text, so any font works.
  const FONTS = [
    { id: 'mono', name: 'Mono', sub: 'JetBrains Mono, as in Rex', stack: '"JetBrains Mono", ui-monospace, "SF Mono", Menlo, monospace' },
    { id: 'allo', name: 'Allo', sub: 'Warm, with adjustable roundness', stack: '"Allo", -apple-system, BlinkMacSystemFont, system-ui, sans-serif' },
    { id: 'system', name: 'System', sub: 'San Francisco', stack: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif' },
  ];
  const TEXT_SIZES = [{ v: 90, name: 'Small' }, { v: 100, name: 'Default' }, { v: 112, name: 'Large' }, { v: 125, name: 'Larger' }];
  const fontOf = (id) => FONTS.find((f) => f.id === id) || FONTS[0];
  let typeKey = '';
  function applyType() {
    const s = S.settings, f = fontOf(s.font), k = [f.id, s.textSize, s.edWeight, s.alloRound].join('|');
    if (k === typeKey) return; typeKey = k;
    const st = document.documentElement.style;
    st.setProperty('--ed-font', f.stack);
    st.setProperty('--ts', String((+s.textSize || 100) / 100));
    st.setProperty('--ed-wght', String(+s.edWeight || 400));
    st.setProperty('--ed-rond', String(s.alloRound == null ? 50 : +s.alloRound));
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
  function renderPickers() {
    const s = S.settings;
    // Type: each font shows itself, at the chosen weight and roundness.
    setHTML('#setFont', FONTS.map((f) => `<button class="tf" data-font="${f.id}" aria-pressed="${fontOf(s.font).id === f.id}" type="button"><b style="font-family:${esc(f.stack)}">Write the copy - 45</b><span><em>${f.name}</em> · ${f.sub}</span></button>`).join(''));
    setHTML('#setSize', TEXT_SIZES.map((x) => `<button class="amb sm" data-tsize="${x.v}" aria-pressed="${(+s.textSize || 100) === x.v}" type="button">${x.name}</button>`).join(''));
    const w = $('#sWght'); if (w && document.activeElement !== w) w.value = s.edWeight;
    const rd = $('#sRond'); if (rd && document.activeElement !== rd) rd.value = s.alloRound;
    const rr = $('#rowRond'); if (rr) rr.classList.toggle('hidden', fontOf(s.font).id !== 'allo');
    const bar = BAR_STYLES.map((b) => `<button class="bp" data-bar="${b.id}" aria-pressed="${s.barStyle === b.id}" type="button"><span class="bp-prev">${b.prev}</span><span class="bp-name">${b.name}</span></button>`).join('');
    const ambs = (sm) => AMBS.map((a) => `<button class="amb ${sm ? 'sm' : ''}" data-amb="${a.id}" aria-pressed="${s.ambience === a.id}" type="button">${a.name}</button>`).join('');
    ['#pBar', '#setBar'].forEach((sel) => setHTML(sel, bar));
    setHTML('#pAmb', ambs(true)); setHTML('#setAmb', ambs(false));
    setHTML('#setSound', SOUNDS.map((x) => `<button class="snd" data-snd="${x.id}" aria-pressed="${s.sound === x.id}" type="button"><b>${x.name}</b><span>${x.desc}</span><i><em></em><em></em><em></em></i></button>`).join(''));
    const pt = $('#pBarTitle'); if (pt) pt.checked = !!s.barTitle;
  }
  function setSetting(k, v) {
    S.settings[k] = v; save(); syncNative();
    if (k === 'pomo' || k === 'short' || k === 'long' || k === 'longEvery') renderAll(); else { applyType(); renderPickers(); }
  }
  const NUM_FIELDS = { sPomo: 'pomo', sShort: 'short', sLong: 'long', sEvery: 'longEvery' };
  function openSettings() {
    if (IS_POP && isNative) { native({ type: 'openSettings' }); return; }
    Object.entries(NUM_FIELDS).forEach(([id, k]) => { $('#' + id).value = S.settings[k]; });
    $('#sAuto').checked = S.settings.autoBreak;
    $('#sWarn').checked = S.settings.warn;
    $('#sVol').value = S.settings.volume;
    $('#sBarTitle').checked = S.settings.barTitle;
    $('#sAutoUpd').checked = S.settings.autoUpdate;
    renderPickers(); renderUpdate();
    const dlg = $('#settings'); if (!dlg.open) dlg.showModal();
  }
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
  $('#updBtn').addEventListener('click', updateAction);
  $('#updSub').addEventListener('click', (e) => { if (e.target.id === 'updNotes' && UPD) openURL(UPD.page); });
  $('#settings').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  // ───────────────────────── Clicks (one delegated handler) ─────────────────────────
  const ACTS = {
    settings: openSettings,
    // The guide sits under the page; bring it into view, or it opens below the fold on a long page.
    guide: () => {
      S.settings.guide = !S.settings.guide; save(); renderAll();
      if (S.settings.guide) $('#guidePanel').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      else homeEd.ta.focus();
    },
    openFocus: () => openFocus(),
    closeFocus: () => closeFocus(),
    drawer: () => toggleDrawer(),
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
    if ((el = t.closest('.dot-add'))) { bumpEstimate(el.dataset.docid, el.dataset.key); return; }
    if ((el = t.closest('[data-split]'))) { splitTask(el.dataset.docid, +el.dataset.split, el.closest('.ledger')); return; }
    if ((el = t.closest('[data-start]'))) { startPomodoro(el.dataset.docid, el.dataset.start, el); return; }
    if ((el = t.closest('[data-bar]'))) { setSetting('barStyle', el.dataset.bar); return; }
    if ((el = t.closest('[data-snd]'))) { setSetting('sound', el.dataset.snd); previewSound(el.dataset.snd); return; }
    if ((el = t.closest('[data-amb]'))) { setSetting('ambience', el.dataset.amb); previewAmb(el.dataset.amb); return; }
    if ((el = t.closest('[data-font]'))) { setSetting('font', el.dataset.font); return; }
    if ((el = t.closest('[data-tsize]'))) { setSetting('textSize', +el.dataset.tsize); return; }
    if ((el = t.closest('[data-doc]'))) { if (focusOpen) closeFocus(); select(el.dataset.doc); return; }
    if ((el = t.closest('[data-act]'))) { const fn = ACTS[el.dataset.act]; if (fn) { e.preventDefault(); fn(el); } }
  });

  // ───────────────────────── Keys ─────────────────────────
  document.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    const t = e.target, typing = t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable;
    if ($('#settings').open) return;
    // ⌘[ goes back up a level, from anywhere (the editor handles it itself while you type).
    if (mod && !e.shiftKey && e.key === '[' && curDoc().zoom) { e.preventDefault(); zoomOutOf(curDoc()); return; }
    if (IS_POP) {
      if (e.key === 'Escape' && !typing && curDoc().zoom) { e.preventDefault(); zoomOutOf(curDoc()); }
      else if (e.key === 'Escape') { e.preventDefault(); native({ type: 'closePop' }); }
      else if (mod && e.key === 'Enter') { e.preventDefault(); startCurrent(); }
      else if (mod && e.key === ',') { e.preventDefault(); openSettings(); }
      else if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); newDoc(e.shiftKey ? 'project' : 'plan'); }
      return;
    }
    if (mod && e.key === 'Enter') {
      e.preventDefault();
      if (focusOpen) { if (S.run && S.run.phase === 'ready') readyPrimary(); return; }
      startCurrent($('#dock [data-act="startPlan"], #dock [data-act="startNext"]'));
      return;
    }
    if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); newDoc(e.shiftKey ? 'project' : 'plan'); return; }
    if (mod && /^[1-9]$/.test(e.key)) { const d = sidebarOrder()[+e.key - 1]; if (d) { e.preventDefault(); if (focusOpen) closeFocus(); select(d.id); } return; }
    if (mod && e.key === ',') { e.preventDefault(); openSettings(); return; }
    if (mod && e.shiftKey && e.key.toLowerCase() === 'm') { e.preventDefault(); native({ type: 'pip' }); return; }
    // Zoom: in the Mac app (View menu keys reach the page first); a browser zooms by itself.
    if (isNative && mod && !e.altKey && /^[=+\-0]$/.test(e.key)) { e.preventDefault(); pageZoom(e.key === '0' ? 0 : e.key === '-' ? -1 : 1); return; }
    if (typing) { if (e.key === 'Escape') { t.blur(); if (drawerOpen) toggleDrawer(false); } return; }
    if (focusOpen) {
      if (e.key === ' ') { e.preventDefault(); window.Tempo.command('toggle'); }
      else if (e.key === 'ArrowRight') cmd('skip');
      else if (e.key === '+' || e.key === '=') cmd('add5');
      else if (e.key === 'e' || e.key === 'E') { e.preventDefault(); toggleDrawer(); }
      else if (e.key === 'Escape') { if (drawerOpen) toggleDrawer(false); else closeFocus(); }
    } else if (e.key === 'Escape' && curDoc().zoom) { e.preventDefault(); zoomOutOf(curDoc()); }
    else if (S.run && (e.key === ' ' || e.key === 'f')) { e.preventDefault(); openFocus(); }
    else if (e.key === 'Enter' || e.key === 'e') { e.preventDefault(); homeEd.focusEnd(); }
  });

  // ───────────────────────── Render loop ─────────────────────────
  function renderAll() {
    applyType();
    if (IS_POP) renderPop();
    else {
      if (!S.run && focusOpen) { focusOpen = false; toggleDrawer(false); focusEl.classList.remove('open'); }
      renderSide(); renderHome(); renderFocus(); renderTitle();
    }
    renderTick();
  }
  function renderTick() {
    const r = S.run;
    if (isActive(r)) {
      const clock = fmtClock(remainingMs()), frac = fracDone();
      $$('[data-live]').forEach((el) => {
        const k = el.dataset.live;
        if (k === 'clock') setTextEl(el, clock);
        else if (k === 'track') el.style.width = `${frac * 100}%`;
        else if (k === 'pnring') el.style.strokeDashoffset = String(2 * Math.PI * 22 * frac);
        else if (k === 'band') el.style.setProperty('--p', `${frac * 100}%`);
        else if (k === 'runbar') { el.style.width = `${frac * 100}%`; el.classList.toggle('b', !!segInfo().isBreak); }
      });
      focusTick();
    }
    else { const rb = $('#runbar'); if (rb) rb.style.width = '0'; }
    if (!IS_POP) renderTitle();
    if (!isNative) ambienceTick();
  }

  // ───────────────────────── Celebration ─────────────────────────
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
    const dpr = devicePixelRatio || 1; c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    const cols = ['#ff7657', '#ffb35c', '#4fd8aa', '#58b9ff', '#ffcf5c', '#f4eee6'];
    const ps = Array.from({ length: 140 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.42, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 4, r: Math.random() * 6 + 3, c: cols[(Math.random() * cols.length) | 0], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3 }));
    const t0 = performance.now();
    (function frame(t) {
      const k = (t - t0) / 2600; x.clearRect(0, 0, innerWidth, innerHeight);
      ps.forEach((p) => { p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.globalAlpha = Math.max(0, 1 - k); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); });
      if (k < 1) requestAnimationFrame(frame); else c.remove();
    })(t0);
  }

  // ───────────────────────── Boot ─────────────────────────
  if (S.run && S.run.kind === 'plan') syncRunFromDoc();
  renderAll();
  if (PRIMARY) { if (S.run && S.run.phase === 'running') advance(); syncNative(); }
  if (!IS_POP) native({ type: 'zoom', level: +S.settings.zoom || 1 });
  if (!IS_POP && S.run && S.run.phase !== 'done') openFocus();
  if (!IS_POP && !S.run && !matchMedia('(max-width: 780px)').matches) setTimeout(() => homeEd.focusEnd(), 100);
  save();

  setInterval(() => {
    const r = S.run;
    if (PRIMARY && r && r.phase === 'running' && Date.now() >= r.segStart + segTotal()) advance();
    else renderTick();
  }, 250);
  // Keep "done by" times fresh while planning.
  setInterval(() => {
    if (document.querySelector('[data-armed]') || editors.some((e) => document.activeElement === e.ta)) return;
    renderAll();
  }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && PRIMARY && S.run && S.run.phase === 'running') advance(); });
  // Browser: keep two tabs (e.g. ?view=pop) in sync.
  if (!isNative) window.addEventListener('storage', (e) => { if (e.key === STORE && e.newValue) { try { external(JSON.parse(e.newValue)); } catch (err) {} } });
})();
