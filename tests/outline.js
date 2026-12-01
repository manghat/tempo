// Roll-up checks for docs/OUTLINE.md "Roll-up, case by case". Runs against the real app loaded with ?test.
(() => {
  const results = [];
  const frame = document.getElementById('app');
  const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  frame.addEventListener('load', () => {
    const W = frame.contentWindow, T = W.TempoTest;
    if (!T) { done([{ name: 'app exposes TempoTest with ?test', ok: false, detail: 'missing' }]); return; }
    const S = T.state();
    S.settings.pomo = 25; S.settings.short = 5; S.settings.long = 15; S.settings.longEvery = 4;
    let n = 0;
    const doc = (kind, text, progress = {}, extra = {}) => Object.assign({ id: 'test' + n++, kind, name: 'Test', text, progress, folded: {}, zoom: null, created: 0, updated: 0 }, extra);
    const L = (d) => T.parseLines(d.text, d.kind);
    const lineOf = (d, title) => {
      const i = L(d).findIndex((l) => l.type !== 'blank' && (l.name === title.toLowerCase() || (l.title || '').toLowerCase() === title.toLowerCase()));
      if (i < 0) throw new Error('no line ' + title);
      return i;
    };
    const node = (d, title) => T.rollup(d, L(d)).get(title == null ? -1 : lineOf(d, title));
    const row = (d, title) => strip((T.ledgerRows(d)[lineOf(d, title)] || {}).html);
    const rowRaw = (d, title) => T.ledgerRows(d)[lineOf(d, title)] || {};
    const q = (d, title) => strip((T.ledgerRows(d)[lineOf(d, title)] || {}).html);

    const check = (name, fn) => {
      try {
        const fails = [];
        const eq = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };
        const has = (what, got, want) => { if (!String(got).includes(want)) fails.push(`${what}: ${JSON.stringify(got)} should contain ${JSON.stringify(want)}`); };
        const not = (what, got, want) => { if (String(got).includes(want)) fails.push(`${what}: ${JSON.stringify(got)} should not contain ${JSON.stringify(want)}`); };
        fn({ eq, has, not });
        results.push({ name, ok: !fails.length, detail: fails.join('\n') });
      } catch (e) { results.push({ name, ok: false, detail: String(e && e.stack || e) }); }
    };

    S.run = null;

    // ─── Project: how numbers add up ───
    check('project · parent without a number adds up its steps', ({ eq, has }) => {
      const d = doc('project', 'Launch\n  Copy - 2\n  Build - 3');
      const g = node(d, 'Launch'); eq('size', g.size, 5); eq('gap', g.gap, 0); eq('over', g.over, 0);
      eq('page', node(d).size, 5); has('row', row(d, 'Launch'), '0/5');
      eq('no estimate mark', T.budgetMarks(d, L(d))[0], undefined);
    });
    check('project · parent number equal to its steps', ({ eq, not }) => {
      const d = doc('project', 'Launch - 5\n  Copy - 2\n  Build - 3');
      const g = node(d, 'Launch'); eq('size', g.size, 5); eq('gap', g.gap, 0); eq('over', g.over, 0);
      not('row', row(d, 'Launch'), 'over'); not('row', row(d, 'Launch'), 'unplanned');
      eq('estimate mark', T.budgetMarks(d, L(d))[0], 'est');
    });
    check('project · parent number more than its steps: counts its own number, the rest is unplanned', ({ eq, has }) => {
      const d = doc('project', 'Marketing plan - 2\n  pricing strategy - 1');
      const g = node(d, 'Marketing plan'); eq('size', g.size, 2); eq('gap', g.gap, 1); eq('open', g.open > 0, true);
      eq('page', node(d).size, 2);
      has('row', row(d, 'Marketing plan'), '1 unplanned'); has('row', row(d, 'Marketing plan'), '0/2');
      has('row is clickable', rowRaw(d, 'Marketing plan').html, 'data-end="1"');
    });
    check('project · parent number less than its steps: counts its steps, gold "over"', ({ eq, has }) => {
      const d = doc('project', 'functionality - 1\n  a - 1\n  b - 2\n  c - 2');
      const g = node(d, 'functionality'); eq('size', g.size, 5); eq('over', g.over, 4); eq('gap', g.gap, 0);
      has('row', row(d, 'functionality'), '4 over'); has('row', row(d, 'functionality'), '0/5');
      has('row gold', rowRaw(d, 'functionality').html, 'a-over');
      eq('estimate mark', T.budgetMarks(d, L(d))[0], 'over');
      has('text number marked', T.hlLine('functionality - 1', 'project', 'over'), 'hl-est over');
    });
    check('project · parent number with only notes under it is a step', ({ eq, has }) => {
      const d = doc('project', 'ui/ux polish - 2\n  cmd + / - for zoom');
      eq('type', L(d)[0].type, 'task'); eq('page', node(d).size, 2); has('row has dots', rowRaw(d, 'ui/ux polish').html, 'class="dot');
    });
    check('project · mix of numbered and un-numbered children', ({ eq }) => {
      const d = doc('project', 'Launch - 6\n  Copy - 2\n  Build\n    api - 2\n  ideas for later');
      eq('Build (no number) adds up', node(d, 'Build').size, 2);
      const g = node(d, 'Launch'); eq('Launch kids', g.kids, 4); eq('Launch gap', g.gap, 2); eq('Launch size', g.size, 6);
      eq('note has no size', node(d, 'ideas for later'), undefined); eq('page', node(d).size, 6);
    });
    check('project · deep nesting, numbers on some middle levels', ({ eq }) => {
      const d = doc('project', 'A - 10\n  B\n    C - 6\n      D\n        e - 1\n        f - 2');
      eq('D', node(d, 'D').size, 3); eq('C size', node(d, 'C').size, 6); eq('C gap', node(d, 'C').gap, 3);
      eq('B', node(d, 'B').size, 6); eq('A size', node(d, 'A').size, 10); eq('A gap', node(d, 'A').gap, 4);
      eq('A unplanned in all', node(d, 'A').gaps, 7); eq('page', node(d).size, 10);
      eq('left', T.projectStats(d).left, 10); eq('gap', T.projectStats(d).gap, 7);
    });
    check('project · pomodoros logged before a line got children still count', ({ eq }) => {
      const d = doc('project', 'Research - 3\n  read - 1\n  summarize - 1', { research: 2 });
      const g = node(d, 'Research'); eq('kids = logged + steps', g.kids, 4); eq('size', g.size, 4); eq('over', g.over, 1); eq('counted', g.counted, 2);
      const d2 = doc('project', 'Research - 3\n  summarize - 1', { research: 2 });
      const g2 = node(d2, 'Research'); eq('size', g2.size, 3); eq('over', g2.over, 0); eq('gap', g2.gap, 0); eq('counted', g2.counted, 2);
    });
    check('project · progress on a child of a checked parent', ({ eq, has }) => {
      const d = doc('project', '✓ A\n  b - 2\n  c - 2', { 'a › b': 1 });
      const g = node(d, 'A'); eq('done', g.open, 0); eq('counted (checked counts in full)', g.counted, 4); eq('logged', g.logged, 1);
      has('row', row(d, 'A'), '✓'); has('row', row(d, 'A'), '1/4'); has('child row', row(d, 'b'), '1/2 ✓');
      eq('left', T.projectStats(d).left, 0);
    });
    check('project · checking a parent (with unplanned) closes it', ({ eq }) => {
      const d = doc('project', 'A - 3\n  b - 1\n  c - 1');
      const m = T.toggleChecks(d.text, 'project', [0]); eq('text', m.text, '✓ A - 3\n  b - 1\n  c - 1');
      const d2 = doc('project', m.text); const g = node(d2, 'A'); eq('open', g.open, 0); eq('counted', g.counted, 3); eq('size', g.size, 3);
      eq('in done branches', T.doneBranches(d2).has('a'), true);
    });
    check('project · unchecking one child of a checked parent moves the check down', ({ eq }) => {
      const m = T.toggleChecks('✓ A\n  b - 1\n  c\n    d - 1\n    e - 1', 'project', [3]);
      eq('text', m.text, 'A\n  ✓ b - 1\n  c\n    d - 1\n    ✓ e - 1');
      const m2 = T.toggleChecks('A\n  ✓ b - 1', 'project', [1]); eq('own check toggles off', m2.text, 'A\n  b - 1');
      const m3 = T.toggleChecks('✓ A\n  b - 1\n  c - 1', 'project', [0, 1, 2]); eq('selecting parent and children unchecks all', m3.text, 'A\n  b - 1\n  c - 1');
    });
    check('project · all steps done, parent not checked: done unless part is unplanned', ({ eq, has }) => {
      const prog = { 'a › b': 1, 'a › c': 1 };
      const d = doc('project', 'A\n  b - 1\n  c - 1', prog);
      eq('done', node(d, 'A').open, 0); eq('done branch', T.doneBranches(d).has('a'), true);
      const d2 = doc('project', 'A - 3\n  b - 1\n  c - 1\n  ? next', prog);
      eq('open (1 unplanned)', node(d2, 'A').open, 1); eq('not a done branch', T.doneBranches(d2).has('a'), false);
      has('row', row(d2, 'A'), '1 unplanned'); has('? next under it', q(d2, '? next'), 'no step planned yet');
      has('dock', strip(T.dockHTML(d2, false)), 'Add a step to start'); eq('left', T.projectStats(d2).left, 1);
    });
    check('project · comments, questions and blank lines inside a branch', ({ eq, has }) => {
      const d = doc('project', 'A - 4\n  b - 1\n\n  # later\n  ? left\n  c - 1');
      eq('A kids', node(d, 'A').kids, 2); eq('A size', node(d, 'A').size, 4); eq('A end', L(d)[0].end, 5);
      has('question answers for its branch', q(d, '? left'), '4 pomodoros (2 unplanned)');
    });
    check('project · folded parent shows the same total', ({ eq }) => {
      const d = doc('project', 'A - 1\n  b - 2\n  c - 1');
      const open = row(d, 'A'); d.folded = { a: true }; eq('row', row(d, 'A'), open);
    });

    // The owner's page (docs/handoff/04-outline.md).
    const OWNER = 'Development - 2\n  functionality - 1\n    testing nesting and roll up - 1\n    # roll up already does not work as intended\n    updates - 2\n    ui/ux polish - 2\n      cmd + / - for zoom\nWebsite - 1\nMarketing plan - 2\n  pricing strategy - 1';
    const OPROG = { 'development › functionality › ui/ux polish': 1 };
    check("owner's page · rows, page total, dock, sidebar and questions agree", ({ eq, has }) => {
      const d = doc('project', OWNER + '\n\n? done\n? left', OPROG, { id: 'owner' });
      has('Development', row(d, 'Development'), '3 over'); has('Development', row(d, 'Development'), '1/5');
      has('functionality', row(d, 'functionality'), '4 over'); has('functionality', row(d, 'functionality'), '1/5');
      has('Website', row(d, 'Website'), '0/1');
      has('Marketing plan', row(d, 'Marketing plan'), '1 unplanned'); has('Marketing plan', row(d, 'Marketing plan'), '0/2');
      eq('page = 5 + 1 + 2', node(d).size, 8); eq('counted', node(d).counted, 1);
      has('? done', q(d, '? done'), '1 of 8'); has('? left', q(d, '? left'), '7 pomodoros (1 unplanned)');
      has('dock', strip(T.dockHTML(d, false)), '1 / 8');
      S.docs = [d]; S.current = d.id; T.renderAll();
      has('sidebar', frame.contentDocument.querySelector('.side-sub').textContent, '1 of 8 pomodoros');
      const marks = T.budgetMarks(d, L(d)); eq('Development estimate', marks[0], 'over'); eq('Marketing estimate', marks[8], 'est');
    });
    check("owner's page · zoom headings", ({ eq, has }) => {
      const d = doc('project', OWNER, OPROG), Ld = L(d);
      has('functionality', strip(T.zoomSummary(d, Ld, lineOf(d, 'functionality'))), '1 / 5 pomodoros · 4 over');
      has('Marketing plan', strip(T.zoomSummary(d, Ld, lineOf(d, 'Marketing plan'))), '0 / 2 pomodoros · 1 unplanned');
      has('a step', strip(T.zoomSummary(d, Ld, lineOf(d, 'ui/ux polish'))), '1 / 2 pomodoros');
      const d2 = doc('project', 'Ideas\n  # something');
      eq('parent with no steps yet', strip(T.zoomSummary(d2, L(d2), 0)), 'no steps yet');
      d.zoom = 'marketing plan'; has('dock zoomed', strip(T.dockHTML(d, false)), '0 / 2');
      eq('stats zoomed', T.projectStats(d, 'marketing plan').left, 2);
    });

    // ─── Plan ───
    check('plan · parent without a number adds up', ({ eq }) => {
      const d = doc('plan', 'Copy\n  Hero - 45\n  About - 30');
      eq('size', node(d, 'Copy').size, 75); eq('blocks', T.planSnapshot(d, null).length, 2); eq('total', T.planSchedule(d).total, 75);
    });
    check('plan · parent number equal: no extra block', ({ eq }) => {
      const d = doc('plan', 'Copy - 75\n  Hero - 45\n  About - 30');
      eq('blocks', T.planSnapshot(d, null).length, 2); eq('total', T.planSchedule(d).total, 75);
    });
    check('plan · parent number more than its steps: the rest runs as a block after them', ({ eq, has }) => {
      const d = doc('plan', 'Deep work - 3h\n  Draft intro - 45\nEmail - 20');
      const g = node(d, 'Deep work'); eq('size', g.size, 180); eq('gap', g.gap, 135); eq('mins', g.mins, 180);
      const items = T.planSnapshot(d, null);
      eq('order', items.map((x) => x.title), ['Draft intro', 'Deep work', 'Email']);
      eq('rest block', [items[1].rest, items[1].mins, items[1].key, items[1].line], [true, 135, 'deep work › …', 0.5]);
      eq('total', T.planSchedule(d).total, 200);
      has('row', row(d, 'Deep work'), '2h 15m unplanned'); has('row', row(d, 'Deep work'), '3h');
      has('dock', strip(T.dockHTML(d, false)), '3h 20m');
      S.docs = [d]; S.current = d.id; T.renderAll();
      has('sidebar', frame.contentDocument.querySelector('.side-sub').textContent, '3h 20m · 3 blocks');
      // Email starts after the whole 3h, not after 45m.
      const P = T.planSchedule(d), deep = P.at.get(1), email = P.at.get(2);
      eq('Email starts 3h after the first block', Math.round((email - deep) / 60000), 180);
    });
    check('plan · parent number less than its steps: gold "over", the steps run', ({ eq, has }) => {
      const d = doc('plan', 'Copy - 1h\n  Hero - 45\n  About - 30');
      eq('over', node(d, 'Copy').over, 15); eq('blocks', T.planSnapshot(d, null).length, 2);
      has('row', row(d, 'Copy'), '15m over'); has('row', row(d, 'Copy'), '1h 15m');
    });
    check('plan · breaks nested in a branch count toward it, not toward focus', ({ eq, has }) => {
      const d = doc('plan', 'Afternoon - 1h\n  Hero - 30\n  coffee break - 10\n  About - 30\n  ? breaks\n  ? focus');
      eq('over', node(d, 'Afternoon').over, 10);
      has('? breaks', q(d, '? breaks'), '10m of breaks'); has('? focus', q(d, '? focus'), '1h of focus');
    });
    check('plan · a branch with only breaks', ({ eq, has }) => {
      const d = doc('plan', 'Recharge\n  walk - 20\n  coffee - 10\n? focus');
      eq('total', T.planSchedule(d).total, 30); eq('focus', T.planSchedule(d).focus, 0); has('? focus', q(d, '? focus'), '0m of focus');
    });
    check('plan · checked steps count toward the estimate but don\'t run', ({ eq }) => {
      const d = doc('plan', 'Deep - 60\n  ✓ a - 20\n  b - 20');
      eq('gap', node(d, 'Deep').gap, 20);
      eq('blocks', T.planSnapshot(d, null).map((x) => [x.title, x.mins]), [['B', 20], ['Deep', 20]]);
      const d2 = doc('plan', '✓ Deep - 60\n  a - 20'); eq('checked parent runs nothing', T.planSnapshot(d2, null).length, 0);
    });
    check('plan · nested unplanned time: inner branch first, order and endings', ({ eq }) => {
      const d = doc('plan', 'A - 2h\n  B - 1h\n    c - 30\n  d - 20');
      eq('A gap', node(d, 'A').gap, 40); eq('B gap', node(d, 'B').gap, 30);
      const items = T.planSnapshot(d, null);
      eq('order', items.map((x) => [x.title, x.mins, !!x.rest]), [['C', 30, false], ['B', 30, true], ['D', 20, false], ['A', 40, true]]);
      eq('ends', items.map((x) => x.ends), [[], ['B'], [], ['A']]);
      const z = T.planSnapshot(d, 'a');
      eq('zoomed into A: runs its unplanned time too', z.map((x) => x.title), ['C', 'B', 'D', 'A']);
      eq('zoomed: path keeps the branch name', z[0].path, ['A', 'B']);
      eq('zoomed into a step: just that step', T.planSnapshot(d, 'a › b › c').map((x) => x.title), ['C']);
    });
    check('plan · unplanned time running shows on the branch line', ({ eq, has }) => {
      const d = doc('plan', 'Deep work - 1h\n  Draft - 20\nEmail - 10', {}, { id: 'live' });
      const items = T.planSnapshot(d, null), now = Date.now();
      S.docs = [d]; S.current = d.id;
      S.run = { docId: d.id, kind: 'plan', phase: 'running', items, index: 1, curKey: items[1].key, scope: null, log: [], segStart: now - 60000, pausedAt: null, extra: 0, startedAt: now - 1260000 };
      const r = rowRaw(d, 'Deep work'); has('live clock', r.html, 'data-live="clock"'); eq('band', r.band, 'now');
      eq('branch line is "now"', T.lineMarks(d)[0], 'ln-now'); eq('step passed', T.lineMarks(d)[1], 'ln-done');
      S.run = null;
    });
    check('plan · ? finish and the dock agree', ({ eq }) => {
      const d = doc('plan', 'Deep work - 3h\n  Draft intro - 45\nEmail - 20\n? finish');
      const ans = q(d, '? finish').replace('if you start now, ', ''), dock = strip(T.dockHTML(d, false));
      eq('dock mentions the same time', dock.includes(ans), true);
    });
    check('plan · renaming a branch keeps the running unplanned block', ({ eq }) => {
      const d = doc('plan', 'Deep work - 1h\n  Draft - 20', {}, { id: 'ren' });
      const items = T.planSnapshot(d, null), now = Date.now();
      S.docs = [d];
      S.run = { docId: d.id, kind: 'plan', phase: 'running', items, index: 1, curKey: items[1].key, scope: null, log: [], segStart: now, pausedAt: null, extra: 0, startedAt: now };
      T.carryKeys(d, d.text, 'Deep focus - 1h\n  Draft - 20');
      eq('curKey', S.run.curKey, 'deep focus › …'); eq('item', S.run.items[1].key, 'deep focus › …');
      S.run = null;
    });

    // ─── Moving lines across parents (⌥⇧↑ / ⌥⇧↓) ───
    const mv = (text, title, dir, lo, hi) => {
      const Lx = T.parseLines(text, 'project'), f = Lx.findIndex((l) => l.name === title);
      const m = T.moveBlock(text, 'project', f, dir, lo == null ? 0 : lo, hi == null ? Lx.length - 1 : hi);
      return m ? m.text : null;
    };
    check('move · past a sibling (unchanged)', ({ eq }) => {
      eq('up', mv('A\n  b\n  c', 'c', -1), 'A\n  c\n  b');
      eq('down with children', mv('A\n  b\n    b1\n  c', 'b', 1), 'A\n  c\n  b\n    b1');
    });
    check('move · first child up: into the end of the branch above', ({ eq }) => {
      eq('joins Q', mv('Q\n  y\nP\n  x\n  z', 'x', -1), 'Q\n  y\n  x\nP\n  z');
      eq('takes Q\'s indent', mv('Q\n    y\nP\n  x', 'x', -1), 'Q\n    y\n    x\nP');
    });
    check('move · first child up with no branch above: out, above its parent', ({ eq }) => {
      eq('out', mv('Q - 1\nP\n  x - 1\n  z - 1', 'x', -1), 'Q - 1\nx - 1\nP\n  z - 1');
      eq('top of page', mv('P\n  x\n    x1', 'x', -1), 'x\n  x1\nP');
    });
    check('move · last child down: into the start of the next branch', ({ eq }) => {
      eq('joins Q', mv('P\n  z\n  x\nQ\n  y', 'x', 1), 'P\n  z\nQ\n  x\n  y');
      eq('with children', mv('P\n  x\n    x1\nQ\n  y', 'x', 1), 'P\nQ\n  x\n    x1\n  y');
    });
    check('move · last child down, next line is a plain step: out, below its parent (never makes a branch)', ({ eq }) => {
      eq('out', mv('P\n  z\n  x\nQ - 1', 'x', 1), 'P\n  z\nx\nQ - 1');
    });
    check('move · stays inside a zoomed branch', ({ eq }) => {
      eq('first child of the zoomed root', mv('P\n  x\n  y', 'x', -1, 1, 2), null);
      eq('last child of the zoomed root', mv('P\n  x\n  y', 'y', 1, 1, 2), null);
    });
    check('move · logged pomodoros follow the line', ({ eq }) => {
      const d = doc('project', 'Q - 1\nP\n  x - 1\n  z - 1', { 'p › x': 1 });
      const Lx = L(d), m = T.moveBlock(d.text, 'project', 2, -1, 0, Lx.length - 1);
      T.carryKeys(d, d.text, m.text, m.order.map((o, i) => [o, i]));
      eq('progress', d.progress, { x: 1 });
      const d2 = doc('project', 'P\n  z - 1\n  x - 2\nQ\n  y - 1', { 'p › x': 2 });
      const m2 = T.moveBlock(d2.text, 'project', 2, 1, 0, L(d2).length - 1);
      T.carryKeys(d2, d2.text, m2.text, m2.order.map((o, i) => [o, i]));
      eq('progress into Q', d2.progress, { 'q › x': 2 });
    });

    done(results);
  });

  function done(res) {
    const ok = res.filter((r) => r.ok).length;
    document.getElementById('sum').textContent = `${ok} of ${res.length} passed`;
    document.getElementById('out').innerHTML = res.map((r) => `<tr><td class="${r.ok ? 'ok' : 'bad'}">${r.ok ? '✓' : '✗'}</td><td>${r.name}${r.detail ? `<br><code>${r.detail.replace(/[&<]/g, (c) => (c === '&' ? '&amp;' : '&lt;'))}</code>` : ''}</td></tr>`).join('');
    window.__results = res;
  }
})();
