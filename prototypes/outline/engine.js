/* Outline engine for the prototype. The same code is ported into web/app.js (// Outline).
   Depends on: S.settings.pomo, taskMatch, BULLET_RE, BREAK_RE, isComment, isQuestion, cap. */

// ─── Outline ───
// Indentation is the structure: a line belongs to the nearest line above it that is indented less.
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
  return { root, base, from, to, vis, empty: !vis.length, lines: vis.length ? vis.map((i) => dedent(raws[i], base)) : [''], full: doc.text };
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
  if (om === nm) for (let j = 0; j < nm; j++) push([reindent(newLines[p + j], view.base), ...chunk(p + j).slice(1)]);
  else {
    const tails = []; for (let j = 0; j < om; j++) tails.push(...chunk(p + j).slice(1));
    for (let j = 0; j < nm; j++) push([reindent(newLines[p + j], view.base)]);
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
  const cut = rg[2] != null ? L[rg[2]].depth + 1 : 0, last = new Map();
  leaves.forEach((l) => { for (let a = l.parent; a >= 0 && (rg[2] == null || a > rg[2]); a = L[a].parent) last.set(a, l.line); });
  return leaves.map(({ key, title, note, mins, isBreak, line, path, parent }) => {
    const ends = []; for (let a = parent; a >= 0 && (rg[2] == null || a > rg[2]); a = L[a].parent) if (last.get(a) === line) ends.unshift(L[a].title);
    return { key, title, note, mins, isBreak, line, path: path.slice(cut), ends };
  });
}
