/*
 * UPSC Prepare, web view. Reads data/books.json (built by scripts/build_book_units.py, the same data the app
 * bundles) and shows it as Subject › Stage › Chapter › Unit, each unit in four groups:
 * Learn · See it · Go deeper · Test yourself. No framework, no build step: plain files any static host serves.
 * All text goes in through textContent, never innerHTML.
 */
(function () {
  'use strict';

  var GROUPS = [
    { id: 'learn', title: 'Learn', hint: 'Start here: the idea, the words, how it is built' },
    { id: 'see', title: 'See it', hint: 'The tree, memory hooks and the board' },
    { id: 'deeper', title: 'Go deeper', hint: 'India’s system, live data, traps, links' },
    { id: 'test', title: 'Test yourself', hint: 'Explain it back, cards, questions' },
  ];
  var KIND = { foundation: 'Explain the basics', application: 'Apply it', link: 'Link it', compare: 'Compare' };
  var READ_KEY = 'book-unit-read'; // same key as the app
  var DATA = null;

  // ---------- small helpers ----------
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs)
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'text') el.textContent = v;
        else if (k === 'class') el.className = v;
        else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { add(el, x); });
    else el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  /** A line with its **bold** spans kept. */
  function rich(tag, s, attrs) {
    var el = h(tag, attrs);
    String(s).split(/(\*\*[^*]+\*\*)/).forEach(function (x) {
      if (!x) return;
      if (x.slice(0, 2) === '**' && x.slice(-2) === '**') el.appendChild(h('strong', { text: x.slice(2, -2) }));
      else el.appendChild(document.createTextNode(x));
    });
    return el;
  }
  function plain(s) { return String(s).replace(/\*\*/g, ''); }
  function load(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  function bar(v) { var b = h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(v * 100) }, h('i')); b.firstChild.style.width = Math.round(v * 100) + '%'; return b; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  var subjects = function () { return DATA.subjects; };
  var allUnits = function () { return [].concat.apply([], DATA.subjects.map(function (s) { return s.units; })); };
  function unitById(id) { return allUnits().filter(function (u) { return u.id === id; })[0]; }
  function subjectOfUnit(u) { return DATA.subjects.filter(function (s) { return s.units.indexOf(u) >= 0; })[0]; }
  function unitsForChapter(b, n) {
    var ids = {};
    Object.keys(b.unitOf).forEach(function (k) { if (k === n || k.indexOf(n + '.') === 0) b.unitOf[k].forEach(function (u) { ids[u] = 1; }); });
    return allUnits().filter(function (u) { return ids[u.id]; });
  }
  function readOf(u) { return (load(READ_KEY, {})[u.id] || []).filter(function (id) { return u.sections.some(function (s) { return s.id === id; }); }); }
  function progress(u) { return readOf(u).length / u.sections.length; }
  function markRead(u, sid, on) {
    var r = load(READ_KEY, {}), cur = r[u.id] || [];
    r[u.id] = on ? cur.filter(function (x) { return x !== sid; }).concat([sid]) : cur.filter(function (x) { return x !== sid; });
    save(READ_KEY, r);
  }

  // ---------- chrome ----------
  var main = document.getElementById('main');
  var side = document.getElementById('side');
  var crumbs = document.getElementById('crumbs');

  function setCrumbs(list) {
    crumbs.textContent = '';
    list.forEach(function (c, i) {
      if (i) crumbs.appendChild(document.createTextNode(' › '));
      crumbs.appendChild(c.href ? h('a', { href: c.href, text: c.t }) : h('span', { text: c.t }));
    });
  }
  function setSide(s, hereUnit) {
    side.textContent = '';
    var shell = document.querySelector('.shell');
    if (!s) { shell.classList.remove('with-side'); return; }
    shell.classList.add('with-side');
    var b = s.books[0];
    var nav = h('nav', { class: 'side' });
    nav.appendChild(h('a', { class: 'whole' + (hereUnit ? '' : ' here'), href: '#/s/' + s.id, text: s.title + ': the whole book' }));
    // Stages, then chapters; only the chapter you are in is open, so the list stays a short map, not a wall of links.
    b.stages.forEach(function (st, i) {
      nav.appendChild(h('p', { class: 'side-title' }, h('span', { text: 'Stage ' + (i + 1) }), st.name));
      st.chapters.forEach(function (c) {
        var us = unitsForChapter(b, c.n);
        var name = [h('span', { class: 'n', text: c.n }), h('span', { text: c.title })];
        if (!us.length) { nav.appendChild(h('span', { class: 'ch off' }, name)); return; }
        nav.appendChild(h('details', { class: 'ch', open: us.indexOf(hereUnit) >= 0 }, h('summary', null, name),
          us.map(function (u) {
            var p = progress(u);
            return h('a', { class: 'unit' + (u === hereUnit ? ' here' : '') + (p >= 1 ? ' fin' : ''), href: '#/u/' + u.id, text: u.title, 'aria-current': u === hereUnit ? 'page' : null });
          })));
      });
    });
    side.appendChild(nav);
  }
  function why(items) {
    return h('details', { class: 'why-list' }, h('summary', { text: 'Why it is laid out like this' }),
      h('dl', null, items.map(function (x) { return [h('dt', { text: x[0] }), h('dd', { text: x[1] })]; })));
  }
  function show(nodes, title) {
    main.textContent = '';
    add(main, nodes);
    document.title = title ? title + ' · UPSC Prepare' : 'UPSC Prepare: study from the book';
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }

  // ---------- screens ----------
  function home() {
    setCrumbs([]);
    setSide(null);
    var last = unitById(load('book-last', null));
    show([
      h('p', { class: 'label', text: 'Study from the book' }),
      h('h1', { text: 'Standard books, taught from zero' }),
      h('p', { class: 'muted', text: 'Each book is mapped to the UPSC syllabus and read in stages, core first. Units teach its chapters from the basics, written from official sources (RBI, Economic Survey, Budget, NCERT).' }),
      last ? continueCard(last) : null,
      h('div', { class: 'subjects' }, subjects().map(function (s) {
        var b = s.books[0];
        return h('a', { class: 'card', href: '#/s/' + s.id },
          h('p', { class: 'label', text: s.title }),
          h('h3', { text: b.title }),
          h('small', { text: b.publisher + ', ' + b.edition + ' edition · ' + b.chapters + ' chapters · ' + plural(s.units.length, 'unit') + ' ready' }));
      })),
    ]);
  }

  function continueCard(u, word) {
    var p = progress(u);
    return h('a', { class: 'continue', href: '#/u/' + u.id },
      h('p', { class: 'label', text: (word || 'Continue') + (p > 0 && p < 1 ? ', ' + Math.round(p * 100) + '% read' : '') }), h('h3', { text: u.title }), p > 0 ? bar(p) : null);
  }
  function stat(n, what) { return h('div', null, h('b', { text: String(n) }), h('span', { text: what })); }

  function book(sid) {
    var s = DATA.subjects.filter(function (x) { return x.id === sid; })[0];
    if (!s) return notFound();
    var b = s.books[0];
    var done = s.units.filter(function (u) { return progress(u) >= 1; }).length;
    var last = unitById(load('book-last', null));
    setCrumbs([{ t: 'Books', href: '#/' }, { t: s.title }]);
    setSide(s, null);
    show([
      h('p', { class: 'label', text: 'Ring ' + b.ring + ': the standard book' }),
      h('h1', { text: b.title }),
      h('p', { class: 'lede', text: b.publisher + ', ' + b.edition + ' edition. The book’s own data is as of ' + b.dataAsOf + '; units bring it up to date from official sources.' }),
      last && subjectOfUnit(last) === s ? continueCard(last) : continueCard(s.units[0], 'Start here'),
      h('div', { class: 'stats' },
        stat(s.units.length, 'units ready'), stat(done, 'finished'),
        stat(s.unitCoverage.taught + ' / ' + s.unitCoverage.entries, 'book sections taught')),
      h('p', { class: 'hint', text: 'Each unit teaches a part of the book from zero, in four steps: Learn, See it, Go deeper, Test yourself.' }),
      h('h2', { text: 'Read it in three passes' }),
      h('p', { class: 'hint', text: 'Read one layer across all chapters before going deeper: the big picture first.' }),
      h('ul', { class: 'layers' }, Object.keys(s.layers).map(function (k) {
        var l = s.layers[k];
        return h('li', null, h('span', { class: 'dot l' + k }), h('div', null, h('h3', null, l.name, h('span', { class: 'pages', text: ' (' + (b.pagesByLayer[k] || 0) + ' pages)' })), h('p', { class: 'hint', text: l.what })));
      })),
      b.stages.map(function (st, i) {
        return [
          h('h2', { text: 'Stage ' + (i + 1) + ': ' + st.name }),
          i === 0 ? h('p', { class: 'hint', text: 'Start here. Each stage builds on the one before.' }) : null,
          st.chapters.map(function (c) { return chapter(b, c); }),
        ];
      }),
      s.thin.length ? [
        h('h2', { text: 'Where the book is thin' }),
        h('p', { class: 'hint', text: 'Syllabus lines it covers lightly, and where the units fill them from.' }),
        s.thin.map(function (t) { return h('div', { class: 'chapter', style: 'padding:10px 0' }, h('h3', { text: t.need }), h('small', { text: 'Fill from: ' + t.fill })); }),
      ] : null,
      why([
        ['Stages, core first', 'New ideas stick when they hang on ones you already have (advance organiser, schema building).'],
        ['Chapters closed until opened', 'One chapter at a time keeps the page light (progressive disclosure, cognitive load).'],
        ['A dot per section for its layer', 'You see at a glance what to read now and what to leave for a later pass (spiral curriculum).'],
        ['Continue on top with a bar', 'Picking up where you stopped is one click, and a part-filled bar pulls you to finish (Zeigarnik, goal-gradient).'],
      ]),
    ], s.title);
  }

  function chapter(b, c) {
    var us = unitsForChapter(b, c.n);
    var row = b.toc.filter(function (r) { return r[0] === c.n; })[0];
    var d = h('details', { class: 'chapter' },
      h('summary', null,
        h('span', { class: 'num' + (us.length ? ' has' : ''), text: c.n }),
        h('span', null, h('h3', { text: c.title }), h('small', { text: c.pages + ' pages, ' + (us.length ? plural(us.length, 'unit') + ' ready' : 'units coming') + (c.needs.length ? '. Read after chapter ' + c.needs.join(', ') : '') }))));
    var inner = h('div', { class: 'inner' },
      us.map(function (u) {
        var p = progress(u);
        return h('a', { class: 'unitcard', href: '#/u/' + u.id },
          h('h3', { text: u.title }),
          h('small', { text: 'Pages ' + u.pages + '. ' + (p >= 1 ? 'Finished' : p > 0 ? Math.round(p * 100) + '% read' : u.sections.length + ' parts, ' + u.cards.length + ' cards, ' + u.mcqs.length + ' questions') }), bar(p));
      }),
      row ? h('ul', { class: 'toc' }, [].concat.apply([], row[5].map(function (r) {
        return [tocLine(r, false)].concat(r[5].map(function (k) { return tocLine(k, true); }));
      }))) : null);
    d.appendChild(inner);
    return d;
  }
  function tocLine(r, sub) {
    return h('li', { class: sub ? 'sub' : null },
      h('span', { class: 'dot sm l' + r[3], title: 'Layer ' + r[3] }),
      h('span', { class: 't' }, r[0] + ' ' + r[1], r[6] ? h('span', { class: 'stale', text: ' (update: ' + r[6] + ')' }) : null),
      h('span', { class: 'p', text: 'p' + r[2] }));
  }

  function unit(id, gid) {
    var u = unitById(id);
    if (!u) return notFound();
    var s = subjectOfUnit(u);
    var g = GROUPS.filter(function (x) { return x.id === gid; })[0] || GROUPS[0];
    save('book-last', u.id);
    setCrumbs([{ t: 'Books', href: '#/' }, { t: s.title, href: '#/s/' + s.id }, { t: u.title }]);
    setSide(s, u);
    var read = readOf(u);
    var gi = GROUPS.indexOf(g), next = GROUPS[gi + 1];
    show([
      h('p', { class: 'label', text: 'Pages ' + u.pages + ', book sections ' + u.bookSections[0] + ' to ' + u.bookSections[u.bookSections.length - 1] }),
      h('h1', { text: u.title }),
      h('p', { class: 'lede', text: u.time }),
      // Reference facts as a labelled list, so the eye can skip them and land on the lesson.
      h('dl', { class: 'facts' },
        fact('Syllabus', u.syllabus.map(function (t) { return h('span', { text: s.topicTitles[t] || t }); })),
        u.ring1.length ? fact('Read first', 'NCERT ' + u.ring1.join('; ')) : null,
        u.buildsOn.length ? fact('Builds on', u.buildsOn.join(', ')) : null,
        fact('Facts checked', u.checked)),
      h('div', { class: 'prog' }, bar(progress(u)), h('small', { text: read.length + ' of ' + u.sections.length + ' parts done' })),
      h('div', { class: 'tabs', role: 'tablist' }, GROUPS.map(function (x, i) {
        var ss = u.sections.filter(function (q) { return q.group === x.id; });
        var dn = ss.filter(function (q) { return read.indexOf(q.id) >= 0; }).length;
        return h('button', {
          role: 'tab', 'aria-selected': String(x === g), class: dn === ss.length ? 'full' : null,
          'aria-label': x.title + ', ' + dn + ' of ' + ss.length + ' done',
          onclick: function () { location.hash = '#/u/' + u.id + '/' + x.id; },
        }, h('b', { text: dn === ss.length ? '✓' : String(i + 1) }), h('span', { text: x.title }));
      })),
      h('p', { class: 'hint tabhint', text: g.hint }),
      u.sections.filter(function (q) { return q.group === g.id; }).map(function (q) { return part(u, q, read.indexOf(q.id) >= 0); }),
      next ? h('a', { class: 'btn next wide', href: '#/u/' + u.id + '/' + next.id, text: 'Next: ' + next.title }) : h('a', { class: 'btn quiet wide', href: '#/s/' + s.id, text: 'Back to the book' }),
      why([
        ['Four groups, one on screen', 'Fifteen parts at once is a wall; four steps are startable (chunking, cognitive load).'],
        ['Words and a story before definitions', 'A plain picture first gives the exact terms something to attach to (advance organiser, concrete before abstract).'],
        ['Tree beside the text', 'Words plus a picture are remembered better than words alone (dual coding).'],
        ['Explain it back before the answers', 'Producing it shows what you really know (Feynman technique, generation effect).'],
        ['Questions answer instantly', 'Quick feedback fixes errors while fresh (testing effect).'],
      ]),
    ], u.title);
  }

  function fact(k, v) { return h('div', null, h('dt', { text: k }), h('dd', null, v)); }

  function part(u, q, done) {
    var title = q.title.replace(/\s*\(.*\)\s*$/, '');
    var sub = (q.title.match(/\((.*)\)\s*$/) || [])[1];
    var sec = h('section', { class: 'part', id: q.id },
      h('header', null, h('h2', { text: title }), done ? h('span', { class: 'ok', text: 'Done' }) : null),
      sub ? h('p', { class: 'hint', text: sub.charAt(0).toUpperCase() + sub.slice(1) }) : null);
    if (q.special === 'tree') sec.appendChild(tree(u.tree));
    if (q.special === 'explain') sec.appendChild(explain(u));
    if (q.special === 'cards') sec.appendChild(cards(u));
    if (q.special === 'mcqs') sec.appendChild(mcqs(u));
    if (q.special === 'trend') sec.appendChild(h('p', { class: 'muted', text: 'Older figures are kept on purpose. Say the year with the number: "that was the 2023-24 figure; it is now…"' }));
    if (q.blocks.length) sec.appendChild(blocks(q.blocks));
    sec.appendChild(h('button', {
      class: 'btn quiet gotit', type: 'button', text: done ? 'Done (click to undo)' : 'Got it',
      onclick: function () { markRead(u, q.id, !done); var y = window.scrollY; route(); window.scrollTo(0, y); },
    }));
    return sec;
  }

  function blocks(bs) {
    var wrap = h('div', { class: 'blocks' });
    var i = 0;
    while (i < bs.length) {
      var b = bs[i];
      if (b.t === 'li') {
        // A run of list items becomes nested <ul>/<ol> by depth.
        var run = [];
        while (i < bs.length && bs[i].t === 'li') run.push(bs[i++]);
        wrap.appendChild(list(run, 0));
        continue;
      }
      if (b.t === 'h') wrap.appendChild(rich('h3', b.s));
      else if (b.t === 'p') wrap.appendChild(rich('p', b.s));
      else if (b.t === 'quote') wrap.appendChild(rich('blockquote', b.s));
      else if (b.t === 'pre') wrap.appendChild(h('pre', { text: b.s }));
      else if (b.t === 'table') wrap.appendChild(table(b.rows));
      i++;
    }
    return wrap;
  }
  function list(items, depth) {
    var el = h(items[0].n ? 'ol' : 'ul');
    var j = 0;
    while (j < items.length) {
      var li = rich('li', items[j].s);
      j++;
      var kids = [];
      while (j < items.length && items[j].d > depth) kids.push(items[j++]);
      if (kids.length) li.appendChild(list(kids, depth + 1));
      el.appendChild(li);
    }
    return el;
  }
  function table(rows) {
    var head = rows[0];
    return h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, head.map(function (c) { return h('th', { text: plain(c) }); }))),
      h('tbody', null, rows.slice(1).map(function (r) { return h('tr', null, r.map(function (c, k) { return rich('td', c, { 'data-h': plain(head[k] || '') }); })); }))));
  }

  function tree(root) {
    function node(n, d) {
      var label = [h('span', { class: 'k', text: n.k }), n.a ? h('span', { class: 'a', text: ': ' + n.a }) : null];
      var pts = (n.pts || []).map(function (p) { return h('li', { class: 'a', text: p }); });
      if (!(n.kids && n.kids.length) && !pts.length) return h('li', null, label);
      return h('li', null, h('details', { open: d < 1 }, h('summary', null, label), h('ul', null, pts, (n.kids || []).map(function (k) { return node(k, d + 1); }))));
    }
    var openAll = h('button', {
      class: 'btn quiet', type: 'button', text: 'Open all',
      onclick: function () { wrap.querySelectorAll('details').forEach(function (x) { x.open = true; }); },
    });
    var wrap = h('div', null, h('div', { class: 'tree-root', text: root.k }), h('ul', { class: 'tree' }, (root.kids || []).map(function (k) { return node(k, 0); })), h('p', { style: 'margin-top:10px' }, openAll));
    return wrap;
  }

  function explain(u) {
    var key = 'book-explain-' + u.id, saved = load(key, {});
    return h('div', null,
      h('p', { class: 'hint', text: 'Write it as if teaching a Class 10 student, without looking. Then open the key points and tick the ones you said.' }),
      u.explain.map(function (e, i) {
        var box = h('div', { class: 'box', hidden: true });
        var btn = h('button', { class: 'btn quiet', type: 'button', style: 'margin-top:8px' });
        var ta = h('textarea', { 'aria-label': 'Your explanation ' + (i + 1), placeholder: 'In your own words…' });
        ta.value = saved[i] || '';
        function sync() { var ok = ta.value.trim().length >= 20; btn.disabled = !ok; btn.textContent = ok ? 'Show the key points' : 'Write a little first'; }
        ta.addEventListener('input', function () { saved[i] = ta.value; save(key, saved); sync(); });
        sync();
        var tally = h('small');
        function count() { tally.textContent = box.querySelectorAll('input:checked').length + ' of ' + e.keys.length + '. Missed ones are what to reread.'; }
        add(box, [h('h3', { text: 'Did you say…' }), h('div', { class: 'keys' }, e.keys.map(function (k) {
          return h('label', null, h('input', { type: 'checkbox', onchange: count }), rich('span', k));
        })), tally]);
        count();
        btn.addEventListener('click', function () { box.hidden = false; btn.hidden = true; });
        return h('div', { style: 'margin-top:20px' }, h('p', { class: 'label', text: KIND[e.kind] || e.kind }), rich('p', e.prompt), ta, btn, box);
      }));
  }

  function cards(u) {
    return h('div', { class: 'flash' },
      h('p', { class: 'hint', text: 'Say the answer out loud, then click to check. On the phone, one tap adds these to your revision deck.' }),
      u.cards.map(function (c, i) {
        var on = false;
        var body = rich('div', c.q);
        var tag = h('small', { text: 'click' });
        var b = h('button', { type: 'button', 'aria-label': plain(c.q) }, h('div', { class: 'row' }, h('span', { class: 'label', text: 'Card ' + (i + 1) + (c.refresh ? ', refresh with new data' : '') }), tag), body);
        b.addEventListener('click', function () {
          on = !on;
          var nb = rich('div', on ? c.a : c.q);
          b.replaceChild(nb, body); body = nb;
          tag.textContent = on ? 'answer' : 'click';
          b.classList.toggle('on', on);
        });
        return b;
      }));
  }

  function mcqs(u) {
    var picks = {};
    var wrap = h('div');
    var summary = h('div');
    function draw() {
      wrap.textContent = '';
      u.mcqs.forEach(function (m, i) {
        var shown = picks[i] !== undefined;
        add(wrap, h('div', { class: 'mcq' },
          h('p', { class: 'label', text: 'Prelims question ' + (i + 1) }), rich('p', m.q),
          m.options.map(function (o, j) {
            var cls = 'opt' + (shown && j === m.answer ? ' good' : shown && picks[i] === j ? ' mine' : '');
            return h('button', { class: cls, type: 'button', disabled: shown, 'aria-pressed': String(picks[i] === j), text: '(' + 'abcd'[j] + ') ' + o, onclick: function () { picks[i] = j; draw(); } });
          }),
          shown ? h('p', { class: 'why ' + (picks[i] === m.answer ? 'ok' : 'no') }, h('b', { text: picks[i] === m.answer ? 'Right. ' : 'The answer is (' + 'abcd'[m.answer] + '). ' }), m.why) : null));
      });
      summary.textContent = '';
      var n = Object.keys(picks).length;
      if (n === u.mcqs.length) {
        var right = u.mcqs.filter(function (m, i) { return picks[i] === m.answer; }).length;
        add(summary, h('div', { class: 'box ' + (right === n ? 'done' : 'amber') },
          h('h3', { text: right + ' of ' + n + ' right' }),
          h('small', { text: right === n ? 'Clean. Now try the Mains question below.' : 'Reread the parts behind the ones you missed, then try again tomorrow.' }),
          h('button', { class: 'btn quiet', type: 'button', style: 'margin-top:8px', text: 'Try again', onclick: function () { picks = {}; draw(); } })));
      }
    }
    draw();
    return h('div', null, wrap, summary);
  }

  function notFound() {
    setCrumbs([{ t: 'Books', href: '#/' }]);
    setSide(null);
    show([h('h1', { text: 'Not here' }), h('p', null, 'That page is not in the book yet. ', h('a', { href: '#/', text: 'Back to the books' }))], 'Not found');
  }

  // ---------- routing ----------
  function route() {
    var p = (location.hash || '#/').slice(2).split('/');
    if (p[0] === 's' && p[1]) return book(p[1]);
    if (p[0] === 'u' && p[1]) return unit(p[1], p[2]);
    return home();
  }

  // ---------- theme ----------
  var th = load('web-theme', null);
  if (th) document.documentElement.setAttribute('data-theme', th);
  document.getElementById('theme').addEventListener('click', function () {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark' || (!document.documentElement.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
    var t = dark ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    save('web-theme', t);
  });

  fetch('data/books.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) { DATA = d; window.addEventListener('hashchange', route); route(); })
    .catch(function () { main.textContent = ''; main.appendChild(h('p', { text: 'Could not load the book data. Reload the page to try again.' })); });
})();
