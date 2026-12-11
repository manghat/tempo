// Editor key checks: docs/OUTLINE.md "Interactions" and docs/handoff/08-editor.md. Runs against the real app loaded with ?test.
// A page is written with "|" where the caret is (and "^" for the other end of a selection); after the keys, the page
// text and the caret are compared the same way. Indentation is written as two spaces per level, as the page stores it.
(() => {
  const results = [];
  const frame = document.getElementById('app');
  frame.addEventListener('load', async () => {
    const W = frame.contentWindow, T = W.TempoTest, D = W.document;
    if (!T) return done([{ name: 'app exposes TempoTest with ?test', ok: false, detail: 'missing' }]);
    // Boot puts the caret at the end of the page 100ms in; let that happen before the first test places its own.
    await new Promise((r) => W.setTimeout(r, 250));
    const S = T.state(); let n = 0;
    const tick = () => new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; W.setTimeout(r, 0); } }; W.requestAnimationFrame(go); W.setTimeout(go, 50); });
    const editor = () => T.editors.find((e) => e.ta.offsetParent !== null);
    // Page text with a "|" caret → { text, line, col } in page terms.
    const parse = (s) => {
      const t = s.replace(/[|^]/g, ''), lines = s.split('\n');
      const find = (ch) => { for (let i = 0; i < lines.length; i++) { const c = lines[i].replace(ch === '|' ? /\^/g : /\|/g, '').indexOf(ch); if (c >= 0) return [i, c]; } return null; };
      return { text: t, caret: find('|'), other: find('^') };
    };
    // The editor's view value and selection → page text with "|" (view tabs become the page's two spaces per level).
    const show = (d, ed) => {
      const m = ed.model(), v = m.value.split('\n'), pos = (p) => { let k = 0, s = 0; while (k < v.length - 1 && s + v[k].length + 1 <= p) { s += v[k].length + 1; k++; } return [k, p - s]; };
      const [k, c] = pos(m.back ? m.start : m.end);
      const tabs = (v[k].match(/^\t*/) || [''])[0].length;
      return { text: d.text, line: ed.view.vis[k] != null ? ed.view.vis[k] : 0, col: c < tabs ? c : c - tabs + (d.text.split('\n')[ed.view.vis[k] || 0].match(/^ */)[0].length), sel: m.start !== m.end };
    };
    async function setup(kind, s, extra = {}) {
      const p = parse(s);
      const d = Object.assign({ id: 'ed' + n++, kind, name: 'Keys ' + n, text: p.text, progress: {}, folded: {}, zoom: null, created: 0, updated: 0, file: null, meta: [] }, extra);
      S.docs.push(d); T.select(d.id); await tick();
      const ed = editor(); ed.refresh(); ed.ta.focus();
      const lineStart = (k) => { const v = ed.model().value.split('\n'); let s0 = 0; for (let i = 0; i < k; i++) s0 += v[i].length + 1; return s0; };
      const at = ([f, col]) => { const k = ed.view.vis.indexOf(f), raw = d.text.split('\n')[f], lead = raw.match(/^ */)[0].length, vt = ed.model().value.split('\n')[k].match(/^\t*/)[0].length; return lineStart(k) + vt + (col - lead); };
      if (p.caret) { const a = at(p.caret); ed.select(p.other ? at(p.other) : a, a); }
      await tick();
      return { d, ed };
    }
    const KEYS = { Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Delete', Home: 'Home', End: 'End', Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight', Esc: 'Escape' };
    // "⌘⇧Enter", "⌥⇧Down", "a" (a typed character), "Backspace"…
    async function press(ed, combo) {
      const meta = combo.includes('⌘'), shift = combo.includes('⇧'), alt = combo.includes('⌥'), name = combo.replace(/[⌘⇧⌥]/g, '');
      const key = KEYS[name] || name, code = name === '.' ? 'Period' : name.length === 1 ? 'Key' + name.toUpperCase() : key;
      const ev = new W.KeyboardEvent('keydown', { key, code, metaKey: meta, shiftKey: shift, altKey: alt, bubbles: true, cancelable: true });
      const go = ed.ta.dispatchEvent(ev);
      if (go && !meta) {
        const type = key.length === 1 ? 'insertText' : key === 'Enter' ? 'insertParagraph' : key === 'Backspace' ? 'deleteContentBackward' : key === 'Delete' ? 'deleteContentForward' : null;
        if (type) ed.ta.dispatchEvent(new W.InputEvent('beforeinput', { inputType: type, data: type === 'insertText' ? key : null, bubbles: true, cancelable: true }));
      }
      await tick();
    }
    const typeText = async (ed, s) => { for (const ch of s) await press(ed, ch); };
    async function check(name, kind, before, keys, after, opts = {}) {
      try {
        const { d, ed } = await setup(kind, before, opts.doc);
        for (const k of keys) { if (typeof k === 'function') await k(ed, d); else if (k.startsWith('type:')) await typeText(ed, k.slice(5)); else await press(ed, k); }
        const want = parse(after), got = show(d, ed), fails = [];
        if (got.text !== want.text) fails.push(`text:\n${JSON.stringify(got.text)}\nwant\n${JSON.stringify(want.text)}`);
        if (want.caret && (got.line !== want.caret[0] || got.col !== want.caret[1])) fails.push(`caret at line ${got.line} col ${got.col}, want line ${want.caret[0]} col ${want.caret[1]}`);
        if (opts.also) { const x = opts.also(d, ed, D); if (x) fails.push(x); }
        results.push({ name, ok: !fails.length, detail: fails.join('\n') });
      } catch (e) { results.push({ name, ok: false, detail: String(e && e.stack || e) }); }
    }

    // ─── Typing and Enter ───
    await check('typing inserts at the caret', 'project', 'Launch - 2\n  Wri|te copy', ['type:xy'], 'Launch - 2\n  Wrixy|te copy');
    await check('Enter mid-line splits and keeps the depth', 'project', 'Launch\n  Write| copy - 2', ['Enter'], 'Launch\n  Write\n  |copy - 2');
    await check('Enter at the very start inserts a line above and keeps the caret on the text', 'project', 'Launch\n  |Copy - 2', ['Enter'], 'Launch\n  \n  |Copy - 2');
    await check('Enter at the end of an open parent makes its first child', 'project', 'Launch|\n  Copy - 2', ['Enter'], 'Launch\n  |\n  Copy - 2');
    await check('Enter on an empty indented line steps it out', 'project', 'Launch\n  Copy - 2\n  |', ['Enter'], 'Launch\n  Copy - 2\n|');
    // ─── Backspace and Delete ───
    await check('Backspace at the start of an indented line joins the line above straight away (Dynalist)', 'project', 'A\n  |B', ['Backspace'], 'A|B');
    await check('Backspace at the left edge joins the line above', 'project', 'A\n|B', ['Backspace'], 'A|B');
    await check('Backspace on an empty line removes it and lands at the end of the line above', 'project', 'One - 1\n  two\n  |\nThree - 1', ['Backspace'], 'One - 1\n  two|\nThree - 1');
    await check('Backspace inside the text deletes one character', 'project', 'Wri|te', ['Backspace'], 'Wr|te');
    await check('Delete at the end of a line joins the next (its indentation goes)', 'project', 'A|\n  b', ['Delete'], 'A|b');
    await check('Backspace with a selection across lines deletes it', 'project', 'Al^pha\nBe|ta', ['Backspace'], 'Al|ta');
    // ─── Home / ⌘← ───
    await check('⌘← goes to where the text starts, not before the indentation', 'project', 'A\n    deep no|te', ['⌘Left'], 'A\n    |deep note');
    await check('⌘← on a checked line goes after the ✓, then before it', 'project', '✓ Outli|ne - 2', ['⌘Left'], '✓ |Outline - 2');
    await check('⌘← twice on a checked line goes before the ✓', 'project', '✓ Outli|ne - 2', ['⌘Left', '⌘Left'], '|✓ Outline - 2');
    await check('Home does what ⌘← does', 'project', 'A\n  b|c', ['Home'], 'A\n  |bc');
    await check('⇧⌘← selects to the start of the text', 'project', 'A\n  bc|d', ['⌘⇧Left'], 'A\n  |bcd', { also: (d, ed) => (ed.model().start === ed.model().end ? 'expected a selection' : '') });
    // ─── Tab ───
    await check('Tab after a name types " - "', 'project', 'Research|', ['Tab'], 'Research - |');
    await check('Tab again straight away indents instead', 'project', 'A - 1\nResearch|', ['Tab', 'Tab'], 'A - 1\n  Research|');
    await check('⌥Tab always indents', 'project', 'A - 1\nRese|arch', ['⌥Tab'], 'A - 1\n  Rese|arch');
    await check('⇧Tab outdents the line and its children', 'project', 'A\n  B|\n    c - 1', ['⇧Tab'], 'A\nB|\n  c - 1');
    await check('Tab on a selection indents every line', 'project', 'A - 1\nB^ - 1\nC| - 1', ['⌥Tab'], 'A - 1\n  B - 1\n  C| - 1');
    // ─── Moving, checking, zoom ───
    await check('⌥⇧↓ moves the line with its children and keeps the caret on the same character', 'project', 'A|a - 1\n  x\nB - 1', ['⌥⇧Down'], 'B - 1\nA|a - 1\n  x');
    await check('⌥⇧↑ moves it back', 'project', 'B - 1\nA|a - 1\n  x', ['⌥⇧Up'], 'A|a - 1\n  x\nB - 1');
    await check('⌘⇧↵ checks a line off', 'project', 'Wri|te - 2', ['⌘⇧Enter'], '✓ Wri|te - 2');
    await check('⌘⇧↵ again unchecks it', 'project', '✓ Wri|te - 2', ['⌘⇧Enter'], 'Wri|te - 2');
    await check('⌘. zooms into the line, ⌘[ (Back) returns to the page, caret where it was', 'project', 'Launch|\n  Copy - 2', ['⌘.', async (ed, d) => { if (d.zoom !== 'launch') throw new Error('not zoomed: ' + d.zoom); }, '⌘['], 'Launch|\n  Copy - 2', { also: (d) => (d.zoom ? 'still zoomed' : '') });
    await check('⌘⇧. goes up a level, to the line you were in', 'project', 'Launch|\n  Copy - 2', ['⌘.', '⌘⇧.'], 'Launch|\n  Copy - 2', { also: (d) => (d.zoom ? 'still zoomed' : '') });
    // ─── Undo ───
    await check('⌘Z undoes a run of typing in one step', 'project', 'Wri|te', ['type:abc', '⌘z'], 'Wri|te');
    await check('⌘Z after Tab then ⇧Tab undoes only the ⇧Tab', 'project', 'A - 1\nB| - 1', ['⌥Tab', '⇧Tab', '⌘z'], 'A - 1\n  B| - 1');
    await check('⌘⇧Z redoes', 'project', 'A - 1\nB| - 1', ['⌥Tab', '⌘z', '⌘⇧z'], 'A - 1\n  B| - 1');
    await check('⌘Z undoes Enter', 'project', 'Wri|te', ['Enter', '⌘z'], 'Wri|te');
    // ─── Folded and zoomed ───
    await check('Typing on a folded parent keeps its hidden children', 'project', 'Launch|\n  Copy - 2\nOther - 1', ['type:!'], 'Launch!|\n  Copy - 2\nOther - 1', { doc: { folded: { launch: true } } });
    await check('Backspace joining onto a folded parent keeps its children under it', 'project', 'Launch\n  Copy - 2\n|now', ['Backspace'], 'Launch|now\n  Copy - 2', { doc: { folded: { launch: true } } });
    await check('Editing a zoomed branch keeps the page around it', 'project', 'Before - 1\nLaunch\n  Co|py - 2\nAfter - 1', ['type:x'], 'Before - 1\nLaunch\n  Cox|py - 2\nAfter - 1', { doc: { zoom: 'launch' } });
    // ─── Hide done (⇧⌘H): done lines leave the view like a fold, and editing around them never loses them ───
    S.settings.hideDone = true;
    const shownLines = (n, extra) => (d, ed) => (ed.view.vis.length !== n ? `view shows ${ed.view.vis.length} lines, want ${n}` : extra ? extra(d, ed) : '');
    await check('Hide done leaves checked lines out of the view', 'project', 'A - 1|\n✓ B - 1\n  note\nC - 1', [], 'A - 1|\n✓ B - 1\n  note\nC - 1', { also: shownLines(2, (d, ed) => {
      const bar = ed.ta.closest('.ledger').nextElementSibling; return bar && bar.classList.contains('on') && /1 done/.test(bar.textContent) ? '' : 'no "1 done, hidden" under the page';
    }) });
    await check('Typing on the line above a hidden done line keeps it', 'project', 'A - 1|\n✓ B - 1\nC - 1', ['type:x'], 'A - 1x|\n✓ B - 1\nC - 1', { also: shownLines(2) });
    await check('Enter above a hidden done line puts the new line after it (it rides with the line above, as a fold does)', 'project', 'A - 1|\n✓ B - 1\nC - 1', ['Enter', 'type:n'], 'A - 1\n✓ B - 1\nn|\nC - 1', { also: shownLines(3) });
    await check('Enter on a parent whose steps are all done and hidden makes a step', 'project', 'Launch - 3|\n  ✓ Copy - 1\nOther - 1', ['Enter', 'type:n'], 'Launch - 3\n  ✓ Copy - 1\n  n|\nOther - 1');
    await check('A done first line in a zoom stays put when you type', 'project', 'Launch\n  ✓ a - 1\n  b| - 1\nAfter - 1', ['type:x'], 'Launch\n  ✓ a - 1\n  bx| - 1\nAfter - 1', { doc: { zoom: 'launch' }, also: shownLines(1) });
    await check('A page where everything is done shows everything', 'project', '✓ A - 1|\n✓ B - 1', [], '✓ A - 1|\n✓ B - 1', { also: shownLines(2) });
    await check('A line just checked off stays for a moment, then goes', 'project', 'A - 1\nB| - 1\nC - 1', ['⌘⇧Enter', async (ed) => {
      if (ed.view.vis.length !== 3) throw new Error('hidden straight away');
      await new Promise((r) => W.setTimeout(r, 2100)); await tick();
      if (ed.view.vis.length !== 2) throw new Error('still shown after the moment');
    }], 'A - 1\n✓ B - 1\nC - 1');
    S.settings.hideDone = false;
    // ─── Clipboard ───
    await check('Copy gives the page’s two-space indentation', 'project', '^A\n  b\n    c|', [async (ed) => {
      const dt = new W.DataTransfer(), ev = new W.ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true });
      ed.ta.dispatchEvent(ev); if (dt.getData('text/plain') !== 'A\n  b\n    c') throw new Error('copied ' + JSON.stringify(dt.getData('text/plain')));
    }], 'A\n  b\n    c|');
    await check('Paste keeps pasted indentation as structure', 'project', 'A\n|', [async (ed) => {
      const dt = new W.DataTransfer(); dt.setData('text/plain', '  b\n    c');
      ed.ta.dispatchEvent(new W.ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); await tick();
    }], 'A\n  b\n    c|');
    // ─── Links ───
    await check('A link shows as its label while the caret is elsewhere', 'project', 'Read [[Launch]] first|', [], 'Read [[Launch]] first|', { also: (d, ed) => { const t = ed.ta.children[0].innerText; return t === 'Read Launch first' ? '' : 'shown as ' + JSON.stringify(t); } });
    await check('Its brackets show while the caret is in it', 'project', 'Read [[Lau|nch]] first', [], 'Read [[Lau|nch]] first', { also: (d, ed) => { const t = ed.ta.children[0].innerText; return t === 'Read [[Launch]] first' ? '' : 'shown as ' + JSON.stringify(t); } });
    await check('A web link shows as its label', 'project', 'See [docs](https://example.com) now|', [], 'See [docs](https://example.com) now|', { also: (d, ed) => { const t = ed.ta.children[0].innerText; return t === 'See docs now' ? '' : 'shown as ' + JSON.stringify(t); } });
    // ─── Layout ───
    await check('A wrapped line hangs under its own text', 'project', 'Parent\n    a long note that goes on and on and on and on and on and on and on and on and on and on and on and on and on|', [], 'Parent\n    a long note that goes on and on and on and on and on and on and on and on and on and on and on and on and on|', { also: (d, ed) => {
      ed.ta.style.width = '260px'; const el = ed.ta.children[1], r = D.createRange(); r.selectNodeContents(el);
      const rects = [...r.getClientRects()], tops = [...new Set(rects.map((x) => Math.round(x.top)))];
      const rows = tops.map((t) => Math.min(...rects.filter((x) => Math.round(x.top) === t).map((x) => x.left))), lefts = [...new Set(rows.map(Math.round))];
      const out = rows.length < 2 ? 'did not wrap' : lefts.length !== 1 ? 'rows start at ' + lefts.join(', ') : '';
      ed.ta.style.width = ''; return out;
    } });
    done(results);
  });
  function done(res) {
    window.__results = res;
    const ok = res.filter((r) => r.ok).length;
    document.getElementById('sum').textContent = `${ok} of ${res.length} pass`;
    document.getElementById('out').innerHTML = res.map((r) => `<tr><td class="${r.ok ? 'ok' : 'bad'}">${r.ok ? '✓' : '✗'}</td><td>${r.name}${r.detail ? `<br><code>${r.detail.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</code>` : ''}</td></tr>`).join('');
  }
})();
