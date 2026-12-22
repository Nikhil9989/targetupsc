/*
 * Lays a deck out as 1600 x 900 slides. Blocks flow onto a slide until it is full, then onto a new one with the
 * same heading ("continued"); a table that is too long splits by rows (header repeated), a long paragraph or point by
 * sentences, a board diagram shrinks to fit. Text goes in through textContent; only **bold** is kept.
 */
(function () {
  'use strict';
  var D = window.DECK, deck = document.getElementById('deck');

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) rich(e, text);
    return e;
  }
  /** **bold** kept, [text](url) shown as its text. */
  function rich(e, s) {
    String(s).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').split(/(\*\*[^*]+\*\*)/).forEach(function (x) {
      if (!x) return;
      if (x.slice(0, 2) === '**' && x.slice(-2) === '**') { var b = document.createElement('b'); b.textContent = x.slice(2, -2); e.appendChild(b); }
      else e.appendChild(document.createTextNode(x));
    });
  }

  var slides = [];
  function slide(cls) {
    var s = el('section', 'slide' + (cls ? ' ' + cls : ''));
    deck.appendChild(s);
    slides.push(s);
    return s;
  }
  function frame(kicker, title, cont) {
    var s = slide();
    s.appendChild(el('p', 'kicker', kicker));
    var h = el('h1', null, title);
    if (cont) h.appendChild(el('span', 'cont', 'continued'));
    s.appendChild(h);
    var body = el('div', 'body');
    s.appendChild(body);
    // The footer is there from the start, so the space it takes is known while slides fill.
    var f = el('div', 'foot');
    f.appendChild(el('span', null, D.meta.foot));
    f.appendChild(el('span', 'n', '00 / 00'));
    s.appendChild(f);
    return body;
  }
  var full = function (body) { return body.scrollHeight > body.clientHeight + 1; };

  function block(b) {
    if (b.t === 'h') return el('h3', null, b.s);
    if (b.t === 'quote') return el('blockquote', null, b.s);
    if (b.t === 'pre') { var p = document.createElement('pre'); p.textContent = b.s; return p; }
    if (b.t === 'table') return table(b.rows[0], b.rows.slice(1));
    if (b.t === 'li') {
      var li = el('div', 'li d' + Math.min(b.d || 0, 2) + (b.n ? ' num' : '') + (b.more ? ' more' : ''), b.s);
      if (b.n) li.setAttribute('data-n', b.n + '.');
      return li;
    }
    return el('p', /^Sources?( for [^:]*)?:/.test(b.s) ? 'src' : null, b.s);
  }
  function table(head, rows) {
    var t = document.createElement('table'), tr = document.createElement('tr');
    head.forEach(function (c) { tr.appendChild(el('th', null, String(c).replace(/\*\*/g, ''))); });
    var th = document.createElement('thead'); th.appendChild(tr); t.appendChild(th);
    var tb = document.createElement('tbody');
    rows.forEach(function (r) { var x = document.createElement('tr'); r.forEach(function (c) { x.appendChild(el('td', null, c)); }); tb.appendChild(x); });
    t.appendChild(tb);
    return t;
  }
  function free(body) { var l = body.lastElementChild; return l ? body.clientHeight - (l.offsetTop - body.offsetTop + l.offsetHeight) : body.clientHeight; }
  function isLabel(x) { return x.tagName === 'H3' || (x.tagName === 'P' && x.children.length === 1 && x.firstChild.tagName === 'B' && x.textContent === x.firstChild.textContent); }
  function sentences(s) { return s.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)\s*/g) || [s]; }

  function section(sec) {
    if (sec.divider) {
      var d = slide('divider');
      d.appendChild(el('p', 'kicker', sec.kicker));
      d.appendChild(el('h1', null, sec.title));
      return;
    }
    var body = frame(sec.kicker, sec.title, false);
    var cont = function () { body = frame(sec.kicker, sec.title, true); };
    if (sec.tree) return tree(body, sec.tree);
    var queue = sec.blocks.slice();
    while (queue.length) {
      var b = queue.shift(), e = block(b);
      body.appendChild(e);
      if (!full(body)) continue;
      body.removeChild(e);
      var splittable = (b.t === 'table' && b.rows.length > 2) || ((b.t === 'p' || b.t === 'li') && sentences(b.s).length > 1);
      if (body.children.length && !(splittable && free(body) > 0.3 * body.clientHeight)) {
        // A heading or a bold label line never sits alone at the foot of a slide: it moves on with its block.
        var carry = [];
        while (body.lastElementChild && isLabel(body.lastElementChild)) carry.unshift(body.removeChild(body.lastElementChild));
        if (body.children.length) {
          cont();
          carry.forEach(function (c) { body.appendChild(c); });
          body.appendChild(e);
          if (!full(body)) continue;
          body.removeChild(e);
        } else carry.forEach(function (c) { body.appendChild(c); });
      }
      // Split it across this slide and the next.
      if (splittable && b.t === 'table') {
        var head = b.rows[0], rows = b.rows.slice(1), take = rows.length - 1, t = null;
        for (; take >= 1; take--) {
          t = table(head, rows.slice(0, take));
          body.appendChild(t);
          if (!full(body)) break;
          body.removeChild(t);
        }
        if (take < 1) { cont(); queue.unshift(b); continue; }
        // Never leave one lonely row for the next slide.
        if (rows.length - take === 1 && take > 2) { body.removeChild(t); take--; body.appendChild(table(head, rows.slice(0, take))); }
        queue.unshift({ t: 'table', rows: [head].concat(rows.slice(take)) });
        cont();
      } else if (splittable) {
        var ss = sentences(b.s), k = ss.length - 1, x = null;
        for (; k >= 1; k--) {
          x = block(Object.assign({}, b, { s: ss.slice(0, k).join('') }));
          body.appendChild(x);
          if (!full(body)) break;
          body.removeChild(x);
        }
        if (k < 1) { if (body.children.length) { cont(); queue.unshift(b); continue; } k = 1; body.appendChild(block(Object.assign({}, b, { s: ss[0] }))); }
        queue.unshift(Object.assign({}, b, { s: ss.slice(k).join(''), n: null, more: true }));
        cont();
      } else {
        if (body.children.length && !isLabel(body.lastElementChild)) cont();
        // A board diagram or one huge sentence: shrink it until it fits.
        body.appendChild(e);
        var size = parseFloat(getComputedStyle(e).fontSize);
        while (full(body) && size > 13) { size -= 1; e.style.fontSize = size + 'px'; }
        if (b.t === 'pre') { while (e.scrollWidth > e.clientWidth + 1 && size > 12) { size -= 1; e.style.fontSize = size + 'px'; } }
      }
    }
  }

  function tree(body, root) {
    var wrap = el('div', 'tree');
    wrap.appendChild(el('div', 'root', root.k));
    var kids = root.kids || [], grid = el('div', 'cols');
    // Up to four branches side by side; more go into two rows, so no column gets too thin to read.
    grid.style.gridTemplateColumns = 'repeat(' + (kids.length <= 4 ? kids.length : Math.ceil(kids.length / 2)) + ', minmax(0, 1fr))';
    wrap.appendChild(grid);
    kids.forEach(function (c) {
      var col = el('div', 'col');
      col.appendChild(label('k', c));
      (c.kids || []).forEach(function (g) {
        var n1 = el('div', 'n1'); n1.appendChild(label('k', g)); col.appendChild(n1);
        (g.kids || []).forEach(function (h) { var n2 = el('div', 'n2'); n2.appendChild(label('k', h)); col.appendChild(n2); });
      });
      grid.appendChild(col);
    });
    body.appendChild(wrap);
    var size = 25;
    var over = function () { return full(body) || [].some.call(wrap.querySelectorAll('.col'), function (c) { return c.scrollHeight > c.clientHeight + 1; }); };
    while (over() && size > 14) { size -= 1; wrap.style.fontSize = size + 'px'; }
  }
  function label(cls, n) {
    var d = el('div');
    d.appendChild(el('span', cls, n.k));
    if (n.a) d.appendChild(el('span', 'a', ': ' + n.a));
    return d;
  }

  function cover() {
    var c = slide('cover');
    c.appendChild(el('p', 'kicker', D.meta.kicker));
    c.appendChild(el('h1', null, D.meta.title));
    c.appendChild(el('p', 'sub', D.meta.sub));
    c.appendChild(el('p', 'checked', 'Figures checked on ' + D.meta.checked + '. Every number is copied from the unit.'));
  }

  document.fonts.ready.then(function () {
    cover();
    D.sections.forEach(section);
    // Footer and progress line on every slide, now that the count is known.
    slides.forEach(function (s, i) {
      var n = s.querySelector('.foot .n');
      if (n) n.textContent = (i + 1) + ' / ' + slides.length;
      var bar = el('div', 'bar'), fill = el('i');
      fill.style.width = ((i + 1) / slides.length * 100) + '%';
      bar.appendChild(fill);
      s.appendChild(bar);
    });
    // Anything still cut off is reported by the renderer.
    window.DECK_WARN = slides.map(function (s, i) { var b = s.querySelector('.body'); return b && full(b) ? i + 1 : 0; }).filter(Boolean);
    window.DECK_READY = true;
  });
})();
