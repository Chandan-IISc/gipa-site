/* Lecture library (Resources > YouTube Channel).
   A client-side browser for data/lectures/lectures-data.json, which tools/lectures/ rebuilds every day
   from the GIPA Live Events channel. No dependencies. Filters are AND across groups and OR within one.
   The state of the search and filters is mirrored into the address (?q=...), so a view can be shared.
   A lecture plays inside the page (privacy-friendly YouTube embed, loaded only when a lecture is chosen).
   Note: titles can be in Kannada, so nothing here uses letter-spacing or upper-case. */
(function () {
  'use strict';

  var root = document.getElementById('lecture-library');
  if (!root) return;
  var panel = document.getElementById('panel-youtube');

  var DATA_URL = 'data/lectures/lectures-data.json';
  var PAGE = 20;
  var DEFAULT_SORT = 'recent';
  var LATEST = 6;

  var $ = function (s, el) { return (el || root).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); };
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Kannada script -> Roman (approximate), so "ಕುವೆಂಪು" finds "Kuvempu" and Kannada titles can be found by Roman spelling. */
  var K_IND = { 'ಅ': 'a', 'ಆ': 'aa', 'ಇ': 'i', 'ಈ': 'ii', 'ಉ': 'u', 'ಊ': 'uu', 'ಋ': 'ru', 'ಎ': 'e', 'ಏ': 'ee', 'ಐ': 'ai', 'ಒ': 'o', 'ಓ': 'oo', 'ಔ': 'au' };
  var K_SIGN = { 'ಾ': 'aa', 'ಿ': 'i', 'ೀ': 'ii', 'ು': 'u', 'ೂ': 'uu', 'ೃ': 'ru', 'ೆ': 'e', 'ೇ': 'ee', 'ೈ': 'ai', 'ೊ': 'o', 'ೋ': 'oo', 'ೌ': 'au' };
  var K_CON = { 'ಕ': 'k', 'ಖ': 'kh', 'ಗ': 'g', 'ಘ': 'gh', 'ಙ': 'ng', 'ಚ': 'ch', 'ಛ': 'chh', 'ಜ': 'j', 'ಝ': 'jh', 'ಞ': 'ny', 'ಟ': 't', 'ಠ': 'th', 'ಡ': 'd', 'ಢ': 'dh',
    'ಣ': 'n', 'ತ': 't', 'ಥ': 'th', 'ದ': 'd', 'ಧ': 'dh', 'ನ': 'n', 'ಪ': 'p', 'ಫ': 'ph', 'ಬ': 'b', 'ಭ': 'bh', 'ಮ': 'm', 'ಯ': 'y', 'ರ': 'r', 'ಱ': 'r', 'ಲ': 'l',
    'ವ': 'v', 'ಶ': 'sh', 'ಷ': 'sh', 'ಸ': 's', 'ಹ': 'h', 'ಳ': 'l', 'ೞ': 'l' };
  var HAS_KN = /[\u0c80-\u0cff]/;
  function knToRoman(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i), nx = s.charAt(i + 1);
      if (K_CON[c]) {
        out += K_CON[c];
        if (K_SIGN[nx]) { out += K_SIGN[nx]; i++; }
        else if (nx === '್') { i++; }
        else out += 'a';
      } else if (K_IND[c]) out += K_IND[c];
      else if (c === 'ಂ') out += /[ಪಫಬಭಮ]/.test(nx) ? 'm' : 'n';
      else if (c === 'ಃ') out += 'h';
      else if (c === '್' || c === '಼') { /* ignore */ }
      else out += c;
    }
    return out;
  }

  /* Loose transliteration folding so "Geete", "Gita", "Upanishad", "Upanishat" and "Valmeeki" all meet. */
  function fold(s) {
    s = String(s);
    if (HAS_KN.test(s)) s = knToRoman(s);
    s = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    s = s.replace(/[^a-z0-9 ]+/g, ' ');
    s = s.replace(/(sh|ch|th|dh|bh|kh|gh|ph|jh)/g, function (m) { return m.charAt(0); })
      .replace(/w/g, 'v').replace(/aa/g, 'a').replace(/ee|ii/g, 'i').replace(/oo|uu/g, 'u')
      .replace(/e/g, 'i').replace(/o/g, 'u').replace(/d/g, 't');
    return s.replace(/\s+/g, ' ').trim();
  }
  /* word-prefix match: every query token must start some word of the haystack */
  function hasWord(hay, tok) { return (' ' + hay).indexOf(' ' + tok) >= 0; }

  var D = null;             // loaded data
  var S = [];               // series (with derived fields)
  var st = {                // UI state
    q: '', cat: -1, sub: '', sp: [], ab: [], wk: [], tg: [], fm: [], y0: '', y1: '',
    sort: DEFAULT_SORT, view: 'series', limit: PAGE
  };
  var sortTouched = false;
  var expanded = {};        // facet key -> show-all flag
  var facetText = {};       // facet key -> filter-box text
  var qTokens = [];

  /* ---------- helpers ---------- */
  function fmtNum(n) { return n.toLocaleString('en-IN'); }
  function fmtDur(min) {
    if (!min) return '';
    if (min < 60) return min + ' min';
    var h = Math.floor(min / 60), m = min % 60;
    return h + ' h' + (m ? ' ' + m + ' m' : '');
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(iso, monthOnly) {
    if (!iso) return '';
    var p = iso.split('-');
    if (monthOnly) return MON[+p[1] - 1] + ' ' + p[0];
    return (+p[2]) + ' ' + MON[+p[1] - 1] + ' ' + p[0];
  }
  function yr(iso) { return iso ? +iso.slice(0, 4) : 0; }
  function ytUrl(id) { return 'https://www.youtube.com/watch?v=' + id; }

  /* YouTube titles often begin "Day - 2/5  Real title"; show the real title and keep the position as "(2/5)". */
  var DAY_RE = /^\s*Dayv?(?:\s*-+)*\s*(?:(\d+)\s*\/\s*(\d+))?(?:\s*-+)*\s*/i;
  function dispTitle(t) {
    var m = DAY_RE.exec(t);
    if (!m) return t.replace(/\s+/g, ' ').trim();
    var rest = t.slice(m[0].length).replace(/\s+/g, ' ').trim();
    if (!rest) return t.replace(/\s+/g, ' ').trim();
    return (m[1] && m[2] && m[2] !== '1' && !/part/i.test(rest)) ? rest + ' (' + m[1] + '/' + m[2] + ')' : rest;
  }
  var PLAY_ICON = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/></svg>';

  /* ---------- page skeleton ---------- */
  function skeleton() {
    root.innerHTML =
      '<div class="lib-latest" id="lib-latest" hidden></div>' +
      '<div class="lib-stats" id="lib-stats" aria-hidden="true"></div>' +
      '<div class="lib-search">' +
      '<label class="visually-hidden" for="lib-q">Search the lectures</label>' +
      '<input id="lib-q" type="search" placeholder="Search a speaker, kavi, text or topic, e.g. “Kuvempu”, “Raghuvamsha”" autocomplete="off" spellcheck="false">' +
      '<button type="button" class="btn ghost" id="lib-filters-toggle" aria-expanded="false" aria-controls="lib-facets">Filters</button>' +
      '</div>' +
      '<div class="lib">' +
      '<aside class="lib-facets" id="lib-facets" aria-label="Filters"></aside>' +
      '<section class="lib-results" aria-labelledby="lib-results-heading">' +
      '<div class="lib-bar"><h4 id="lib-results-heading" class="lib-count" aria-live="polite">Loading the lecture library…</h4>' +
      '<div class="lib-controls">' +
      '<div class="lib-seg" role="group" aria-label="View">' +
      '<button type="button" data-view="series" aria-pressed="true">Series</button>' +
      '<button type="button" data-view="lectures" aria-pressed="false">Individual lectures</button></div>' +
      '<label class="visually-hidden" for="lib-sort">Sort by</label>' +
      '<select id="lib-sort" class="select">' +
      '<option value="recent">Newest upload</option><option value="views">Most viewed</option>' +
      '<option value="lecturenew">Newest lecture date</option><option value="oldest">Oldest lecture date</option>' +
      '<option value="title">Title A–Z</option><option value="size">Most lectures</option>' +
      '<option value="long">Longest total time</option></select></div></div>' +
      '<div class="lib-active" id="lib-active" aria-label="Active filters"></div>' +
      '<div id="lib-list" class="lib-list"></div>' +
      '<div class="lib-more" id="lib-more"></div>' +
      '<p class="lib-copy" id="lib-copy-row" hidden><button type="button" class="lib-link" id="lib-copy-link">Copy a link to this filtered view</button>' +
      '<span id="lib-copy-msg" aria-live="polite"></span></p>' +
      '</section></div>' +
      '<p class="lib-foot">Speaker and topic tags are compiled automatically from the titles, playlists and descriptions on the channel, ' +
      'so a few may be imperfect. The library is refreshed every day; last refreshed <span id="lib-gen">…</span>.</p>';
  }

  /* ---------- load ---------- */
  function load() {
    skeleton();
    fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      D = data;
      prepare();
      readUrl();
      buildFacets();
      bindStatic();
      renderLatest();
      renderAll();
    }).catch(function (e) {
      $('#lib-results-heading').textContent = 'The lecture library could not be loaded.';
      $('#lib-list').innerHTML = '<div class="lib-empty">Please try again in a moment, or open the channel on YouTube. (' + esc(e.message) + ')</div>';
    });
  }

  function prepare() {
    S = D.series;
    S.forEach(function (s, i) {
      s._i = i;
      s._n = s.d.length;
      var parts = [s.t, D.cats[s.c].name, s.u, s.f];
      s.s.forEach(function (k) { parts.push(D.speakers[k]); });
      s.a.forEach(function (k) { parts.push(D.about[k]); });
      s.g.forEach(function (k) { parts.push(D.tags[k]); });
      if (s.w >= 0) parts.push(D.works[s.w]);
      s._h = fold(parts.join(' | '));
      s._ht = fold(s.t);
      s._hs = fold(s.s.map(function (k) { return D.speakers[k]; }).join(' '));
      s._y0 = yr(s.l0); s._y1 = yr(s.l1);
      s._key = s.l1 || s.u1 || '';
      s._up = s.u1 || '';
    });
    var years = [];
    S.forEach(function (s) { if (s._y0) years.push(s._y0, s._y1); });
    D._ymin = Math.min.apply(null, years);
    D._ymax = Math.max.apply(null, years);
    $('#lib-gen').textContent = fmtDate(D.generated);
    var t = D.totals;
    $('#lib-stats').innerHTML =
      stat(fmtNum(t.videos), 'lectures') + stat(fmtNum(t.hours), 'hours of recordings') +
      stat(fmtNum(t.series), 'series and talks') + stat(fmtNum(t.speakers), 'speakers');
  }
  function stat(b, s) { return '<div class="lib-stat"><b>' + b + '</b><span>' + s + '</span></div>'; }

  /* ---------- latest lectures ---------- */
  function renderLatest() {
    var all = [];
    S.forEach(function (s, si) { s.d.forEach(function (v, vi) { all.push({ s: s, si: si, v: v, vi: vi }); }); });
    all.sort(function (a, b) {
      return (b.v[4] || '').localeCompare(a.v[4] || '') || (b.v[3] || '').localeCompare(a.v[3] || '') || a.s.t.localeCompare(b.s.t);
    });
    var rows = all.slice(0, LATEST).map(function (x) {
      var by = x.s.s.map(function (k) { return D.speakers[k]; }).join(', ');
      var meta = [fmtDur(x.v[2]), x.v[4] ? fmtDate(x.v[4]) : ''].filter(Boolean).join(' · ');
      return '<li><a class="lib-playbtn" href="' + ytUrl(x.v[0]) + '" data-play="' + x.si + ':' + x.vi + '" aria-label="Play: ' + esc(dispTitle(x.v[1])) + '">' + PLAY_ICON + '</a>' +
        '<div><a class="lib-t" href="' + ytUrl(x.v[0]) + '" data-play="' + x.si + ':' + x.vi + '">' + esc(dispTitle(x.v[1])) + '</a>' +
        (by ? '<span class="lib-by">' + esc(by) + '</span>' : '') + '<span class="lib-meta">' + esc(meta) + '</span></div></li>';
    }).join('');
    var box = $('#lib-latest');
    box.innerHTML = '<h4>Latest lectures</h4><ol class="lib-latest-list">' + rows + '</ol>';
    box.hidden = !rows;
  }

  /* ---------- the player ---------- */
  var P = null, lastFocus = null, cur = { si: -1, vi: -1 };

  function ensurePlayer() {
    if (P) return P;
    P = document.createElement('div');
    P.className = 'lib-player';
    P.hidden = true;
    P.setAttribute('role', 'dialog');
    P.setAttribute('aria-modal', 'true');
    P.setAttribute('aria-labelledby', 'lp-title');
    P.innerHTML =
      '<div class="lp-box"><button type="button" class="lp-close">Close</button>' +
      '<div class="lp-frame"></div>' +
      '<div class="lp-info"><h4 id="lp-title"></h4><p class="lp-by"></p><p class="lp-meta"></p>' +
      '<p class="lp-links"><a class="lp-yt" target="_blank" rel="noopener">Watch on YouTube</a></p></div>' +
      '<div class="lp-eps" hidden><h5 class="lp-eps-h"></h5><ol></ol></div></div>';
    document.body.appendChild(P);
    P.addEventListener('click', function (e) {
      if (e.target === P || e.target.closest('.lp-close')) { closePlayer(); return; }
      var ep = e.target.closest('[data-ep]');
      if (ep) playIndex(cur.si, +ep.getAttribute('data-ep'));
    });
    document.addEventListener('keydown', function (e) {
      if (P.hidden) return;
      if (e.key === 'Escape') { closePlayer(); return; }
      if (e.key === 'Tab') {
        var f = $$('button, a[href]', P).filter(function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    return P;
  }

  function playIndex(si, vi) {
    var s = S[si], v = s.d[vi];
    cur = { si: si, vi: vi };
    var title = dispTitle(v[1]);
    $('.lp-frame', P).innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + v[0] + '?autoplay=1&rel=0" title="' + esc(title) +
      '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
      'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
    $('#lp-title', P).textContent = title;
    var by = s.s.map(function (k) { return D.speakers[k]; }).join(', ');
    $('.lp-by', P).textContent = by;
    $('.lp-by', P).hidden = !by;
    var when = v[3] ? 'Delivered ' + fmtDate(v[3]) : (v[4] ? 'Uploaded ' + fmtDate(v[4]) : '');
    $('.lp-meta', P).textContent = [fmtDur(v[2]), when, fmtNum(v[5]) + ' views'].filter(Boolean).join(' · ');
    $('.lp-yt', P).href = ytUrl(v[0]);
    var eps = $('.lp-eps', P);
    if (s._n > 1) {
      $('.lp-eps-h', P).textContent = s.t + ' · ' + s._n + ' lectures';
      $('ol', eps).innerHTML = s.d.map(function (x, i) {
        return '<li><button type="button" data-ep="' + i + '"' + (i === vi ? ' aria-current="true"' : '') + '>' + esc(dispTitle(x[1])) +
          '<span class="m">' + esc(fmtDur(x[2])) + '</span></button></li>';
      }).join('');
      eps.hidden = false;
      var now = $('[aria-current]', eps);
      if (now && now.scrollIntoView) now.scrollIntoView({ block: 'nearest' });
    } else {
      eps.hidden = true;
    }
  }

  function openPlayer(si, vi, opener) {
    ensurePlayer();
    lastFocus = opener || null;
    P.hidden = false;
    document.body.classList.add('lp-open');
    playIndex(si, vi);
    $('.lp-close', P).focus();
  }
  function closePlayer() {
    if (!P || P.hidden) return;
    $('.lp-frame', P).innerHTML = '';          // removing the frame stops the video
    P.hidden = true;
    document.body.classList.remove('lp-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------- URL <-> state ---------- */
  function readUrl() {
    var p = new URLSearchParams(location.search);
    st.q = p.get('q') || '';
    var c = p.get('cat');
    if (c) { var ci = D.cats.findIndex(function (x) { return x.name === c; }); st.cat = ci; }
    st.sub = st.cat >= 0 ? (p.get('sub') || '') : '';
    ['sp', 'ab', 'wk', 'tg', 'fm'].forEach(function (k) { st[k] = p.getAll(k); });
    st.y0 = p.get('from') || ''; st.y1 = p.get('to') || '';
    if (p.get('sort')) { st.sort = p.get('sort'); sortTouched = true; }
    if (p.get('view') === 'lectures') st.view = 'lectures';
    $('#lib-q').value = st.q;
    $('#lib-sort').value = st.sort;
  }
  function writeUrl() {
    var p = new URLSearchParams();
    if (st.q) p.set('q', st.q);
    if (st.cat >= 0) { p.set('cat', D.cats[st.cat].name); if (st.sub) p.set('sub', st.sub); }
    ['sp', 'ab', 'wk', 'tg', 'fm'].forEach(function (k) { st[k].forEach(function (v) { p.append(k, v); }); });
    if (st.y0) p.set('from', st.y0);
    if (st.y1) p.set('to', st.y1);
    if (sortTouched && st.sort !== DEFAULT_SORT) p.set('sort', st.sort);
    if (st.view !== 'series') p.set('view', st.view);
    var qs = p.toString();
    var path = location.pathname + (qs ? '?' + qs : '') + location.hash;
    history.replaceState(null, '', path);
    return location.origin + path;
  }

  /* ---------- filtering ---------- */
  var FACETS = [
    { key: 'sp', title: 'Speaker', ph: 'Find a speaker…', init: 10, vals: function (s) { return s.s; }, names: function () { return D.speakers; } },
    { key: 'ab', title: 'Kavi, author or person', ph: 'Find a name…', init: 10, vals: function (s) { return s.a; }, names: function () { return D.about; } },
    { key: 'wk', title: 'Kavya or text', ph: 'Find a text…', init: 10, vals: function (s) { return s.w >= 0 ? [s.w] : []; }, names: function () { return D.works; } }
  ];

  function pass(s, skip) {
    if (skip !== 'q' && qTokens.length) {
      for (var i = 0; i < qTokens.length; i++) if (!hasWord(s._h, qTokens[i])) return false;
    }
    if (skip !== 'cat' && st.cat >= 0) {
      if (s.c !== st.cat) return false;
      if (skip !== 'sub' && st.sub && s.u !== st.sub) return false;
    }
    if (skip !== 'sp' && st.sp.length && !s.s.some(function (k) { return st.sp.indexOf(D.speakers[k]) >= 0; })) return false;
    if (skip !== 'ab' && st.ab.length && !s.a.some(function (k) { return st.ab.indexOf(D.about[k]) >= 0; })) return false;
    if (skip !== 'wk' && st.wk.length && !(s.w >= 0 && st.wk.indexOf(D.works[s.w]) >= 0)) return false;
    if (skip !== 'tg' && st.tg.length && !s.g.some(function (k) { return st.tg.indexOf(D.tags[k]) >= 0; })) return false;
    if (skip !== 'fm' && st.fm.length && st.fm.indexOf(s.f) < 0) return false;
    if (skip !== 'yr' && (st.y0 || st.y1)) {
      if (!s._y0) return false;
      var a = st.y0 ? +st.y0 : -1, b = st.y1 ? +st.y1 : 9999;
      if (s._y1 < a || s._y0 > b) return false;
    }
    return true;
  }

  /* ---------- facets ---------- */
  function buildFacets() {
    var h = '';
    h += '<details class="lib-facet" open data-f="cat"><summary>Topic area</summary><div class="lib-opts" id="lib-o-cat"></div></details>';
    FACETS.forEach(function (f, i) {
      h += '<details class="lib-facet" ' + (i === 0 ? 'open' : '') + ' data-f="' + f.key + '"><summary>' + esc(f.title) +
        '<span class="lib-sel" id="lib-sc-' + f.key + '" hidden></span></summary>' +
        '<input type="text" id="lib-ft-' + f.key + '" placeholder="' + esc(f.ph) + '" aria-label="' + esc(f.ph) + '" autocomplete="off">' +
        '<div class="lib-opts" id="lib-o-' + f.key + '"></div></details>';
    });
    h += '<details class="lib-facet" open data-f="tg"><summary>Theme</summary><div class="lib-chips" id="lib-o-tg"></div></details>';
    h += '<details class="lib-facet" data-f="fm"><summary>Format</summary><div class="lib-opts" id="lib-o-fm"></div></details>';
    h += '<details class="lib-facet" data-f="yr"><summary>Lecture year</summary><div class="lib-opts" id="lib-o-yr"></div></details>';
    h += '<p class="lib-reset"><button type="button" class="lib-link" id="lib-reset-all">Reset all filters</button></p>';
    $('#lib-facets').innerHTML = h;

    FACETS.forEach(function (f) {
      $('#lib-ft-' + f.key).addEventListener('input', function (e) {
        facetText[f.key] = e.target.value;
        renderListFacet(f);
      });
    });
    $('#lib-facets').addEventListener('click', onFacetClick);
    $('#lib-facets').addEventListener('change', onFacetChange);
  }

  function toggleIn(arr, v) {
    var i = arr.indexOf(v);
    if (i >= 0) arr.splice(i, 1); else arr.push(v);
  }

  function onFacetClick(e) {
    var t = e.target;
    var more = t.closest('[data-more]');
    if (more) { var k = more.getAttribute('data-more'); expanded[k] = !expanded[k]; renderFacets(); return; }
    var chip = t.closest('[data-tag]');
    if (chip) { toggleIn(st.tg, chip.getAttribute('data-tag')); changed(); return; }
    if (t.id === 'lib-reset-all') { resetAll(); return; }
  }

  function onFacetChange(e) {
    var t = e.target;
    if (t.matches('input[data-cat]')) {
      var ci = +t.getAttribute('data-cat');
      if (st.cat === ci) { st.cat = -1; st.sub = ''; } else { st.cat = ci; st.sub = ''; }
      changed(); return;
    }
    if (t.matches('input[data-sub]')) {
      var sub = t.getAttribute('data-sub');
      st.sub = st.sub === sub ? '' : sub;
      changed(); return;
    }
    if (t.matches('input[data-f]')) {
      toggleIn(st[t.getAttribute('data-f')], t.value);
      changed(); return;
    }
    if (t.id === 'lib-y0' || t.id === 'lib-y1') { st[t.id.slice(4)] = t.value; changed(); return; }
  }

  function renderFacets() {
    renderCatFacet();
    FACETS.forEach(renderListFacet);
    renderTagFacet();
    renderFormatFacet();
    renderYearFacet();
  }

  function countBy(skip, fn) {
    var counts = {};
    S.forEach(function (s) { if (pass(s, skip)) fn(s, counts); });
    return counts;
  }

  function renderCatFacet() {
    var catCounts = countBy('cat', function (s, c) { c[s.c] = (c[s.c] || 0) + s._n; });
    var subCounts = {};
    if (st.cat >= 0) {
      subCounts = countBy('sub', function (s, c) { if (s.c === st.cat) c[s.u] = (c[s.u] || 0) + s._n; });
    }
    var h = '';
    D.cats.forEach(function (c, i) {
      var n = catCounts[i] || 0;
      var sel = st.cat === i;
      if (!n && !sel) return;
      h += '<label class="lib-opt' + (n ? '' : ' zero') + '"><input type="checkbox" data-cat="' + i + '"' + (sel ? ' checked' : '') +
        '><span class="lbl">' + esc(c.name) + '</span><span class="n">' + fmtNum(n) + '</span></label>';
      if (sel) {
        c.subs.forEach(function (u) {
          var m = subCounts[u] || 0;
          if (!m && st.sub !== u) return;
          h += '<label class="lib-opt sub' + (m ? '' : ' zero') + '"><input type="checkbox" data-sub="' + esc(u) + '"' + (st.sub === u ? ' checked' : '') +
            '><span class="lbl">' + esc(u) + '</span><span class="n">' + fmtNum(m) + '</span></label>';
        });
      }
    });
    $('#lib-o-cat').innerHTML = h || '<p class="lib-small">No topics match.</p>';
  }

  function renderListFacet(f) {
    var counts = new Array(f.names().length);
    for (var z = 0; z < counts.length; z++) counts[z] = 0;
    S.forEach(function (s) {
      if (!pass(s, f.key)) return;
      f.vals(s).forEach(function (k) { counts[k] += s._n; });
    });
    var names = f.names();
    var sel = st[f.key];
    var ftext = fold(facetText[f.key] || '');
    var items = [];
    names.forEach(function (n, i) {
      var isSel = sel.indexOf(n) >= 0;
      if (!counts[i] && !isSel) return;
      if (ftext && !ftext.split(' ').every(function (t) { return hasWord(fold(n), t); })) return;
      items.push({ n: n, c: counts[i], sel: isSel });
    });
    items.sort(function (a, b) { return (b.sel - a.sel) || (b.c - a.c) || a.n.localeCompare(b.n); });
    var total = items.length;
    var shown = items;
    var showAll = expanded[f.key] || !!ftext;
    if (!showAll) shown = items.filter(function (x, i) { return x.sel || i < f.init; });
    var h = shown.map(function (x) {
      return '<label class="lib-opt' + (x.c ? '' : ' zero') + '"><input type="checkbox" data-f="' + f.key + '" value="' + esc(x.n) + '"' +
        (x.sel ? ' checked' : '') + '><span class="lbl">' + esc(x.n) + '</span><span class="n">' + fmtNum(x.c) + '</span></label>';
    }).join('');
    if (!total) h = '<p class="lib-small">Nothing matches.</p>';
    if (!ftext && total > f.init) {
      h += '<button type="button" class="lib-link showmore" data-more="' + f.key + '">' +
        (expanded[f.key] ? 'Show fewer' : 'Show all ' + fmtNum(total)) + '</button>';
    }
    $('#lib-o-' + f.key).innerHTML = h;
    var sc = $('#lib-sc-' + f.key);
    sc.hidden = !sel.length;
    sc.textContent = sel.length;
  }

  function renderTagFacet() {
    var counts = countBy('tg', function (s, c) { s.g.forEach(function (k) { c[k] = (c[k] || 0) + s._n; }); });
    var h = D.tags.map(function (t, i) {
      var on = st.tg.indexOf(t) >= 0;
      var n = counts[i] || 0;
      if (!n && !on) return '';
      return '<button type="button" class="lib-chip' + (n ? '' : ' zero') + '" data-tag="' + esc(t) + '" aria-pressed="' + on + '">' + esc(t) +
        ' <span class="n">' + fmtNum(n) + '</span></button>';
    }).join('');
    $('#lib-o-tg').innerHTML = h || '<p class="lib-small">No themes in this selection.</p>';
  }

  function renderFormatFacet() {
    var counts = countBy('fm', function (s, c) { c[s.f] = (c[s.f] || 0) + s._n; });
    var formats = Object.keys(counts).concat(st.fm.filter(function (x) { return !(x in counts); }));
    var order = ['Lecture series', 'Single lecture', 'Concert / Music talk', 'Performance', 'Event / Book launch'];
    formats.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
    $('#lib-o-fm').innerHTML = formats.map(function (f) {
      return '<label class="lib-opt"><input type="checkbox" data-f="fm" value="' + esc(f) + '"' + (st.fm.indexOf(f) >= 0 ? ' checked' : '') +
        '><span class="lbl">' + esc(f) + '</span><span class="n">' + fmtNum(counts[f] || 0) + '</span></label>';
    }).join('');
  }

  function renderYearFacet() {
    var el = $('#lib-o-yr');
    if (el.dataset.built) { $('#lib-y0').value = st.y0; $('#lib-y1').value = st.y1; return; }
    var opts = '<option value="">any</option>';
    for (var y = D._ymax; y >= D._ymin; y--) opts += '<option value="' + y + '">' + y + '</option>';
    el.innerHTML = '<div class="lib-years"><label>From <select id="lib-y0" class="select">' + opts + '</select></label>' +
      '<label>to <select id="lib-y1" class="select">' + opts + '</select></label></div>' +
      '<p class="lib-small">Year the lecture was delivered, where the description states it.</p>';
    el.dataset.built = '1';
    $('#lib-y0').value = st.y0; $('#lib-y1').value = st.y1;
  }

  /* ---------- results ---------- */
  function relevance(s) {
    var sc = 0;
    qTokens.forEach(function (t) {
      if (hasWord(s._ht, t)) sc += 100;
      if (hasWord(s._hs, t)) sc += 60;
    });
    return sc + Math.log(1 + s.v);
  }

  function sorted(list) {
    var by = st.sort;
    var cmp;
    if (by === 'relevance' && qTokens.length) cmp = function (a, b) { return relevance(b) - relevance(a); };
    else if (by === 'views') cmp = function (a, b) { return b.v - a.v; };
    else if (by === 'recent') cmp = function (a, b) { return (b._up || '').localeCompare(a._up || ''); };
    else if (by === 'lecturenew') cmp = function (a, b) { return (b._key || '').localeCompare(a._key || ''); };
    else if (by === 'oldest') cmp = function (a, b) { return (a.l0 || a.u1 || '9').localeCompare(b.l0 || b.u1 || '9'); };
    else if (by === 'title') cmp = function (a, b) { return a.t.localeCompare(b.t); };
    else if (by === 'size') cmp = function (a, b) { return b._n - a._n; };
    else if (by === 'long') cmp = function (a, b) { return b.m - a.m; };
    else cmp = function (a, b) { return (b._up || '').localeCompare(a._up || ''); };
    return list.slice().sort(cmp);
  }

  function spkButtons(s) {
    if (!s.s.length) return '<span class="lib-muted">Speaker not stated</span>';
    return s.s.map(function (k) {
      return '<button type="button" data-spk="' + esc(D.speakers[k]) + '" title="Show only this speaker">' + esc(D.speakers[k]) + '</button>';
    }).join(', ');
  }

  function pills(s) {
    var h = '<div class="lib-tags">';
    h += '<button type="button" class="lib-pill" data-cat-i="' + s.c + '">' + esc(D.cats[s.c].name) + '</button>';
    h += '<button type="button" class="lib-pill alt" data-cat-i="' + s.c + '" data-sub-n="' + esc(s.u) + '">' + esc(s.u) + '</button>';
    if (s.w >= 0 && D.works[s.w].toLowerCase() !== s.u.toLowerCase()) h += '<button type="button" class="lib-pill alt" data-wk="' + esc(D.works[s.w]) + '">Text: ' + esc(D.works[s.w]) + '</button>';
    s.a.slice(0, 4).forEach(function (k) {
      h += '<button type="button" class="lib-pill alt" data-ab="' + esc(D.about[k]) + '">About: ' + esc(D.about[k]) + '</button>';
    });
    return h + '</div>';
  }

  function seriesCard(s) {
    var first = s.d[0];
    var years = s._y0 ? (s._y0 === s._y1 ? '' + s._y0 : s._y0 + '–' + s._y1) : '';
    var meta = [];
    if (s._n > 1) meta.push(s._n + ' lectures');
    if (s.m) meta.push(fmtDur(s.m) + (s._n > 1 ? ' in all' : ''));
    if (years) meta.push('delivered ' + years);
    else if (s.u1) meta.push('uploaded ' + fmtDate(s.u1, true));
    meta.push(fmtNum(s.v) + ' views');
    var play = s._i + ':0';
    var h = '<article class="lib-item">' +
      '<a class="lib-playbtn" href="' + ytUrl(first[0]) + '" data-play="' + play + '" aria-label="Play: ' + esc(s.t) + '">' + PLAY_ICON + '</a>' +
      '<div><h4 class="lib-t"><a href="' + ytUrl(first[0]) + '" data-play="' + play + '">' + esc(s.t) + '</a></h4>' +
      '<div class="lib-by">' + spkButtons(s) + '</div>' + pills(s) +
      '<div class="lib-meta">' + meta.join(' · ') + '</div>';
    if (s._n > 1) {
      h += '<details class="lib-eps" data-eps="' + s._i + '"><summary>Show all ' + s._n + ' lectures</summary><div class="lib-epbody"></div></details>';
    }
    return h + '</div></article>';
  }

  function epList(s) {
    return '<ol class="lib-eplist">' + s.d.map(function (v, vi) {
      var when = v[3] ? fmtDate(v[3]) : (v[4] ? 'uploaded ' + fmtDate(v[4], true) : '');
      return '<li><a href="' + ytUrl(v[0]) + '" data-play="' + s._i + ':' + vi + '">' + esc(dispTitle(v[1])) + '</a><span class="m">' +
        esc([fmtDur(v[2]), when].filter(Boolean).join(' · ')) + '</span></li>';
    }).join('') + '</ol>';
  }

  function lectureCard(s, vi) {
    var v = s.d[vi];
    var when = v[3] ? 'delivered ' + fmtDate(v[3]) : (v[4] ? 'uploaded ' + fmtDate(v[4], true) : '');
    var play = s._i + ':' + vi;
    return '<article class="lib-item">' +
      '<a class="lib-playbtn" href="' + ytUrl(v[0]) + '" data-play="' + play + '" aria-label="Play: ' + esc(dispTitle(v[1])) + '">' + PLAY_ICON + '</a>' +
      '<div><h4 class="lib-t"><a href="' + ytUrl(v[0]) + '" data-play="' + play + '">' + esc(dispTitle(v[1])) + '</a></h4>' +
      '<div class="lib-by">' + spkButtons(s) + '</div>' + pills(s) +
      '<div class="lib-meta">' + [fmtDur(v[2]), when, fmtNum(v[5]) + ' views'].filter(Boolean).join(' · ') + '</div></div></article>';
  }

  function activeChips() {
    var chips = [];
    function add(label, remove) { chips.push({ label: label, remove: remove }); }
    if (st.q) add('Search: “' + st.q + '”', function () { st.q = ''; $('#lib-q').value = ''; });
    if (st.cat >= 0) add('Topic: ' + D.cats[st.cat].name + (st.sub ? ' › ' + st.sub : ''), function () { st.cat = -1; st.sub = ''; });
    [['sp', 'Speaker'], ['ab', 'About'], ['wk', 'Text'], ['tg', 'Theme'], ['fm', 'Format']].forEach(function (p) {
      st[p[0]].forEach(function (v) { add(p[1] + ': ' + v, function () { toggleIn(st[p[0]], v); }); });
    });
    if (st.y0 || st.y1) add('Year: ' + (st.y0 || 'any') + ' – ' + (st.y1 || 'any'), function () { st.y0 = ''; st.y1 = ''; });
    return chips;
  }

  var currentChips = [];
  function renderResults() {
    qTokens = fold(st.q).split(' ').filter(Boolean);
    var matched = S.filter(function (s) { return pass(s, ''); });
    var nLect = matched.reduce(function (a, s) { return a + s._n; }, 0);
    var heading = fmtNum(nLect) + (nLect === 1 ? ' lecture' : ' lectures') + ' in ' + fmtNum(matched.length) + (matched.length === 1 ? ' series' : ' series or talks');
    if (st.view === 'lectures') heading = fmtNum(nLect) + (nLect === 1 ? ' lecture' : ' lectures');
    $('#lib-results-heading').textContent = heading;

    currentChips = activeChips();
    $('#lib-active').innerHTML = currentChips.map(function (c, i) {
      return '<span class="lib-tag">' + esc(c.label) + '<button type="button" data-rm="' + i + '" aria-label="Remove filter">×</button></span>';
    }).join('') + (currentChips.length ? '<button type="button" class="lib-link clear" id="lib-clear-all">Clear all</button>' : '');
    $('#lib-copy-row').hidden = !currentChips.length;

    // "Best match" is offered only while there is a search
    var sortSel = $('#lib-sort');
    var hasRel = !!sortSel.querySelector('option[value="relevance"]');
    if (qTokens.length && !hasRel) {
      var o = document.createElement('option'); o.value = 'relevance'; o.textContent = 'Best match';
      sortSel.insertBefore(o, sortSel.firstChild);
    }
    if (!qTokens.length && hasRel) {
      sortSel.removeChild(sortSel.querySelector('option[value="relevance"]'));
      if (st.sort === 'relevance') st.sort = DEFAULT_SORT;
    }
    if (qTokens.length && !sortTouched && st.sort !== 'relevance') st.sort = 'relevance';
    sortSel.value = st.sort;

    var list = $('#lib-list'), more = $('#lib-more');
    if (!matched.length) {
      list.innerHTML = '<div class="lib-empty"><p><b>No lectures match these filters.</b></p><p>Try removing a filter or checking the spelling.</p>' +
        (currentChips.length ? '<button type="button" class="btn" id="lib-clear-all-2">Clear all filters</button>' : '') + '</div>';
      more.innerHTML = '';
      return;
    }
    var html, total;
    if (st.view === 'series') {
      var rows = sorted(matched);
      total = rows.length;
      html = rows.slice(0, st.limit).map(seriesCard).join('');
    } else {
      var flat = [];
      matched.forEach(function (s) { s.d.forEach(function (v, vi) { flat.push({ s: s, v: v, vi: vi }); }); });
      var by = st.sort;
      var key = function (x) { return x.v[3] || x.v[4] || ''; };
      var cmp = by === 'oldest' ? function (a, b) { return key(a).localeCompare(key(b)); }
        : by === 'title' ? function (a, b) { return dispTitle(a.v[1]).localeCompare(dispTitle(b.v[1])); }
        : by === 'lecturenew' ? function (a, b) { return key(b).localeCompare(key(a)); }
        : by === 'long' ? function (a, b) { return b.v[2] - a.v[2]; }
        : by === 'views' ? function (a, b) { return b.v[5] - a.v[5]; }
        : by === 'relevance' ? function (a, b) { return relevance(b.s) - relevance(a.s) || b.v[5] - a.v[5]; }
        : function (a, b) { return (b.v[4] || '').localeCompare(a.v[4] || '') || (b.v[3] || '').localeCompare(a.v[3] || ''); };
      flat.sort(cmp);
      total = flat.length;
      html = flat.slice(0, st.limit).map(function (x) { return lectureCard(x.s, x.vi); }).join('');
    }
    list.innerHTML = html;
    more.innerHTML = total > st.limit
      ? '<button type="button" class="btn ghost" id="lib-show-more">Show ' + Math.min(PAGE, total - st.limit) + ' more (' + fmtNum(total - st.limit) + ' remaining)</button>'
      : (total > PAGE ? '<span class="lib-small">That is everything for this selection.</span>' : '');
  }

  /* ---------- wiring ---------- */
  function renderAll() {
    qTokens = fold(st.q).split(' ').filter(Boolean);
    renderResults();
    renderFacets();
    $$('.lib-seg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === st.view)); });
    var nf = currentChips.length;
    $('#lib-filters-toggle').textContent = nf ? 'Filters (' + nf + ')' : 'Filters';
    writeUrl();
  }
  function changed() { st.limit = PAGE; renderAll(); }
  function resetAll() {
    st.q = ''; st.cat = -1; st.sub = ''; st.sp = []; st.ab = []; st.wk = []; st.tg = []; st.fm = []; st.y0 = ''; st.y1 = '';
    $('#lib-q').value = ''; facetText = {};
    FACETS.forEach(function (f) { var i = $('#lib-ft-' + f.key); if (i) i.value = ''; });
    changed();
  }

  function bindStatic() {
    var timer;
    $('#lib-q').addEventListener('input', function (e) {
      clearTimeout(timer);
      var v = e.target.value;
      timer = setTimeout(function () { st.q = v.trim(); changed(); }, 140);
    });
    $('#lib-sort').addEventListener('change', function (e) { st.sort = e.target.value; sortTouched = true; changed(); });
    $$('.lib-seg button').forEach(function (b) {
      b.addEventListener('click', function () { st.view = b.getAttribute('data-view'); changed(); });
    });
    $('#lib-filters-toggle').addEventListener('click', function () {
      var f = $('#lib-facets'); var open = f.classList.toggle('open');
      this.setAttribute('aria-expanded', String(open));
    });
    $('#lib-copy-link').addEventListener('click', function () {
      var url = writeUrl();
      var msg = $('#lib-copy-msg');
      var done = function () { msg.textContent = ' Link copied.'; setTimeout(function () { msg.textContent = ''; }, 2500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { msg.textContent = ' ' + url; });
      else msg.textContent = ' ' + url;
    });

    // playing a lecture: every title and play button carries data-play="series:lecture"
    root.addEventListener('click', function (e) {
      var a = e.target.closest('[data-play]');
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      var p = a.getAttribute('data-play').split(':');
      openPlayer(+p[0], +p[1], a);
    });

    $('#lib-list').addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (!t) return;
      if (t.hasAttribute('data-spk')) { st.sp = [t.getAttribute('data-spk')]; changed(); scrollTop(); return; }
      if (t.hasAttribute('data-cat-i')) {
        st.cat = +t.getAttribute('data-cat-i'); st.sub = t.getAttribute('data-sub-n') || ''; changed(); scrollTop(); return;
      }
      if (t.hasAttribute('data-wk')) { st.wk = [t.getAttribute('data-wk')]; changed(); scrollTop(); return; }
      if (t.hasAttribute('data-ab')) { st.ab = [t.getAttribute('data-ab')]; changed(); scrollTop(); return; }
      if (t.id === 'lib-clear-all-2') resetAll();
    });
    $('#lib-list').addEventListener('toggle', function (e) {
      var d = e.target;
      if (d.matches && d.matches('details.lib-eps') && d.open) {
        var body = $('.lib-epbody', d);
        if (!body.firstChild) body.innerHTML = epList(S[+d.getAttribute('data-eps')]);
      }
    }, true);
    $('#lib-more').addEventListener('click', function (e) {
      if (e.target.id === 'lib-show-more') { st.limit += PAGE; renderResults(); }
    });
    $('#lib-active').addEventListener('click', function (e) {
      var rm = e.target.closest('[data-rm]');
      if (rm) { currentChips[+rm.getAttribute('data-rm')].remove(); changed(); return; }
      if (e.target.id === 'lib-clear-all') resetAll();
    });
  }
  function scrollTop() { var el = $('.lib-search'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  /* The library is on the first tab of the Resources page. It is fetched only when that tab is showing,
     so a visitor who goes straight to Archives or E-books does not download it. */
  var started = false;
  function start() {
    if (started || (panel && panel.hidden)) return;
    started = true;
    load();
  }
  if (panel) new MutationObserver(start).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
