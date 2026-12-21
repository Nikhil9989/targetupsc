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
  // Slide decks (NotebookLM exports turned into images by scripts/build_decks.py). Read from GitHub first, so a
  // pushed deck shows up here and in the app without a redeploy; the copy deployed with the site is the fallback.
  var RAW = 'https://raw.githubusercontent.com/Nikhil9989/targetupsc/master/website/';
  var DECKS = [];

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
  function subjectOfBook(b) { return DATA.subjects.filter(function (s) { return s.books.indexOf(b) >= 0; })[0].id; }
  function decksFor(test) { return DECKS.filter(test); }
  function deckById(id) { return decksFor(function (d) { return d.id === id; })[0]; }
  function slideUrl(d, i) { return d.base + 'decks/' + d.subject + '/' + d.id + '/' + (i < 9 ? '0' : '') + (i + 1) + '.webp?v=' + d.v; }
  function deckName(d) { return d.label ? d.title + ' (' + d.label + ')' : d.title; }
  function loadDecks() {
    function get(base) {
      return fetch(base + 'data/decks.json', { cache: 'no-cache' })
        .then(function (r) { return r.ok ? r.json() : { decks: [] }; })
        .then(function (m) { return (m.decks || []).map(function (d) { d.base = base; return d; }); })
        .catch(function () { return []; });
    }
    return Promise.all([get(RAW), get('')]).then(function (two) {
      var seen = {};
      // The deployed copy first (served by this site); GitHub adds decks pushed since the last deploy.
      DECKS = two[1].concat(two[0]).filter(function (d) { if (seen[d.id]) return false; seen[d.id] = 1; return true; });
    });
  }
  /** Slide decks as one row of buttons: open to read through, or go straight to presenting. */
  function deckLinks(list, compact) {
    if (!list.length) return null;
    return h('div', { class: 'decks' + (compact ? ' compact' : '') }, list.map(function (d) {
      return h('div', { class: 'deck' },
        h('a', { class: 'deck-open', href: '#/d/' + d.id },
          h('img', { src: slideUrl(d, 0), alt: '', loading: 'lazy', width: d.w, height: d.h }),
          h('span', null, h('b', { text: d.label ? 'Slides: ' + d.label : 'Slides' }), h('small', { text: plural(d.slides, 'slide') }))),
        h('button', { class: 'btn primary', type: 'button', text: 'Present', onclick: function () { present(d, 0); } }));
    }));
  }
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
    var nb = document.getElementById('navbtn');
    if (!s) { shell.classList.remove('with-side'); nb.hidden = true; return; }
    shell.classList.add('with-side');
    nb.hidden = false;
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
    document.body.classList.remove('nav-open');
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
    show(h('div', { class: 'page' },
      // Hero: what the book is on the left, the one next action on the right (one focal point, goal-gradient).
      h('header', { class: 'hero' },
        h('div', null,
          h('p', { class: 'label', text: 'Ring ' + b.ring + ': the standard book' }),
          h('h1', { text: b.title }),
          h('p', { class: 'lede', text: b.publisher + ', ' + b.edition + ' edition. The book’s own data is as of ' + b.dataAsOf + '; units bring it up to date from official sources.' })),
        last && subjectOfUnit(last) === s ? continueCard(last) : continueCard(s.units[0], 'Start here')),
      h('div', { class: 'stats' },
        stat(s.units.length, 'units ready'), stat(done, 'finished'),
        stat(s.unitCoverage.taught + ' / ' + s.unitCoverage.entries, 'book sections taught')),
      h('section', { class: 'block' },
        h('h2', { text: 'Read it in three passes' }),
        h('p', { class: 'hint', text: 'Read one layer across all chapters before going deeper: the big picture first.' }),
        h('ol', { class: 'passes' }, Object.keys(s.layers).map(function (k) {
          var l = s.layers[k];
          return h('li', { class: 'l' + k }, h('span', { class: 'pass-n', text: 'Pass ' + k }), h('h3', { text: l.name }), h('p', { class: 'hint', text: l.what }), h('span', { class: 'pages', text: (b.pagesByLayer[k] || 0) + ' pages' }));
        }))),
      // Stages as one path down the page: a numbered marker per stage on a single line (a real sequence, so numbered).
      h('section', { class: 'block' },
        h('h2', { text: 'The path through the book' }),
        h('p', { class: 'hint', text: 'Start at stage 1. Each stage builds on the one before. Open a chapter to see its units and every section of the book.' }),
        h('ol', { class: 'path' }, b.stages.map(function (st, i) {
          var cu = [].concat.apply([], st.chapters.map(function (c) { return unitsForChapter(b, c.n); }));
          var cd = cu.filter(function (u) { return progress(u) >= 1; }).length;
          return h('li', { class: 'stage' + (cu.length && cd === cu.length ? ' fin' : '') },
            h('span', { class: 'stage-n', text: String(i + 1) }),
            h('div', { class: 'stage-body' },
              h('h3', { class: 'stage-name', text: st.name }),
              h('p', { class: 'hint', text: plural(st.chapters.length, 'chapter') + ', ' + plural(cu.length, 'unit') + (cd ? ', ' + cd + ' finished' : '') }),
              h('div', { class: 'chapters' }, st.chapters.map(function (c) { return chapter(b, c); }))));
        }))),
      h('section', { class: 'block' },
        h('h2', { text: 'Slide decks' }),
        (function () {
          var ds = decksFor(function (d) { return d.subject === s.id; });
          return ds.length ? [h('p', { class: 'hint', text: plural(ds.length, 'deck') + ' made from these units in NotebookLM. Open one to read it through, or present it full screen.' }),
            h('a', { class: 'btn quiet', href: '#/slides/' + s.id, text: 'See all slide decks' })]
            : h('p', { class: 'hint', text: 'No decks yet. Make one in NotebookLM from a unit (exports/notebooklm/README.md), download it as PDF, and add it with scripts/build_decks.py.' });
        })()),
      s.thin.length ? h('section', { class: 'block' },
        h('h2', { text: 'Where the book is thin' }),
        h('p', { class: 'hint', text: 'Syllabus lines it covers lightly, and where the units fill them from.' }),
        h('div', { class: 'thin' }, s.thin.map(function (t) { return h('div', null, h('h3', { text: t.need }), h('p', { class: 'hint', text: 'Fill from: ' + t.fill })); }))) : null,
      why([
        ['Stages as one path, core first', 'New ideas stick when they hang on ones you already have (advance organiser, schema building).'],
        ['Chapters closed until opened', 'One chapter at a time keeps the page light (progressive disclosure, cognitive load).'],
        ['Three passes side by side', 'You see the whole plan at once and what to leave for a later pass (spiral curriculum).'],
        ['Continue at the top', 'Picking up where you stopped is one click, and a part-filled bar pulls you to finish (Zeigarnik, goal-gradient).'],
      ])), s.title);
  }

  function chapter(b, c) {
    var us = unitsForChapter(b, c.n);
    var row = b.toc.filter(function (r) { return r[0] === c.n; })[0];
    var d = h('details', { class: 'chapter' },
      h('summary', null,
        h('span', { class: 'num' + (us.length ? ' has' : ''), text: c.n }),
        h('span', null, h('h3', { text: c.title }), h('small', { text: c.pages + ' pages, ' + (us.length ? plural(us.length, 'unit') + ' ready' : 'units coming') + (c.needs.length ? '. Read after chapter ' + c.needs.join(', ') : '') }))));
    var inner = h('div', { class: 'inner' },
      deckLinks(decksFor(function (d) { return d.subject === subjectOfBook(b) && d.chapter === Number(c.n) && !d.unit; }), true),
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
    var parts = u.sections.filter(function (q) { return q.group === g.id; });
    var pr = progress(u);
    var facts = h('dl', { class: 'facts' },
      fact('Syllabus', u.syllabus.map(function (t) { return h('span', { text: s.topicTitles[t] || t }); })),
      u.ring1.length ? fact('Read first', 'NCERT ' + u.ring1.join('; ')) : null,
      u.buildsOn.length ? fact('Builds on', u.buildsOn.join(', ')) : null,
      fact('Time', u.time),
      fact('Facts checked', u.checked));
    var reading = h('div', { class: 'reading' },
      // One cover per screen: the unit's name and how far you are, in the chakra blue (visual system).
      h('header', { class: 'cover' },
        h('p', { class: 'label', text: 'Pages ' + u.pages + ', book sections ' + u.bookSections[0] + ' to ' + u.bookSections[u.bookSections.length - 1] }),
        h('h1', { text: u.title }),
        h('div', { class: 'cover-prog' }, bar(pr), h('span', { text: read.length + ' of ' + u.sections.length + ' parts done' }))),
      deckLinks(decksFor(function (d) { return d.unit === u.id; })),
      // Reference facts closed on a phone and a narrow desk; on a wide screen they sit in the right rail instead.
      h('details', { class: 'about' }, h('summary', { text: 'About this unit: syllabus, what to read first, time' }), facts.cloneNode(true)),
      steps(u, g, read),
      h('p', { class: 'step-hint' }, h('b', { text: 'Step ' + (gi + 1) + ' of 4. ' }), g.hint + '.'),
      parts.map(function (q, k) { return part(u, q, read.indexOf(q.id) >= 0, k, parts.length); }),
      h('div', { class: 'step-end' },
        next ? [h('p', { class: 'hint', text: 'That is step ' + (gi + 1) + '. Next: ' + next.hint.charAt(0).toLowerCase() + next.hint.slice(1) + '.' }),
          h('a', { class: 'btn next', href: '#/u/' + u.id + '/' + next.id, text: 'Go to ' + next.title })]
          : [h('p', { class: 'hint', text: 'That is the whole unit. Come back tomorrow for the cards, then move on.' }),
            nextUnit(s, u) ? h('a', { class: 'btn next', href: '#/u/' + nextUnit(s, u).id, text: 'Next unit' }) : null,
            h('a', { class: 'btn quiet', href: '#/s/' + s.id, text: 'Back to the book' })]),
      why([
        ['Four steps, one on screen', 'Fifteen parts at once is a wall; four steps are startable (chunking, cognitive load).'],
        ['A step bar that fills', 'Seeing how close the end is makes you finish (goal-gradient, endowed progress).'],
        ['Words and a story before definitions', 'A plain picture first gives the exact terms something to attach to (advance organiser, concrete before abstract).'],
        ['Parts listed beside the text', 'You always know where you are and what is left, without scrolling (orientation, cognitive load).'],
        ['Explain it back before the answers', 'Producing it shows what you really know (Feynman technique, generation effect).'],
      ]));
    var rail = h('aside', { class: 'rail', 'aria-label': 'In this step' },
      h('p', { class: 'rail-title', text: 'In this step' }),
      h('ol', { class: 'rail-parts' }, parts.map(function (q) {
        return h('li', { class: read.indexOf(q.id) >= 0 ? 'fin' : null }, h('a', { href: '#/u/' + u.id + '/' + g.id, 'data-part': q.id, text: shortTitle(q.title),
          onclick: function (e) { e.preventDefault(); var t = document.getElementById(q.id); if (t) t.scrollIntoView({ block: 'start' }); } }));
      })),
      h('p', { class: 'rail-title', text: 'About this unit' }), facts);
    show(h('div', { class: 'unit-grid' }, reading, rail), u.title);
    spy(rail);
  }

  function shortTitle(t) { return t.replace(/\s*\(.*\)\s*$/, ''); }
  function nextUnit(s, u) { var i = s.units.indexOf(u); return s.units[i + 1]; }

  /** The four steps as one bar: a filled circle for done, the current one in blue, a line joining them. */
  function steps(u, g, read) {
    return h('nav', { class: 'steps', 'aria-label': 'Steps in this unit' }, GROUPS.map(function (x, i) {
      var ss = u.sections.filter(function (q) { return q.group === x.id; });
      var dn = ss.filter(function (q) { return read.indexOf(q.id) >= 0; }).length;
      var cls = 'step' + (x === g ? ' now' : '') + (dn === ss.length ? ' fin' : '');
      return h('a', { class: cls, href: '#/u/' + u.id + '/' + x.id, 'aria-current': x === g ? 'step' : null, 'aria-label': x.title + ', ' + dn + ' of ' + ss.length + ' done' },
        h('span', { class: 'step-dot', text: dn === ss.length ? '✓' : String(i + 1) }),
        h('span', { class: 'step-name', text: x.title }),
        h('span', { class: 'step-count', text: dn + ' of ' + ss.length }));
    }));
  }

  /** Marks the part you are reading in the rail. Only changes a highlight, no motion. */
  var spyObs = null;
  function spy(rail) {
    if (spyObs) spyObs.disconnect();
    if (!('IntersectionObserver' in window)) return;
    spyObs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        rail.querySelectorAll('a[data-part]').forEach(function (a) { a.classList.toggle('here', a.getAttribute('data-part') === e.target.id); });
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    main.querySelectorAll('section.part').forEach(function (x) { spyObs.observe(x); });
  }

  function fact(k, v) { return h('div', null, h('dt', { text: k }), h('dd', null, v)); }

  function part(u, q, done, k, n) {
    var title = shortTitle(q.title);
    var sub = (q.title.match(/\((.*)\)\s*$/) || [])[1];
    var sec = h('section', { class: 'part' + (done ? ' fin' : ''), id: q.id },
      h('header', null,
        h('p', { class: 'part-n', text: 'Part ' + (k + 1) + ' of ' + n }),
        h('h2', { text: title }),
        sub ? h('p', { class: 'hint', text: sub.charAt(0).toUpperCase() + sub.slice(1) }) : null));
    if (q.special === 'tree') sec.appendChild(tree(u.tree));
    if (q.special === 'explain') sec.appendChild(explain(u));
    if (q.special === 'cards') sec.appendChild(cards(u));
    if (q.special === 'mcqs') sec.appendChild(mcqs(u));
    if (q.special === 'trend') sec.appendChild(h('p', { class: 'hint', text: 'Older figures are kept on purpose. Say the year with the number: "that was the 2023-24 figure; it is now…"' }));
    if (q.blocks.length) sec.appendChild(blocks(q.blocks));
    sec.appendChild(h('footer', { class: 'part-end' },
      h('button', {
        class: 'btn ' + (done ? 'quiet' : 'primary'), type: 'button', text: done ? 'Done. Click to undo' : 'Got it',
        onclick: function () { markRead(u, q.id, !done); var y = window.scrollY; route(); window.scrollTo(0, y); },
      }),
      h('span', { class: 'hint', text: done ? 'Marked as understood' : 'Click when you could explain this part to someone' })));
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

  // ---------- slide decks ----------
  function slides(sid) {
    var s = DATA.subjects.filter(function (x) { return x.id === sid; })[0];
    if (!s) return notFound();
    var b = s.books[0];
    setCrumbs([{ t: 'Books', href: '#/' }, { t: s.title, href: '#/s/' + s.id }, { t: 'Slide decks' }]);
    setSide(s, null);
    var ds = decksFor(function (d) { return d.subject === s.id; });
    var chs = [];
    ds.forEach(function (d) { if (chs.indexOf(d.chapter) < 0) chs.push(d.chapter); });
    show(h('div', { class: 'page' },
      h('p', { class: 'label', text: b.title }),
      h('h1', { text: 'Slide decks' }),
      h('p', { class: 'lede', text: 'Read a deck through at your own pace, or press Present to show it full screen. Arrow keys or a tap on either side move between slides.' }),
      ds.length ? chs.map(function (n) {
        var c = [].concat.apply([], b.stages.map(function (st) { return st.chapters; })).filter(function (x) { return Number(x.n) === n; })[0];
        return h('section', { class: 'block' },
          h('h2', { text: 'Chapter ' + n + (c ? ': ' + c.title : '') }),
          ds.filter(function (d) { return d.chapter === n; }).map(function (d) {
            return h('div', { class: 'deck-row' }, h('h3', { text: deckName(d) }), deckLinks([d], true));
          }));
      }) : h('p', { class: 'box', text: 'No decks yet. Make one in NotebookLM from a unit, download it as PDF, and add it with scripts/build_decks.py.' })), 'Slide decks');
  }

  function deck(id, at) {
    var d = deckById(id);
    if (!d) return notFound();
    var s = DATA.subjects.filter(function (x) { return x.id === d.subject; })[0];
    var u = d.unit ? unitById(d.unit) : null;
    var i = Math.max(0, Math.min(d.slides - 1, (parseInt(at, 10) || 1) - 1));
    setCrumbs([{ t: 'Books', href: '#/' }, s ? { t: s.title, href: '#/s/' + s.id } : null, u ? { t: u.title, href: '#/u/' + u.id } : null, { t: 'Slides' }].filter(Boolean));
    setSide(s, u);
    var img = h('img', { class: 'slide', alt: '', width: d.w, height: d.h });
    var count = h('span', { class: 'count', 'aria-live': 'polite' });
    var strip = h('ol', { class: 'thumbs', 'aria-label': 'All slides' });
    var prev = h('button', { class: 'nav prev', type: 'button', 'aria-label': 'Previous slide', text: '‹', onclick: function () { go(i - 1); } });
    var next = h('button', { class: 'nav next', type: 'button', 'aria-label': 'Next slide', text: '›', onclick: function () { go(i + 1); } });
    for (var k = 0; k < d.slides; k++) (function (k) {
      strip.appendChild(h('li', null, h('button', { type: 'button', 'aria-label': 'Slide ' + (k + 1), onclick: function () { go(k); } },
        h('img', { src: slideUrl(d, k), alt: '', loading: 'lazy', width: d.w, height: d.h }), h('span', { text: String(k + 1) }))));
    })(k);
    function go(n) {
      i = Math.max(0, Math.min(d.slides - 1, n));
      img.src = slideUrl(d, i);
      img.alt = 'Slide ' + (i + 1) + ' of ' + d.slides;
      count.textContent = (i + 1) + ' / ' + d.slides;
      prev.disabled = i === 0; next.disabled = i === d.slides - 1;
      strip.querySelectorAll('li').forEach(function (li, j) { li.classList.toggle('here', j === i); if (j === i && li.scrollIntoView) li.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
      history.replaceState(null, '', '#/d/' + d.id + '/' + (i + 1));
      [i - 1, i + 1].forEach(function (j) { if (j >= 0 && j < d.slides) new Image().src = slideUrl(d, j); });
    }
    show(h('div', { class: 'viewer' },
      h('p', { class: 'label', text: (d.label ? d.label + ' deck, ' : '') + plural(d.slides, 'slide') + ', made ' + d.made }),
      h('h1', { text: d.title }),
      h('div', { class: 'slidebox' }, img, prev, next),
      h('div', { class: 'bar-row' }, count,
        h('span', { class: 'keys', text: '← → to move, F to present' }),
        h('button', { class: 'btn primary', type: 'button', text: 'Present', onclick: function () { present(d, i); } })),
      strip,
      u ? h('p', { class: 'hint' }, 'Check every number against the unit: ', h('a', { href: '#/u/' + u.id + '/deeper', text: 'live data in ' + u.title })) : null), d.title + ', slides');
    go(i);
    swipe(main.querySelector('.slidebox'), function (dir) { go(i + dir); });
    keyHandler = function (e) {
      if (document.querySelector('.present')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); go(i + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(i - 1); }
      else if (e.key === 'f' || e.key === 'F') present(d, i);
    };
  }
  var keyHandler = null;
  /** A horizontal swipe of more than 40 px: dir is +1 for the next slide, -1 for the previous one. */
  function swipe(el, fn) {
    var x0 = null, y0 = null;
    el.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', function (e) {
      if (x0 == null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { fn(dx < 0 ? 1 : -1); if (e.cancelable) e.preventDefault(); }
    });
  }
  document.addEventListener('keydown', function (e) { if (keyHandler && location.hash.indexOf('#/d/') === 0) keyHandler(e); });

  /**
   * Full-screen presenting: black around the slide, nothing else. Keys (arrows, space, Page Up/Down as sent by a
   * clicker, Home, End, B for a black screen), a tap on the right or left half, or a swipe. Controls fade after 2 s.
   */
  function present(d, start) {
    var i = start || 0, black = false, idle = null;
    var img = h('img', { alt: '' });
    var count = h('span', { class: 'count' });
    var prog = h('i');
    var ctl = h('div', { class: 'ctl' },
      h('button', { type: 'button', 'aria-label': 'Previous slide', text: '‹', onclick: function (e) { e.stopPropagation(); go(i - 1); } }),
      count,
      h('button', { type: 'button', 'aria-label': 'Next slide', text: '›', onclick: function (e) { e.stopPropagation(); go(i + 1); } }),
      h('button', { type: 'button', class: 'x', text: 'Exit', onclick: function (e) { e.stopPropagation(); close(); } }));
    var root = h('div', { class: 'present', role: 'dialog', 'aria-label': d.title + ', presenting', tabindex: '-1' }, img, h('div', { class: 'prog' }, prog), ctl);
    function go(n) {
      i = Math.max(0, Math.min(d.slides - 1, n));
      black = false; root.classList.remove('black');
      img.src = slideUrl(d, i);
      img.alt = 'Slide ' + (i + 1) + ' of ' + d.slides;
      count.textContent = (i + 1) + ' / ' + d.slides;
      prog.style.width = ((i + 1) / d.slides * 100) + '%';
      [i + 1, i + 2].forEach(function (j) { if (j < d.slides) new Image().src = slideUrl(d, j); });
    }
    function wake() { root.classList.add('awake'); clearTimeout(idle); idle = setTimeout(function () { root.classList.remove('awake'); }, 2000); }
    function key(e) {
      var k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter' || k === 'n') go(i + 1);
      else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || k === 'Backspace' || k === 'p') go(i - 1);
      else if (k === 'Home') go(0);
      else if (k === 'End') go(d.slides - 1);
      else if (k === 'b' || k === 'B' || k === '.') { black = !black; root.classList.toggle('black', black); }
      else if (k === 'Escape' || k === 'q') return close();
      else return;
      e.preventDefault(); e.stopPropagation();
    }
    function close() {
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      root.remove();
      document.body.classList.remove('presenting');
      if (location.hash.indexOf('#/d/' + d.id) === 0) route2(i);
    }
    function onFs() { if (!document.fullscreenElement && root.isConnected && root.dataset.fs) close(); }
    swipe(root, function (dir) { wake(); go(i + dir); });
    root.addEventListener('click', function (e) { wake(); go(i + (e.clientX > window.innerWidth / 3 ? 1 : -1)); });
    root.addEventListener('mousemove', wake);
    document.addEventListener('keydown', key, true);
    document.addEventListener('fullscreenchange', onFs);
    document.body.appendChild(root);
    document.body.classList.add('presenting');
    // Full screen, and on a phone turn to landscape so the slide fills it (Android Chrome allows this once full screen).
    if (root.requestFullscreen) root.requestFullscreen().then(function () {
      root.dataset.fs = '1';
      if (screen.orientation && screen.orientation.lock && d.w > d.h && matchMedia('(pointer: coarse)').matches) screen.orientation.lock('landscape').catch(function () {});
    }).catch(function () {});
    root.focus();
    go(i); wake();
  }
  /** Back on the reading view after presenting, at the slide you stopped on. */
  function route2(i) { if (location.hash.indexOf('#/d/') === 0) { var p = location.hash.slice(2).split('/'); deck(p[1], i + 1); } }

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
    if (p[0] === 'd' && p[1]) return deck(p[1], p[2]);
    if (p[0] === 'slides' && p[1]) return slides(p[1]);
    return home();
  }

  // ---------- contents drawer (phone and narrow screens) ----------
  document.getElementById('navbtn').addEventListener('click', function () { document.body.classList.toggle('nav-open'); });
  side.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) document.body.classList.remove('nav-open'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.body.classList.remove('nav-open'); });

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
    .then(function (d) { DATA = d; return loadDecks(); })
    .then(function () { window.addEventListener('hashchange', route); route(); })
    .catch(function () { main.textContent = ''; main.appendChild(h('p', { text: 'Could not load the book data. Reload the page to try again.' })); });
})();
