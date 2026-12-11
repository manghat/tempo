// Roll-up checks for docs/OUTLINE.md "Roll-up, case by case". Runs against the real app loaded with ?test.
(() => {
  const results = [];
  const frame = document.getElementById('app');
  const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  frame.addEventListener('load', () => {
    const W = frame.contentWindow, T = W.TempoTest;
    if (!T) { done([{ name: 'app exposes TempoTest with ?test', ok: false, detail: 'missing' }]); return; }
    const S = T.state();
    S.settings.pomo = 25; S.settings.short = 5; S.settings.long = 15; S.settings.longEvery = 4; S.settings.startNext = 'auto';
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
      not('row', row(d, 'Launch'), 'over'); not('row', row(d, 'Launch'), 'spare');
      eq('estimate mark', T.budgetMarks(d, L(d))[0], 'est');
    });
    check('project · parent number more than its steps: counts its own number, the rest is spare', ({ eq, has }) => {
      const d = doc('project', 'Marketing plan - 2\n  pricing strategy - 1');
      const g = node(d, 'Marketing plan'); eq('size', g.size, 2); eq('gap', g.gap, 1); eq('open', g.open > 0, true);
      eq('page', node(d).size, 2);
      has('row', row(d, 'Marketing plan'), '1 spare'); has('row', row(d, 'Marketing plan'), '0/2');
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
      eq('A spare in all', node(d, 'A').gaps, 7); eq('page', node(d).size, 10);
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
    check('project · checking a parent (with spare) closes it', ({ eq }) => {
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
    check('project · all steps done, parent not checked: done unless part is spare', ({ eq, has }) => {
      const prog = { 'a › b': 1, 'a › c': 1 };
      const d = doc('project', 'A\n  b - 1\n  c - 1', prog);
      eq('done', node(d, 'A').open, 0); eq('done branch', T.doneBranches(d).has('a'), true);
      const d2 = doc('project', 'A - 3\n  b - 1\n  c - 1\n  ? next', prog);
      eq('open (1 spare)', node(d2, 'A').open, 1); eq('not a done branch', T.doneBranches(d2).has('a'), false);
      has('row', row(d2, 'A'), '1 spare'); has('? next under it', q(d2, '? next'), 'no step planned yet');
      has('dock', strip(T.dockHTML(d2, false)), 'Add a step to start'); eq('left', T.projectStats(d2).left, 1);
    });
    check('project · comments, questions and blank lines inside a branch', ({ eq, has }) => {
      const d = doc('project', 'A - 4\n  b - 1\n\n  # later\n  ? left\n  c - 1');
      eq('A kids', node(d, 'A').kids, 2); eq('A size', node(d, 'A').size, 4); eq('A end', L(d)[0].end, 5);
      has('question answers for its branch', q(d, '? left'), '4 pomodoros (2 spare)');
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
      has('Marketing plan', row(d, 'Marketing plan'), '1 spare'); has('Marketing plan', row(d, 'Marketing plan'), '0/2');
      eq('page = 5 + 1 + 2', node(d).size, 8); eq('counted', node(d).counted, 1);
      has('? done', q(d, '? done'), '1 of 8'); has('? left', q(d, '? left'), '7 pomodoros (1 spare)');
      has('dock', strip(T.dockHTML(d, false)), '1 / 8');
      S.docs = [d]; S.current = d.id; T.renderAll();
      has('sidebar', frame.contentDocument.querySelector('.side-sub').textContent, '1 of 8 pomodoros');
      const marks = T.budgetMarks(d, L(d)); eq('Development estimate', marks[0], 'over'); eq('Marketing estimate', marks[8], 'est');
    });
    check("owner's page · zoom headings", ({ eq, has }) => {
      const d = doc('project', OWNER, OPROG), Ld = L(d);
      has('functionality', strip(T.zoomSummary(d, Ld, lineOf(d, 'functionality'))), '1 / 5 pomodoros · 4 over');
      has('Marketing plan', strip(T.zoomSummary(d, Ld, lineOf(d, 'Marketing plan'))), '0 / 2 pomodoros · 1 spare');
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
    check('plan · parent number more than its steps: the spare time shows, only the steps run', ({ eq, has }) => {
      const d = doc('plan', 'Deep work - 3h\n  Draft intro - 45\nEmail - 20');
      const g = node(d, 'Deep work'); eq('size is its steps', g.size, 45); eq('gap', g.gap, 135); eq('mins', g.mins, 45);
      eq('open', g.open, 1);
      eq('order', T.planSnapshot(d, null).map((x) => x.title), ['Draft intro', 'Email']);
      eq('total', T.planSchedule(d).total, 65);
      has('row', row(d, 'Deep work'), '2h 15m spare'); has('row', row(d, 'Deep work'), '45m');
      has('dock', strip(T.dockHTML(d, false)), '1h 5m');
      S.docs = [d]; S.current = d.id; T.renderAll();
      has('sidebar', frame.contentDocument.querySelector('.side-sub').textContent, '1h 5m · 2 blocks');
      // Email starts right after the steps: splitting shortens the day.
      const P = T.planSchedule(d), draft = P.at.get(1), email = P.at.get(2);
      eq('Email starts 45m after the first block', Math.round((email - draft) / 60000), 45);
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
      eq('blocks', T.planSnapshot(d, null).map((x) => [x.title, x.mins]), [['B', 20]]);
      const d2 = doc('plan', '✓ Deep - 60\n  a - 20'); eq('checked parent runs nothing', T.planSnapshot(d2, null).length, 0);
    });
    check('plan · nested spare time: only steps run, endings still reported', ({ eq }) => {
      const d = doc('plan', 'A - 2h\n  B - 1h\n    c - 30\n  d - 20');
      eq('A gap', node(d, 'A').gap, 70); eq('B gap', node(d, 'B').gap, 30);
      const items = T.planSnapshot(d, null);
      eq('order', items.map((x) => [x.title, x.mins]), [['C', 30], ['D', 20]]);
      eq('ends', items.map((x) => x.ends), [['B'], ['A']]);
      const z = T.planSnapshot(d, 'a');
      eq('zoomed into A', z.map((x) => x.title), ['C', 'D']);
      eq('zoomed: path keeps the branch name', z[0].path, ['A', 'B']);
      eq('zoomed into a step: just that step', T.planSnapshot(d, 'a › b › c').map((x) => x.title), ['C']);
    });
    check('plan · a branch is done when its steps are, even with spare time', ({ eq, has }) => {
      const d = doc('plan', 'Deep work - 1h\n  ✓ Draft - 20\nEmail - 10');
      eq('open', node(d, 'Deep work').open, 0); eq('done branch', T.doneBranches(d).has('deep work'), true);
      has('row', row(d, 'Deep work'), '✓');
    });
    check('plan · ? finish and the dock agree', ({ eq }) => {
      const d = doc('plan', 'Deep work - 3h\n  Draft intro - 45\nEmail - 20\n? finish');
      const ans = q(d, '? finish').replace('if you start now, ', ''), dock = strip(T.dockHTML(d, false));
      eq('dock mentions the same time', dock.includes(ans), true);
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

    // ─── Drag to move (dropBlock / dropDepths) ───
    const dr = (text, title, at, depth, o) => {
      const f = T.parseLines(text, 'project').findIndex((l) => l.name === title);
      const m = T.dropBlock(text, 'project', f, at, depth, o);
      return m ? m.text : null;
    };
    check('drag · down and up past siblings', ({ eq }) => {
      eq('down to the end', dr('A\n  b\n  c', 'b', 3, 1), 'A\n  c\n  b');
      eq('up to the first child', dr('A\n  b\n  c', 'c', 1, 1), 'A\n  c\n  b');
    });
    check('drag · into and out of a branch', ({ eq }) => {
      eq('into, as the first child', dr('P\n  x\nQ - 1\nR\n  y', 'q', 1, 1), 'P\n  Q - 1\n  x\nR\n  y');
      eq('out, under the parent', dr('P\n  x\n  y\nQ', 'y', 3, 0), 'P\n  x\ny\nQ');
      eq('out in place (last child)', dr('P\n  x\n  y\nQ', 'y', 2, 0), 'P\n  x\ny\nQ');
      eq('a middle child can\'t step out in place (y would become its child)', dr('P\n  x\n  y\nQ', 'x', 1, 0), null);
      eq('into a deeper level: one under the line above', dr('A\n  b\nC', 'c', 2, 5), 'A\n  b\n    C');
    });
    check('drag · a block with children keeps its shape', ({ eq }) => {
      eq('to the top', dr('A - 1\nB\n  b1 - 1\n  b2 - 1\nC - 1', 'b', 0, 0), 'B\n  b1 - 1\n  b2 - 1\nA - 1\nC - 1');
      eq('under the last line', dr('A - 1\nB\n  b1 - 1\n  b2 - 1\nC - 1', 'b', 5, 1), 'A - 1\nC - 1\n  B\n    b1 - 1\n    b2 - 1');
      eq('out of a deep branch', dr('A\n  B\n    b1\n      b2\nC', 'b1', 4, 0), 'A\n  B\nb1\n  b2\nC');
    });
    check('drag · folded children ride along; dropping on a folded parent goes to the end of its branch', ({ eq }) => {
      eq('folded block', dr('P\n  p1\nQ\n  q1\nR', 'p', 5, 0), 'Q\n  q1\nR\nP\n  p1');
      const t = 'P\n  p1\nQ\n  q1\nR', f = 0, m = T.dropBlock(t, 'project', f, 4, 1, { above: 2 });
      eq('under folded Q', m && m.text, 'Q\n  q1\n  P\n    p1\nR');
      eq('says which parent to open', m && m.parent, 'q');
    });
    check('drag · the first and the last line', ({ eq }) => {
      eq('first to the end', dr('A\nB\nC', 'a', 3, 0), 'B\nC\nA');
      eq('last to the top', dr('A\nB\nC', 'c', 0, 0), 'C\nA\nB');
    });
    check('drag · dropping where it was changes nothing', ({ eq }) => {
      eq('the gap above it', dr('A\nB\nC', 'b', 1, 0), null);
      eq('the gap below it', dr('A\nB\n  b1\nC', 'b', 3, 0), null);
    });
    check('drag · depths allowed at a gap', ({ eq }) => {
      const t = 'A\n  b\n  c\nD', ds = (at, f = 3, o) => T.dropDepths(t, 'project', f, at, o).map((x) => x.depth);
      eq('between siblings', ds(2), [1, 2]);
      eq('after the last child', ds(3, 0 + 1), [0, 1, 2]);
      eq('at the top', ds(0), [0]);
      eq('inside a zoom (min)', T.dropDepths('P\n  x\n  y\nQ', 'project', 2, 1, { min: 1 }).map((x) => x.depth), [1]);
      eq('zoomed: clamped to the branch', T.dropBlock('P\n  x\n  y\nQ', 'project', 2, 1, 0, { min: 1 }).text, 'P\n  y\n  x\nQ');
    });
    check('drag · lines hidden in the gap (done, folded) stay where they belong', ({ eq }) => {
      const t = 'X\nA\n  a1\n✓ D\n  d1\nB', go = (depth) => { const m = T.dropBlock(t, 'project', 0, 5, depth, { above: 2 }); return m && m.text; };
      eq('beside a1', go(1), 'A\n  a1\n  X\n✓ D\n  d1\nB');
      eq('under a1', go(2), 'A\n  a1\n    X\n✓ D\n  d1\nB');
      eq('top level, after the hidden lines', go(0), 'A\n  a1\n✓ D\n  d1\nX\nB');
      eq('a blank line in the gap', dr('A\n  a1\n\nB', 'b', 2, 1, { above: 1 }), 'A\n  a1\n  B\n');
    });
    check('drag · a selection of several blocks moves together, as siblings', ({ eq }) => {
      const go = (t, fs, at, depth) => { const m = T.dropBlock(t, 'project', fs, at, depth); return m && m.text; };
      eq('two blocks to the end', go('A\nB\n  b1\nC\nD', [1, 2, 3], 5, 0), 'A\nD\nB\n  b1\nC');
      eq('tops at different depths land as siblings', go('P\n  x\nQ\nR', [1, 2], 4, 0), 'P\nR\nx\nQ');
      eq('into a branch, re-indented', go('A\nB\nP\n  p1', [0, 1], 4, 1), 'P\n  p1\n  A\n  B');
      eq('a selected child goes with its parent', go('P\n  x\nQ', [0, 1], 3, 0), 'Q\nP\n  x');
      eq('where they were: nothing', go('A\nB\nC', [0, 1], 0, 0), null);
      eq('not into one of the moved blocks', T.dropDepths('P\n  x\nQ\n  y', 'project', [0, 2], 1), []);
      const m = T.dropBlock('A - 1\nB - 1\nC - 1', 'project', [0, 1], 3, 0);
      eq('order and new tops', [m.order, m.tops], [[2, 0, 1], [1, 2]]);
    });
    check('drag · logged pomodoros follow a re-parented line', ({ eq }) => {
      const d = doc('project', 'P\n  x - 2\nQ\n  y - 1', { 'p › x': 1 });
      const m = T.dropBlock(d.text, 'project', 1, 4, 1, { above: 3 });
      eq('text', m.text, 'P\nQ\n  y - 1\n  x - 2');
      T.carryKeys(d, d.text, m.text, m.order.map((o, i) => [o, i]));
      eq('progress', d.progress, { 'q › x': 1 });
    });

    // Tags and links (docs/PRODUCT.md "Tags and links").
    check('tags · #word is a tag, # word is a comment, tags nest with /', ({ eq }) => {
      const d = doc('plan', 'Call Priya #work/clients - 30\n# later\n#idea one\n## heading\nIssue #12 - 5');
      eq('types', L(d).map((l) => l.type), ['task', 'comment', 'note', 'comment', 'task']);
      eq('tags', L(d).map((l) => l.tags), [['work/clients'], [], ['idea'], [], []]);
      eq('task title drops the tag', L(d)[0].title, 'Call Priya');
      eq('key keeps the whole name', L(d)[0].key, 'call priya #work/clients');
    });
    check('tags · filtering keeps a tagged line, what it sits under and what sits under it', ({ eq }) => {
      const d = doc('project', 'A\n  b #x - 1\n    c - 1\n  d - 1\nE - 1');
      eq('lit', [...T.litLines(L(d), 'x')].sort(), [0, 1, 2]);
      eq('parent tag covers children', [...T.litLines(L(doc('plan', 'a #w/c - 5\nb #w - 5\nc - 5')), 'w')].sort(), [0, 1]);
    });
    check('links · [[Page]], [[Page › Line]], [[Line]] and a missing page', ({ eq }) => {
      const S = T.state(), keep = S.docs;
      const a = doc('plan', 'Work - 20\n  see [[Launch › Pricing]]'), b = doc('project', 'Pricing #work - 2\n  tiers\nSee [[Today]] and [[Nope]]');
      a.name = 'Today'; b.name = 'Launch';
      S.docs = [a, b];
      try {
        const r = (t, from) => { const x = T.resolveLink(t, from); return x && [x.doc.name, x.line ? x.line.title : null]; };
        eq('page', r('launch'), ['Launch', null]);
        eq('line in page', r('Launch › Pricing'), ['Launch', 'Pricing']);
        eq('line on the same page', r('tiers', b), ['Launch', 'Tiers']);
        eq('missing', r('Nope'), null);
        eq('backlinks', T.backlinks(b).map((x) => [x.doc.name, x.target && x.target.title]), [['Today', 'Pricing']]);
        eq('link text', T.linkTextFor(b, L(b)[0], a), 'Launch › Pricing');
        eq('title shows the link text', L(a)[1].title, 'See Pricing');
      } finally { S.docs = keep; }
    });
    check('links · ⌘-click finds the link, address or tag under the caret', ({ eq }) => {
      const t = 'See [[Launch]] or [doc](https://x.co) #work';
      eq('wiki', T.tokenAt(t, 7).value, 'Launch');
      eq('markdown link', T.tokenAt(t, 21).value, 'https://x.co');
      eq('tag', T.tokenAt(t, 40).value, 'work');
      eq('plain text', T.tokenAt(t, 1), null);
    });
    // Starter tags (docs/PRODUCT.md "Tags and links": the starter set).
    check('tags · # suggests tags in use first, then starter tags not used yet, each with its hint', ({ eq, has }) => {
      const keep = S.docs, keepTags = S.settings.tags, keepOn = S.settings.tagStarters;
      S.docs = [doc('plan', 'Pitch #work/clients - 30\nCall Sam #deep - 20\nInbox #waiting-room - 5')];
      try {
        S.settings.tags = undefined; // an old settings file: the defaults apply
        eq('default starters', T.starterTags().map((s) => s.name), ['essential', 'quick', 'deep', 'waiting', 'someday']);
        const all = T.tagSuggestions('');
        eq('in use (A–Z), then unused starters (in Settings order)', all.map((x) => x.label),
          ['#deep', '#waiting-room', '#work', '#work/clients', '#essential', '#quick', '#waiting', '#someday']);
        has('a starter shows its hint', all.find((x) => x.label === '#quick').sub, 'pomodoro');
        has('a used starter shows its count and hint', all[0].sub, '1 line · ');
        eq('starts-with before contains', T.tagSuggestions('w').map((x) => x.label), ['#waiting-room', '#work', '#work/clients', '#waiting']);
        eq('never what you already typed', T.tagSuggestions('quick').map((x) => x.label), []);
        eq('a used starter is offered once', T.tagSuggestions('dee').map((x) => x.label), ['#deep']);
        S.settings.tags = [{ name: '#Focus', hint: 'mine', color: 'nope' }, { name: 'two words' }, { name: 'focus' }];
        eq('settings list is cleaned (#, case, bad names, duplicates, colour)', T.starterTags(), [{ name: 'focus', hint: 'mine', color: 'violet' }]);
        S.settings.tagStarters = false;
        has('sidebar hides unused starters when turned off', T.tagsHTML(), '#work');
        eq('…no faint rows', T.tagsHTML().includes('starter'), false);
        S.settings.tagStarters = true;
        has('sidebar lists unused starters faintly', T.tagsHTML(), 'class="side-tag starter" data-tag="focus"');
      } finally { S.docs = keep; S.settings.tags = keepTags; S.settings.tagStarters = keepOn; }
    });

    // ─── Wins (docs/handoff/11-wins.md) ───
    check('wins · ? wins in a project: steps done and pomodoros under the estimate', ({ has }) => {
      has('nothing yet', q(doc('project', 'A - 3\nB - 2\n? wins'), '? wins'), 'none yet');
      const d = doc('project', '✓ A - 3\n✓ B - 2\nC - 4\n? wins', { a: 2, b: 2 });
      has('answer', q(d, '? wins'), '2 done · 1 pomodoro under');
      has('saved is the same question', q(doc('project', '✓ A - 3\n? saved', { a: 1 }), '? saved'), '1 done · 2 pomodoros under');
      has('row says under', row(d, 'A'), '1 under');
    });
    check('wins · ? wins under a branch answers for that branch', ({ has }) => {
      const d = doc('project', 'Launch\n  ✓ Copy - 3\n  Build - 2\n  ? wins\nOther\n  ✓ X - 2\n? wins', { 'launch › copy': 1, 'other › x': 2 });
      const rows = T.ledgerRows(d);
      const qs = d.text.split('\n').map((t, i) => (t.trim() === '? wins' ? strip(rows[i] && rows[i].html) : null)).filter((x) => x != null);
      has('branch', qs[0], '1 done · 2 pomodoros under');
      has('page', qs[1], '2 done · 2 pomodoros under');
    });
    check('wins · ? wins in a plan: done steps and minutes early, from the run log', ({ has }) => {
      const d = doc('plan', '✓ Write - 25\n✓ Reply - 10\nOutline - 30\n? early', {}, { id: 'winsplan' });
      has('nothing ran yet', q(d, '? early'), 'none yet today');
      const keep = S.run;
      S.run = { docId: d.id, kind: 'plan', log: [{ key: 'write', mins: 17, planned: 25 }, { key: 'reply', mins: 10, planned: 10 }] };
      try { has('answer', q(d, '? early'), '2 done · 8m early'); }
      finally { S.run = keep; }
    });
    check('wins · nextTask skips a step at its estimate that is not checked off, but keeps it on the page', ({ eq, has }) => {
      const d = doc('project', 'A - 3\nB - 2', { a: 3 });
      eq('next', T.nextTask(d, null, null).title, 'B');
      eq('even when asked to continue A', T.nextTask(d, 'a', null).title, 'B');
      has('A still shows, asking', row(d, 'A'), 'done?');
      eq('A is still a line', L(d)[0].title, 'A');
    });

    // ─── Units per line (docs/MODES.md, step 1) ───
    const ans = (d, text) => { const rows = T.ledgerRows(d), i = d.text.split('\n').findIndex((t) => t.trim() === text); return { text: strip(rows[i] && rows[i].html), html: (rows[i] || {}).html || '' }; };
    check('units · a plan mixing 15m, 2p, lunch - 45 and bare numbers', ({ eq }) => {
      const d = doc('plan', 'Standup - 15m\nProposal - 2p\nlunch - 45\nEmail - 20');
      const l = L(d);
      eq('2p', [l[1].count, l[1].mins, l[1].focus], [2, 55, 50]);
      eq('bare number is minutes', [l[3].count, l[3].mins], [undefined, 20]);
      eq('lunch is a break', [l[2].isBreak, l[2].mins], [true, 45]);
      const P = T.planSchedule(d);
      eq('total', P.total, 135); eq('focus', P.focus, 85); eq('breaks (lunch + the one inside 2p)', P.breaks, 50);
      eq('start after 2p includes its break', P.at.get(2) - P.at.get(1), 55 * 60000);
    });
    check('units · long breaks inside plan pomodoros count across the run', ({ eq }) => {
      const d = doc('plan', 'A - 3p\nB - 2p');
      const items = T.planSnapshot(d, null);
      eq('A', items[0].segs.map((s) => s.mins), [25, 5, 25, 5, 25]);
      eq('B: a short break before it (after the 3rd), and the one after the 4th is long', items[1].segs.map((s) => s.mins), [5, 25, 15, 25]);
      eq('B mins', items[1].mins, 70);
    });
    check('units · a plan line in pomodoros shows dots and its length with breaks', ({ has }) => {
      const d = doc('plan', 'Proposal - 2p');
      has('row', rowRaw(d, 'Proposal').html, 'dot pl'); has('row', row(d, 'Proposal'), '55m');
    });
    check('units · a project mixing bare numbers, 15m and 1h', ({ eq, has }) => {
      const d = doc('project', 'Research - 3\nReply to Sam - 15m\nAdmin - 1h\n? left\n? total\n? finish\n? focus');
      eq('page pomodoros', node(d).size, 3); eq('page minutes', node(d).msize, 75);
      const st = T.projectStats(d, null); eq('left', [st.left, st.mleft], [3, 75]);
      has('? left', ans(d, '? left').text, '6 pomodoros · 2h 40m with breaks');
      has('? left hover', ans(d, '? left').html, 'title="');
      has('? total', ans(d, '? total').text, '6 pomodoros · 2h 30m of focus');
      has('? finish', ans(d, '? finish').text, ', with breaks, if nonstop');
      has('? focus', ans(d, '? focus').text, '2h 30m of focus left');
      not0(row(d, 'Reply to Sam'));
      function not0(r) { has('minute row', r, '15m'); }
      eq('no dots on a minute line', rowRaw(d, 'Reply to Sam').html.includes('class="dot'), false);
    });
    check('units · a project minute line is open until its minutes have run, then asks', ({ eq, has }) => {
      const d = doc('project', 'Reply - 15m', { reply: 15 });
      eq('next', T.nextTask(d, null, null), null);
      has('asks', row(d, 'Reply'), 'done?'); has('asks', rowRaw(d, 'Reply').html, '+10 min');
    });
    check('units · a pomodoro parent counts minute children toward its estimate (Decided 5)', ({ eq, has, not }) => {
      const d = doc('project', 'Launch - 4\n  copy - 2\n  email - 30m\n? left');
      const g = node(d, 'Launch'); eq('in its unit', [g.u, g.fb, g.fk, g.fgap], ['p', 100, 80, 20]);
      has('row', row(d, 'Launch'), '20m spare'); has('row', row(d, 'Launch'), '0/4'); not('no separate minutes', row(d, 'Launch'), '+30m');
      // The page reads in its own unit, so it says what the row says. Underneath, 2 pomodoros and 50m will run.
      eq('page', [node(d).size, node(d).msize], [2, 50]);
      has('? left', ans(d, '? left').text, '4 pomodoros (20m spare)');
    });
    check('units · a pomodoro parent reads in pomodoros plus minutes', ({ eq, has }) => {
      const d = doc('project', 'Launch - 4\n  copy - 1\n  email - 30m', { 'launch › email': 15 });
      has('spare', row(d, 'Launch'), '1p 20m spare'); has('done/size', row(d, 'Launch'), '15m/4p');
      const o = doc('project', 'Launch - 1\n  copy - 1\n  email - 20m');
      has('over', row(o, 'Launch'), '20m over');
      const n = doc('project', 'Launch\n  copy - 2\n  email - 10m');
      eq('no number: page default (pomodoros)', node(n, 'Launch').u, 'p'); has('size', row(n, 'Launch'), '0/2p 10m');
      has('zoom heading', T.zoomSummary(n, L(n), 0), '0 / 2p 10m');
    });
    check('units · a minute parent counts pomodoro children as focus, breaks not included', ({ eq, has }) => {
      const d = doc('project', 'Admin - 2h\n  inbox - 20m\n  report - 2');
      const g = node(d, 'Admin'); eq('in minutes', [g.u, g.fb, g.fk, g.fgap], ['m', 120, 70, 50]);
      has('row', row(d, 'Admin'), '50m spare'); has('row', row(d, 'Admin'), '0m/2h');
      const o = doc('project', 'Admin - 30m\n  report - 2');
      has('over', row(o, 'Admin'), '20m over');
    });
    check('units · a project parent written in minutes compares with the minutes under it', ({ eq, has }) => {
      const d = doc('project', 'Admin - 1h\n  inbox - 20m\n  call - 15m');
      const g = node(d, 'Admin'); eq('gap', [g.u, g.gap, g.msize], ['m', 25, 60]);
      has('row', row(d, 'Admin'), '25m spare'); has('row', row(d, 'Admin'), '0m/1h');
      eq('page', [node(d).size, node(d).msize, node(d).mgaps], [0, 60, 25]);
    });
    check('units · a plan branch with mixed units: spare in minutes, pomodoros count as focus', ({ eq, has }) => {
      const d = doc('plan', 'Deep - 3h\n  draft - 2p\n  review - 30m');
      const g = node(d, 'Deep'); eq('size (on the clock)', g.size, 85); eq('gap (a time box: 2p takes 55m)', g.gap, 95);
      has('row', row(d, 'Deep'), '1h 35m spare');
      const x = doc('plan', 'Deep - 1h\n  a - 1p\n  b - 1p'); has('the break between lines is in the box', row(x, 'Deep'), '5m spare'); has('size', row(x, 'Deep'), '55m'); has('zoom', strip(T.zoomSummary(x, L(x), 0)), '55m · 2 steps · 5m spare');
      const p = doc('plan', 'Writing - 3p\n  draft - 2p\n  notes - 10m');
      eq('a plan parent in pomodoros', [node(p, 'Writing').u, node(p, 'Writing').fgap], ['p', 15]); has('row', row(p, 'Writing'), '15m spare');
    });
    check('units · moving a line to a page with another default writes its unit in', ({ eq }) => {
      eq('project → plan', T.writeUnits('A - 2\n  ✓ B - 1\n? left\nC - 15m\n# x - 3\nnote 4\nD: 3.', 'project', 'plan'), 'A - 2p\n  ✓ B - 1p\n? left\nC - 15m\n# x - 3\nnote 4\nD: 3p.');
      eq('plan → project (a break word is minutes on both)', T.writeUnits('x - 20\nlunch - 45', 'plan', 'project'), 'x - 20m\nlunch - 45');
      eq('project → plan: a break word stays minutes', T.writeUnits('coffee - 10', 'project', 'plan'), 'coffee - 10');
      eq('same kind: untouched', T.writeUnits('x - 20', 'plan', 'plan'), 'x - 20');
    });
    check('units · the faint unit after a bare number is drawn, not typed', ({ has, not }) => {
      has('project', T.hlLine('A - 3', 'project'), 'data-u="p"'); has('plan', T.hlLine('A - 3', 'plan'), 'data-u="m"');
      has('a break word in a project', T.hlLine('coffee - 10', 'project'), 'data-u="m"'); has('and it reads as a break', T.hlLine('coffee - 10', 'project'), 'hl-break');
      not('with a unit', T.hlLine('A - 3p', 'plan'), 'data-u'); not('a note', T.hlLine('read chapter 5', 'plan'), 'data-u');
      eq0(); function eq0() { const t = T.hlLine('A - 3', 'project').replace(/<[^>]+>/g, ''); if (t !== 'A - 3') throw new Error('text changed: ' + t); }
    });
    check('units · a 2p plan line runs focus, break, focus, then asks', ({ eq, has }) => {
      const d = doc('plan', 'Proposal - 2p\nEmail - 20', {}, { id: 'pomoplan' });
      const keepDocs = S.docs, keepRun = S.run;
      S.docs = [d];
      try {
        const items = T.planSnapshot(d, null), now = Date.now();
        S.run = { docId: d.id, kind: 'plan', phase: 'running', items, index: 0, curKey: 'proposal', scope: null, log: [], segStart: now - 25.5 * 60000, pausedAt: null, extra: 0, startedAt: now };
        T.advance(true);
        eq('on the inner break', [S.run.index, S.run.sub], [0, 1]);
        has('dot filled', rowRaw(d, 'Proposal').html, 'dot pl on');
        S.run.segStart = Date.now() - 5.5 * 60000; T.advance(true);
        eq('second pomodoro', [S.run.index, S.run.sub], [0, 2]);
        S.run.segStart = Date.now() - 25.5 * 60000; T.advance(true);
        eq('next block', [S.run.index, S.run.curKey], [1, 'email']);
        eq('asks', S.run.ask && S.run.ask.key, 'proposal');
        eq('logged as one block of 55m, 5m of it break', [Math.round(S.run.log[0].mins), Math.round(S.run.log[0].breaks)], [55, 5]);
      } finally { S.docs = keepDocs; S.run = keepRun; }
    });
    check('units · a project minute line runs as a block, no break after, then asks', ({ eq }) => {
      const d = doc('project', 'Reply - 15m\nResearch - 2', {}, { id: 'choreproj' });
      const keepDocs = S.docs, keepRun = S.run;
      S.docs = [d];
      try {
        const now = Date.now();
        S.run = { docId: d.id, kind: 'project', phase: 'running', isBreak: false, long: false, taskKey: 'reply', lastKey: 'reply', title: 'Reply', scope: null, segStart: now - 15.5 * 60000, pausedAt: null, extra: 0, startedAt: now, mins: 15 };
        T.advance(true);
        eq('ready, no break', [S.run.phase, S.run.pending, S.run.isBreak], ['ready', false, false]);
        eq('minutes logged', d.progress.reply, 15);
        eq('asks', S.run.ask && S.run.ask.key, 'reply');
        eq('next is Research', T.nextTask(d, S.run.lastKey, null).key, 'research');
      } finally { S.docs = keepDocs; S.run = keepRun; }
    });

    // ─── Break words are a rest block on any page (docs/MODES.md, "One language on every page") ───
    check('rest · a break word in a project is minutes and a rest block, not effort', ({ eq, has, not }) => {
      const d = doc('project', 'Launch - 2\n  copy - 1\n  coffee - 10\n  edit - 1\nwalk - 1p');
      const l = L(d);
      eq('coffee', [l[2].isBreak, l[2].count, l[2].mins, l[2].unit], [true, undefined, 10, 'm']);
      eq('walk - 1p is only a length', [l[4].isBreak, l[4].count, l[4].mins, l[4].focus], [true, undefined, 25, 0]);
      const g = node(d, 'Launch'); eq('Launch counts only its work', [g.size, g.msize, g.gap], [2, 0, 0]);
      eq('page', [node(d).size, node(d).msize], [2, 0]);
      has('row', row(d, 'coffee'), '10m'); not('no dots', rowRaw(d, 'coffee').html, 'class="dot');
    });
    check('rest · a project rest block runs as a break, ends without asking', ({ eq, has }) => {
      const d = doc('project', 'copy - 1\ncoffee - 10\nedit - 1', { copy: 1 }, { id: 'restproj' });
      const keepDocs = S.docs, keepRun = S.run;
      S.docs = [d];
      try {
        eq('next is coffee', T.nextTask(d, null, null).key, 'coffee');
        const now = Date.now();
        S.run = { docId: d.id, kind: 'project', phase: 'running', isBreak: false, long: false, taskKey: 'coffee', lastKey: 'coffee', title: 'Coffee', scope: null, segStart: now - 10.5 * 60000, pausedAt: null, extra: 0, startedAt: now, mins: 10, rest: true };
        T.advance(true);
        eq('ready, no ask', [S.run.phase, S.run.ask || null, S.run.chore], ['ready', null, 'rest']);
        eq('next is edit', T.nextTask(d, S.run.lastKey, null).key, 'edit');
        has('coffee reads done', rowRaw(d, 'coffee').cls, 'done'); has('coffee ✓', row(d, 'coffee'), '✓');
      } finally { S.docs = keepDocs; S.run = keepRun; }
    });

    // ─── Breaks only between pomodoros (docs/MODES.md, Decided 7 and 8) ───
    check('plan · back-to-back pomodoro lines get a break between them', ({ eq, has }) => {
      const d = doc('plan', 'A - 1p\nB - 1p\nEmail - 20\nC - 1p\n? breaks\n? focus');
      const P = T.planSchedule(d), [a, b, e, c] = P.tasks;
      eq('A has none before it', a.lead, 0); eq('B: 5m before it', [b.lead, b.mins, b.segs.map((s) => s.mins)], [5, 30, [5, 25]]);
      eq('a minute block between: none', [e.lead, c.lead], [0, 0]);
      eq('B starts after the break', P.at.get(1) - P.at.get(0), 25 * 60000);
      eq('Email starts after B', P.at.get(2) - P.at.get(1), 30 * 60000);
      eq('totals', [P.total, P.focus, P.breaks], [100, 95, 5]);
      has('? breaks', ans(d, '? breaks').text, '5m of breaks'); has('? focus', ans(d, '? focus').text, '1h 35m of focus');
      has('B row shows its own 25m', row(d, 'B'), '25m');
      const t = (k) => { const r = T.ledgerRows(d)[k]; return strip(r.html).match(/\d+:\d\d/)[0]; };
      const mins = (h) => { const [x, y] = h.split(':').map(Number); return x * 60 + y; };
      eq('B shows its focus start, 30m after A', (mins(t(1)) - mins(t(0)) + 720) % 720, 30);
    });
    check('plan · a checked pomodoro line between two others: the two are back to back', ({ eq }) => {
      const d = doc('plan', 'A - 1p\n✓ B - 1p\nC - 1p');
      const items = T.planSnapshot(d, null); eq('C has the break', [items.length, items[1].key, items[1].lead], [2, 'c', 5]);
    });
    check('plan · long breaks between lines count across the run', ({ eq }) => {
      const d = doc('plan', 'A - 2p\nB - 2p\nC - 1p');
      const items = T.planSnapshot(d, null);
      eq('B', items[1].segs.map((s) => s.mins), [5, 25, 5, 25]); eq('C: after the 4th, long', items[2].segs[0].mins, 15);
    });
    check('plan · running A - 1p then B - 1p: focus, the break (on B), focus; A asks when its focus ends', ({ eq, has }) => {
      const d = doc('plan', 'A - 1p\nB - 1p', {}, { id: 'leadplan' });
      const keepDocs = S.docs, keepRun = S.run;
      S.docs = [d];
      try {
        const items = T.planSnapshot(d, null), now = Date.now();
        S.run = { docId: d.id, kind: 'plan', phase: 'running', items, index: 0, curKey: 'a', scope: null, log: [], segStart: now - 25.5 * 60000, pausedAt: null, extra: 0, startedAt: now };
        T.advance(true);
        eq('on B, its break part', [S.run.index, S.run.sub || 0, T.segInfo().isBreak, T.segInfo().title], [1, 0, true, 'Short break']);
        eq('A asks', S.run.ask && S.run.ask.key, 'a');
        eq('A logged as 25m', Math.round(S.run.log[0].mins), 25);
        has('the band is on B, as a break', rowRaw(d, 'B').band, 'now b');
        has('eyebrow', T.runEyebrow(S.run, d, T.segInfo()), 'Short break · then B');
        const tl = T.timeline(); eq('timeline: break then B', tl.map((x) => [x.isBreak, Math.round((x.endAt - x.startAt) / 60000)]), [[true, 5], [false, 25]]);
        S.run.segStart = Date.now() - 5.5 * 60000; T.advance(true);
        eq('B focus', [S.run.index, S.run.sub, T.segInfo().isBreak], [1, 1, false]);
        S.run.segStart = Date.now() - 25.5 * 60000; T.advance(true);
        eq('done; B logged without the break before it', [S.run.phase, Math.round(S.run.log[1].mins), Math.round(S.run.log[1].breaks), S.run.log[1].planned], ['done', 25, 0, 25]);
      } finally { S.docs = keepDocs; S.run = keepRun; }
    });
    check('plan · starting at B (a later block) skips the break before it', ({ eq }) => {
      const d = doc('plan', 'A - 1p\nB - 1p', {}, { id: 'leadstart' });
      const keepDocs = S.docs, keepRun = S.run;
      S.docs = [d];
      try { T.restartPlan(d.id, null, 1); eq('on B focus', [S.run.curKey, S.run.items.length, T.segInfo().isBreak], ['b', 1, false]); }
      finally { S.docs = keepDocs; S.run = keepRun; }
    });
    check('plan · a checked line keeps its took time in the next run', ({ eq }) => {
      const d = doc('plan', 'A - 20\nB - 10', {}, { id: 'tookkeep' });
      const keepDocs = S.docs, keepRun = S.run, keepCur = S.current, keepMode = S.settings.startNext;
      S.docs = [d]; S.current = d.id; S.settings.startNext = 'auto';
      try {
        T.restartPlan(d.id); S.run.segStart = Date.now() - 14 * 60000;
        d.text = '✓ A - 20\nB - 10'; T.syncRunFromDoc();
        eq('kept on the page', Math.round(d.took.a.mins), 14);
        T.restartPlan(d.id);
        eq('new run, A still shows 14m', [S.run.log.length, /14m/.test(T.ledgerRows(d)[0].html)], [0, true]);
      } finally { S.docs = keepDocs; S.run = keepRun; S.current = keepCur; S.settings.startNext = keepMode; }
    });
    check('plan · starting at a later line leaves the lines above it alone', ({ eq }) => {
      const d = doc('plan', 'A - 20\nB - 10\nC - 15', {}, { id: 'fromline' });
      const keepDocs = S.docs, keepRun = S.run, keepCur = S.current;
      S.docs = [d]; S.current = d.id;
      try {
        T.restartPlan(d.id, null, 1);
        const rows = T.ledgerRows(d), marks = T.lineMarks(d);
        eq('A untouched', [/✓/.test(rows[0].html), rows[0].cls || '', marks[0] || ''], [false, '', '']);
        eq('A can start', /data-startline="0"/.test(rows[0].html), true);
        eq('B runs, then C', [S.run.curKey, S.run.items.map((x) => x.key)], ['b', ['b', 'c']]);
        // B checked off: the run moves to C and A still isn't in it.
        d.text = 'A - 20\n✓ B - 10\nC - 15'; T.syncRunFromDoc();
        eq('after B', [S.run.curKey, S.run.items.map((x) => x.key), /✓/.test(T.ledgerRows(d)[0].html)], ['c', ['c'], false]);
      } finally { S.docs = keepDocs; S.run = keepRun; S.current = keepCur; }
    });
    const runProject = (text, key, fn, progress = {}) => {
      const d = doc('project', text, progress, { id: 'brk' + n++ });
      const keepDocs = S.docs, keepRun = S.run, keepAuto = S.settings.autoBreak;
      S.docs = [d];
      try {
        const now = Date.now();
        S.run = { docId: d.id, kind: 'project', phase: 'running', isBreak: false, long: false, taskKey: key, lastKey: key, title: key, scope: null, segStart: now - 25.5 * 60000, pausedAt: null, extra: 0, startedAt: now, mins: null };
        fn(d);
      } finally { S.docs = keepDocs; S.run = keepRun; S.settings.autoBreak = keepAuto; }
    };
    check('project · a pomodoro followed by a block in minutes: no break', ({ eq }) => {
      runProject('Research - 1\nReply - 15m', 'research', (d) => {
        S.settings.autoBreak = true; T.advance(true);
        eq('ready, no break', [S.run.phase, S.run.isBreak, S.run.pending, S.run.chore], ['ready', false, false, 'pomo']);
        eq('pomodoro counted', d.progress.research, 1);
        eq('asks about Research', S.run.ask && S.run.ask.key, 'research');
        eq('next is Reply', T.nextTask(d, S.run.lastKey, null).key, 'reply');
      });
    });
    check('project · a pomodoro followed by a pomodoro: the break, as before', ({ eq }) => {
      runProject('Research - 2\nReply - 15m', 'research', () => {
        S.settings.autoBreak = true; T.advance(true);
        eq('on the break', [S.run.phase, S.run.isBreak], ['running', true]);
      });
    });
    check('project · the last pomodoro with nothing next: the break, as before', ({ eq }) => {
      runProject('Research - 1', 'research', () => {
        S.settings.autoBreak = true; T.advance(true);
        eq('on the break', [S.run.phase, S.run.isBreak], ['running', true]);
      });
    });
    check('project · the timeline knows there is no break before a block in minutes', ({ eq, has }) => {
      runProject('Research - 1\nReply - 15m', 'research', () => {
        S.settings.autoBreak = true; S.run.segStart = Date.now();
        const tl = T.timeline(); eq('one entry', tl.length, 1); has('says so', tl[0].nBody, 'No break');
      });
    });
    check('project · ? left with breaks counts a break only between pomodoros', ({ eq, has }) => {
      const d = doc('project', 'A - 2\nB - 15m\nC - 1\nD - 1\n? left');
      // A A (5) | B 15 | C (5) D = 50 + 5 + 15 + 50 + 5
      eq('minutes', T.projectRunMins(d, null), 125);
      has('? left', ans(d, '? left').text, '2h 5m with breaks');
      const p = doc('project', 'A - 6');
      eq('pure pomodoros: as before (long after the 4th)', T.projectRunMins(p, null), 6 * 25 + 4 * 5 + 15);
    });

    const livePlan = (text, fn) => {
      const d = doc('plan', text, {}, { id: 'live' + n++ }), keepDocs = S.docs, keepRun = S.run, keepEarly = S.settings.earlyFinish;
      S.docs = [d];
      const pass = (m) => { S.run.segStart = Date.now() - (m + 0.01) * 60000; T.advance(true); };
      try { T.restartPlan(d.id); fn(d, pass); } finally { S.docs = keepDocs; S.run = keepRun; S.settings.earlyFinish = keepEarly; }
    };
    const parts = () => S.run.items[S.run.index].segs.map((x) => x.mins);
    check('plan · answering "done" on A leaves B where it is: on its break, or in its focus', ({ eq }) => {
      livePlan('A - 1p\nB - 2p', (d, pass) => {
        pass(25); d.text = '✓ A - 1p\nB - 2p'; T.syncRunFromDoc();
        eq('still on the break', [T.segInfo().title, parts()], ['Short break', [5, 25, 5, 25]]);
        eq('the schedule agrees', T.planSchedule(d).tasks[0].mins, 60);
      });
      livePlan('A - 1p\nB - 2p', (d, pass) => {
        pass(25); pass(5); d.text = '✓ A - 1p\nB - 2p'; T.syncRunFromDoc();
        eq('still in focus', [T.segInfo().title, S.run.sub, parts()], ['B', 1, [5, 25, 5, 25]]);
      });
      livePlan('A - 4p\nB - 1p', (d, pass) => {
        [25, 5, 25, 5, 25, 5, 25].forEach(pass); d.text = '✓ A - 4p\nB - 1p'; T.syncRunFromDoc();
        eq('the long break stays long', [T.segInfo().title, parts()], ['Long break', [15, 25]]);
      });
    });
    check('plan · finishing A early keeps the break before B; "start now" skips it', ({ eq }) => {
      livePlan('A - 1p\nB - 1p', (d) => {
        S.settings.earlyFinish = 'won'; S.run.segStart = Date.now() - 15 * 60000; d.text = '✓ A - 1p\nB - 1p'; T.syncRunFromDoc();
        eq('won time, then break and B', [!!S.run.won, S.run.curKey, parts()], [true, 'b', [5, 25]]);
        T.wonPrimary(); eq('B focus now', [T.segInfo().title, T.segInfo().isBreak], ['B', false]);
      });
      livePlan('A - 1p\nB - 1p', (d) => {
        S.settings.earlyFinish = 'roll'; S.run.segStart = Date.now() - 15 * 60000; d.text = '✓ A - 1p\nB - 1p'; T.syncRunFromDoc();
        eq('rolls into the break', [S.run.curKey, T.segInfo().title], ['b', 'Short break']);
      });
    });
    check('plan · checking off B during the break before it: the break carries on, then C', ({ eq }) => {
      livePlan('A - 1p\nB - 1p\nC - 1p', (d, pass) => {
        pass(25); S.run.segStart = Date.now() - 2 * 60000; const at = S.run.segStart;
        d.text = 'A - 1p\n✓ B - 1p\nC - 1p'; T.syncRunFromDoc();
        eq('same break, now before C', [S.run.curKey, T.segInfo().title, S.run.segStart === at, S.run.log.length], ['c', 'Short break', true, 1]);
      });
    });
    check('project · finishing a pomodoro early before a block in minutes starts that block, not bonus minutes', ({ eq }) => {
      ['roll', 'won'].forEach((mode) => runProject('✓ Research - 1\nReply - 15m', 'research', (d) => {
        const keep = S.settings.earlyFinish; S.settings.earlyFinish = mode;
        try {
          S.run.segStart = Date.now() - 10 * 60000; T.syncRunFromDoc(); if (mode === 'won') T.wonPrimary();
          eq(mode, [S.run.taskKey, S.run.mins, !!S.run.bonus, S.run.phase, d.progress], ['reply', 15, false, 'running', { research: 1 }]);
        } finally { S.settings.earlyFinish = keep; }
      }));
    });
    check('project · page totals read in pomodoros plus minutes, like the rows', ({ has }) => {
      const d = doc('project', 'Launch - 4\n  copy - 2\n  email - 30m\nAdmin - 2h\n  inbox - 20m\n  report - 2\nOps\n  deploy - 1\n  notes - 10m\n? done\n? total', { 'launch › copy': 1, 'admin › inbox': 20 });
      has('dock', strip(T.dockHTML(d, false)), '1p 20m / 10p 5m'); has('? done', ans(d, '? done').text, '1p 20m of 10p 5m'); has('? total', ans(d, '? total').text, '10p 5m · 4h 15m of focus');
    });

    // Intentional starts (docs/PRODUCT.md): a focus block that would start without you waits at its start.
    const planRun = (text, minsAgo, mode, fn) => {
      const d = doc('plan', text), keepDocs = S.docs, keepCur = S.current, keepMode = S.settings.startNext;
      S.docs = [d]; S.current = d.id; S.settings.startNext = mode;
      try { T.restartPlan(d.id); S.run.segStart = Date.now() - minsAgo * 60000; T.advance(); fn(d); }
      finally { S.run = null; S.docs = keepDocs; S.current = keepCur; S.settings.startNext = keepMode; T.renderAll(); }
    };
    check('starts · always waits: the next focus block waits at its start, full time, and ⌘↵ starts it', ({ eq }) => {
      planRun('A - 20\nB - 10', 21, 'ask', () => {
        eq('held', [S.run.curKey, S.run.phase, !!S.run.held, Math.round(T.segInfo() && (S.run.segStart === S.run.pausedAt) ? 1 : 0)], ['b', 'paused', true, 1]);
        eq('row', strip(T.ledgerRows(T.curDoc())[1].html).includes('Start'), true);
        T.cmd('toggle'); eq('started', [S.run.phase, S.run.held, S.run.curKey], ['running', null, 'b']);
      });
    });
    check('starts · a break still starts on its own; the focus block after it waits', ({ eq }) => {
      planRun('A - 20\nbreak - 5\nB - 10', 21, 'ask', () => eq('break runs', [S.run.curKey, S.run.phase, !!S.run.held], ['break', 'running', false]));
      planRun('A - 20\nbreak - 5\nB - 10', 26, 'ask', () => eq('B waits', [S.run.curKey, S.run.phase, !!S.run.held], ['b', 'paused', true]));
    });
    check('starts · waits if away: an end noticed late (asleep, or nobody there) waits; one noticed on time runs on in a browser', ({ eq }) => {
      planRun('A - 20\nB - 10', 23, 'away', () => eq('late', [S.run.curKey, S.run.phase, S.run.held && S.run.held.away], ['b', 'paused', true]));
      planRun('A - 20\nB - 10', 20.2, 'away', () => eq('on time', [S.run.curKey, S.run.phase, !!S.run.held], ['b', 'running', false]));
      planRun('A - 20\nB - 10', 23, 'auto', () => eq('never waits', [S.run.curKey, S.run.phase, !!S.run.held], ['b', 'running', false]));
    });
    check('starts · ⌘↵ starts where the caret is', ({ eq }) => {
      const p = doc('plan', 'A - 20\n  note under A\nB - 10\n\nC - 15\nGroup\n  D - 5\n  E - 5\n? finish');
      const tp = (f) => { const t = T.startTarget(p, f); return t ? (t.group ? `group ${t.group.key}` : `block ${t.index}`) : null; };
      eq('plan', [tp(0), tp(1), tp(3), tp(4), tp(5), tp(6), tp(8)], ['block 0', 'block 0', 'block 2', 'block 2', 'group group', 'block 3', null]);
      const j = doc('project', 'Research - 3\nBuild\n  ✓ auth - 2\n  api - 2\n  ui - 1\n\nShip - 1', { research: 3 });
      const tj = (f) => { const t = T.startTarget(j, f); return t ? `${t.step.key}${t.within ? ' in ' + t.within : ''}` : null; };
      eq('project', [tj(0), tj(1), tj(2), tj(4), tj(5), tj(6)], ['build › api', 'build › api in build', 'build › api', 'build › ui', 'ship', 'ship']);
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
