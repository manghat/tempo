/* The outline-aware ledger for the prototype. Ported into web/app.js (makeLedger). */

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
  doc.zoom = key || null;
  if (key) delete (doc.folded || {})[key];
  viewChanged(doc);
}

const editors = [];
function makeLedger(host, getDoc, opts = {}) {
  if (!host) return null;
  host.classList.add('ledger');
  if (opts.compact) host.classList.add('compact');
  host.innerHTML = `<div class="lg-bands" aria-hidden="true"></div>
    <div class="lg-text"><div class="lg-mirror" aria-hidden="true"></div><div class="lg-gut"></div><span class="lg-meas" aria-hidden="true">0000000000</span><textarea spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Plan text"></textarea></div>
    <div class="lg-ans"></div>`;
  const crumbs = document.createElement('div'); crumbs.className = 'lg-zoom';
  host.parentNode.insertBefore(crumbs, host);
  const ta = host.querySelector('textarea'), mirror = host.querySelector('.lg-mirror'), gut = host.querySelector('.lg-gut');
  const ans = host.querySelector('.lg-ans'), bands = host.querySelector('.lg-bands'), meas = host.querySelector('.lg-meas');
  let lastMirror = '', lastAns = '', lastBands = '', lastGut = '', lastCrumbs = '', caret = -1, sig = '', pending = null;
  let prevDone = null; const glow = new Map();
  const doc = () => docById(ed.docId);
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
        at = { f, col: ta.selectionStart - lineStart(k) + ed.view.base };
      }
      ed.view = projectView(d); ed.lastFull = d.text;
      const v = ed.view.lines.join('\n');
      if (ta.value !== v) ta.value = v;
      if (at) placeCaret(at.f, at.col);
      sig = '';
    },
    focusEnd() { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); },
    focusLine(f, col) { ta.focus(); placeCaret(f, col == null ? Infinity : col); },
    layout() { paint(); },
  };
  const lineOf = (pos) => ta.value.slice(0, pos).split('\n').length - 1;
  const lineStart = (k) => { let i = 0; for (let n = 0; n < k; n++) i = ta.value.indexOf('\n', i) + 1; return i; };
  // Put the caret on page line f (or the nearest visible line above it), at a page column.
  function placeCaret(f, col) {
    const v = ed.view; if (v.empty) return ta.setSelectionRange(0, 0);
    let k = 0; v.vis.forEach((x, i) => { if (x <= f) k = i; });
    const s = lineStart(k), len = v.lines[k].length;
    const c = v.vis[k] === f ? Math.max(0, Math.min(len, col - v.base)) : len;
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
    const y = window.scrollY;
    ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight, mirror.scrollHeight) + 'px';
    if (window.scrollY !== y) window.scrollTo(0, y);
    layoutAnswers(d, L);
    renderCrumbs(d, L);
  }
  function layoutAnswers(d, L) {
    const v = ed.view, rows = ledgerRows(d), lines = mirror.children, folded = d.folded || {};
    const cw = meas.getBoundingClientRect().width / 10 || 8;
    let a = '', b = '', g = '';
    for (let k = 0; k < lines.length; k++) {
      const el = lines[k], f = v.empty ? -1 : v.vis[k], r = rows[f], top = el.offsetTop, l = L[f];
      if (r && r.html) a += `<div class="ans-row ${r.cls || ''} ${k === caret ? 'caret' : ''}" data-i="${k}" style="top:${top}px">${r.html}</div>`;
      if (r && r.band) b += `<div class="band ${r.band}" data-live="band" style="top:${top}px;height:${el.offsetHeight}px"></div>`;
      if (l && l.kids) {
        const x = Math.round(indentOf(v.lines[k]) * cw), shut = !!folded[l.key];
        g += `<button class="lg-bul ${shut ? 'shut' : ''}" data-k="${k}" style="top:${top}px;left:${x}px" title="${shut ? 'Unfold' : 'Fold'} · ⌘-click to zoom in" aria-label="${shut ? 'Unfold' : 'Fold'} ${esc(l.title || '')}"><i></i></button>`;
        if (!shut) {
          let m = k; while (m + 1 < v.vis.length && v.vis[m + 1] <= l.end) m++;
          if (m > k) { const y0 = top + el.offsetHeight, y1 = lines[m].offsetTop + lines[m].offsetHeight; g += `<span class="lg-guide" style="top:${y0}px;height:${y1 - y0}px;left:${x}px"></span>`; }
        }
      }
    }
    if (a !== lastAns) { ans.innerHTML = a; lastAns = a; }
    if (b !== lastBands) { bands.innerHTML = b; lastBands = b; }
    if (g !== lastGut) { gut.innerHTML = g; lastGut = g; }
    renderTick();
  }
  // Breadcrumbs and the zoomed branch's name, above the page.
  function renderCrumbs(d, L) {
    const v = ed.view; let h = '';
    if (v.root >= 0) {
      const root = L[v.root], chain = [];
      for (let a = root.parent; a >= 0; a = L[a].parent) chain.unshift(L[a]);
      const raw = d.text.split('\n')[v.root].trim();
      h = `<div class="zc-path"><button class="zc" data-zoom="" title="Whole page">${esc(docName(d))}</button>${chain.map((x) => `<span class="zc-sep">›</span><button class="zc" data-zoom="${esc(x.key)}">${esc(x.title)}</button>`).join('')}</div>
        <div class="zc-head"><button class="zc-out" data-zoom="${root.parent >= 0 ? esc(L[root.parent].key) : ''}" title="Zoom out  ⌘⇧." aria-label="Zoom out"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button><span class="zc-title">${hlLine(raw, d.kind)}</span><span class="zc-ans">${zoomSummary(d, L, v.root)}</span></div>`;
    }
    if (h !== lastCrumbs) { crumbs.innerHTML = h; lastCrumbs = h; }
    crumbs.classList.toggle('on', !!h);
  }
  function caretLine() { return lineOf(ta.selectionStart); }
  function markCaret() {
    const c = document.activeElement === ta ? caretLine() : -1;
    if (c === caret) return; caret = c;
    ans.querySelectorAll('.ans-row').forEach((el) => el.classList.toggle('caret', +el.dataset.i === caret));
    lastAns = ans.innerHTML;
  }

  // Typing: map the visible text back onto the full page.
  ta.addEventListener('input', () => {
    const d = doc(); if (!d) return;
    let full;
    if (pending) { full = pending.full; ed.view = pending.view; pending = null; }
    else { const m = mapEdit(ed.view, ta.value.split('\n')); full = m.full; ed.view = m.view; }
    ed.lastFull = full;
    onDocText(d, full);
    ed.lastFull = d.text;
    markCaret();
  });
  ['keyup', 'click', 'focus', 'blur'].forEach((ev) => ta.addEventListener(ev, markCaret));
  ta.addEventListener('blur', () => { setTimeout(() => { if (document.activeElement !== ta) { const d = doc(); if (d) { sig = ''; ed.refresh(); } } }, 0); });

  // ─── Structural edits: computed on the full page, applied through the textarea so ⌘Z still works ───
  function selLines() {
    const v = ta.value, a = lineOf(ta.selectionStart); let e = ta.selectionEnd;
    if (e > ta.selectionStart && v[e - 1] === '\n') e--;
    return [a, lineOf(e)];
  }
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
    const nv = projectView(d), nt = nv.lines.join('\n'), old = ta.value;
    let a = 0; while (a < old.length && a < nt.length && old[a] === nt[a]) a++;
    let b = 0; while (b < old.length - a && b < nt.length - a && old[old.length - 1 - b] === nt[nt.length - 1 - b]) b++;
    pending = { full, view: nv };
    ta.focus(); ta.setSelectionRange(a, old.length - b);
    const ins = nt.slice(a, nt.length - b);
    if (ins) insert(ins); else if (a < old.length - b) document.execCommand('delete');
    if (pending) { ta.value = nt; ta.dispatchEvent(new Event('input')); }
    const pos = (f, col) => { let k = 0; nv.vis.forEach((x, i) => { if (x <= f) k = i; }); let s = 0; for (let n = 0; n < k; n++) s += nv.lines[n].length + 1; return s + Math.max(0, Math.min(nv.lines[k].length, col - nv.base)); };
    const s0 = pos(sel.f0, sel.c0), s1 = sel.f1 == null ? s0 : pos(sel.f1, sel.c1);
    ta.setSelectionRange(s0, s1);
    markCaret();
  }
  const selFull = () => {
    const v = ed.view, a = lineOf(ta.selectionStart), b = lineOf(ta.selectionEnd);
    return { fa: v.vis[a], ca: ta.selectionStart - lineStart(a) + v.base, fb: v.vis[b], cb: ta.selectionEnd - lineStart(b) + v.base };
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
    const full = raws.join('\n'), cut = (f, c) => c + (shift.get(f) || 0) - (stripSep && f === v.vis[a] ? 0 : 0);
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
    if (!alt && st === en && !line.trim()) return insert('  ');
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
    if (st === en && !line.trim() && lead) { ta.setSelectionRange(ls, ls + lead.length); return insert(dedent(lead, 2)); }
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
  function zoomIn() {
    const d = doc(), v = ed.view; if (!d || v.empty) return;
    const L = parseLines(d.text, d.kind), l = L[v.vis[lineOf(ta.selectionStart)]];
    if (!l || l.type === 'blank') return;
    setZoom(d, l.key); ed.focusEnd();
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
    if (e.key === 'Enter' && !mod && !e.altKey && !e.shiftKey) { e.preventDefault(); return enterKey(); }
  });
  // Bullets fold; ⌘-click zooms in. Breadcrumbs zoom out.
  gut.addEventListener('mousedown', (e) => { if (e.target.closest('.lg-bul')) e.preventDefault(); });
  gut.addEventListener('click', (e) => {
    const b = e.target.closest('.lg-bul'); if (!b) return;
    const d = doc(), L = parseLines(d.text, d.kind), l = L[ed.view.vis[+b.dataset.k]]; if (!l) return;
    if (e.metaKey || e.ctrlKey || e.altKey) setZoom(d, l.key); else toggleFold(d, l.key);
  });
  crumbs.addEventListener('click', (e) => {
    const z = e.target.closest('[data-zoom]'); if (!z) return;
    const d = doc(), from = ed.view.root;
    setZoom(d, z.dataset.zoom || null);
    if (from >= 0) ed.focusLine(from, Infinity);
  });
  ta.addEventListener('click', (e) => {
    if (!(e.metaKey || e.ctrlKey)) return;
    const u = urlAt(ta.value, ta.selectionStart); if (u) { e.preventDefault(); openURL(u); }
  });
  if (window.ResizeObserver) new ResizeObserver(() => { lastMirror = ''; paint(); }).observe(host);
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
