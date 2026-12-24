/* The journal archive: Public Affairs, 1949-1982.
   One page, five views (Volumes, Articles, Authors, Notes, Search), chosen by the part of the web
   address after the # sign, so every view can be bookmarked and the back button works.
   Data: data/archive/archive.json (issues, authors, articles), data/archive/idx/*.json (word index,
   fetched a small piece at a time) and data/archive/text/*.json (page text, for the snippets).
   PDFs and cover pictures are in archive/<year>/<Month>.pdf and .webp. */
(function () {
  "use strict";

  var DATA = "data/archive/";
  var FILES = "archive/";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var STOP = "the and for that with from this were was are not but which have has had its his her their they them there these those been will would shall should could can may might also than then thus such into upon over under who whom what when where while about between through each other some any all more most only very one two out our your you him she did does doing done being both either neither nor yet per via".split(" ");
  var STOPSET = {};
  STOP.forEach(function (w) { STOPSET[w] = 1; });
  var PAGE = 20;                        // search hits shown at a time

  var view = document.getElementById("ar-view");
  var tabsEl = document.getElementById("ar-tabs");
  var D = null;                         // all loaded data
  var textCache = {};                   // issue index -> promise of page texts
  var idxCache = {};                    // shard name -> promise of {word: postings}
  var firstRoute = true;

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fold(s) { return String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, ""); }
  function plural(n, one, many) { return n.toLocaleString("en-IN") + " " + (n === 1 ? one : many || one + "s"); }
  function monthLabel(m) { return m.replace("-", "\u2013"); }
  function issueLabel(is) { return monthLabel(is.m) + " " + is.y; }
  function issueHref(is) { return "#volumes/" + is.y + "/" + encodeURIComponent(is.m); }
  function pdfHref(is, page) { return FILES + is.y + "/" + is.m + ".pdf" + (page ? "#page=" + page : ""); }
  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }
  function letterOf(s) {
    var c = fold(s).replace(/^[^A-Za-z0-9]+/, "").charAt(0).toUpperCase();
    return /[A-Z]/.test(c) ? c : "#";
  }
  function authorLinks(art) {
    return art.a.map(function (id) {
      var a = D.authors[id];
      return a ? '<a href="#authors/id/' + id + '">' + esc(a.n) + "</a>" : "";
    }).join(", ");
  }

  /* ---------- loading ---------- */
  function prepare(raw) {
    var d = { issues: raw.issues, authors: raw.authors, total: raw.pages, years: [], byYear: {}, arts: [] };
    d.issues.forEach(function (is, i) {
      is.i = i; is.arts = [];
      if (!d.byYear[is.y]) { d.byYear[is.y] = []; d.years.push(is.y); }
      d.byYear[is.y].push(is);
    });
    raw.articles.forEach(function (r, n) {
      var a = { id: n, i: r[0], p: r[1], t: r[2], a: r[3], note: !!r[4] };
      a.f = fold(a.t).toLowerCase();
      a.af = a.a.map(function (id) { return raw.authors[id] ? fold(raw.authors[id].n).toLowerCase() : ""; }).join(" | ");
      d.arts.push(a);
      d.issues[a.i].arts.push(a);
    });
    d.issues.forEach(function (is) { is.arts.sort(function (x, y) { return x.p - y.p; }); });
    d.offs = d.issues.map(function (is) { return is.off; });
    return d;
  }
  function issueOfPage(gid) {      // binary search over the first page number of every issue
    var lo = 0, hi = D.offs.length - 1;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (D.offs[mid] <= gid) lo = mid; else hi = mid - 1;
    }
    return lo;
  }
  function articleOnPage(is, page) {
    var found = null;
    for (var k = 0; k < is.arts.length; k++) { if (is.arts[k].p <= page) found = is.arts[k]; else break; }
    return found;
  }

  /* ---------- tabs ---------- */
  function setTab(name) {
    [].forEach.call(tabsEl.querySelectorAll("a"), function (a) {
      var on = a.getAttribute("data-tab") === name;
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }

  /* ---------- reusable pieces ---------- */
  function artRow(a) {
    var is = D.issues[a.i];
    return '<li class="art-row"><a class="art-title" href="' + pdfHref(is, a.p) + '" target="_blank" rel="noopener">' + esc(a.t) + "</a>" +
      (a.note ? ' <span class="badge part">Note</span>' : "") +
      '<div class="art-by">' + authorLinks(a) + "</div>" +
      '<div class="art-where"><a href="' + issueHref(is) + '">' + esc(issueLabel(is)) + "</a><span>page " + a.p + "</span></div></li>";
  }
  function letterBar(base, letters, active, counts) {
    return '<nav class="letters" aria-label="Letters">' + letters.map(function (L) {
      var n = counts[L] || 0;
      if (!n) return '<span class="letter off" aria-hidden="true">' + L + "</span>";
      return '<a class="letter' + (L === active ? " on" : "") + '" href="#' + base + "/" + encodeURIComponent(L) + '"' +
        (L === active ? ' aria-current="true"' : "") + ' title="' + plural(n, "entry", "entries") + '">' + L + "</a>";
    }).join("") + "</nav>";
  }
  var ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#".split("");

  /* ---------- Volumes ---------- */
  function viewYears() {
    var byDecade = {};
    D.years.forEach(function (y) { (byDecade[Math.floor(y / 10) * 10] = byDecade[Math.floor(y / 10) * 10] || []).push(y); });
    var html = "";
    Object.keys(byDecade).forEach(function (dec) {
      html += '<h2 class="decade">' + dec + "s</h2><div class=\"yr-grid\">" + byDecade[dec].map(function (y) {
        var list = D.byYear[y];
        var vols = list.map(function (i) { return i.vol; });
        var v = Math.min.apply(null, vols), w = Math.max.apply(null, vols);
        return '<a class="yr-tile" href="#volumes/' + y + '"><span class="yr">' + y + "</span>" +
          "<span class=\"yr-n\">" + plural(list.length, "issue") + "</span>" +
          "<span class=\"yr-v\">" + (v === w ? "Volume " + v : "Volumes " + v + "\u2013" + w) + "</span></a>";
      }).join("") + "</div>";
    });
    document.title = "Volumes | Public Affairs journal archive | Gokhale Institute of Public Affairs";
    return html;
  }
  function crumbs(parts) {
    return '<nav class="ar-crumbs" aria-label="Where you are">' + parts.map(function (p, n) {
      var last = n === parts.length - 1;
      return (n ? '<span aria-hidden="true">/</span>' : "") + (last || !p[0] ? "<span" + (last ? ' aria-current="page"' : "") + ">" + p[1] + "</span>" : '<a href="' + p[0] + '">' + p[1] + "</a>");
    }).join("") + "</nav>";
  }
  function viewYear(y) {
    var list = D.byYear[y];
    if (!list) return notFound();
    var html = crumbs([["#volumes", "All years"], [null, y]]) + "<h2>" + y + "</h2>" +
      '<ul class="issue-grid">' + list.map(function (is) {
        return '<li><a class="issue" href="' + issueHref(is) + '"><span class="cover"><img src="' + FILES + is.y + "/" + is.m + '.webp" alt="" loading="lazy" width="360" height="540"></span>' +
          '<span class="issue-name">' + esc(monthLabel(is.m)) + '</span><span class="issue-meta">Vol. ' + is.vol + ", No. " + is.no + "</span>" +
          '<span class="issue-meta">' + plural(is.arts.length, "article") + "</span></a></li>";
      }).join("") + "</ul>";
    document.title = y + " | Public Affairs journal archive | Gokhale Institute of Public Affairs";
    return html;
  }
  function viewIssue(y, m) {
    var is = (D.byYear[y] || []).filter(function (x) { return x.m === m; })[0];
    if (!is) return notFound();
    var prev = D.issues[is.i - 1], next = D.issues[is.i + 1];
    var html = crumbs([["#volumes", "All years"], ["#volumes/" + y, y], [null, esc(monthLabel(m))]]) +
      '<div class="issue-layout"><aside class="issue-side">' +
      '<a class="cover big" href="' + pdfHref(is) + '" target="_blank" rel="noopener"><img src="' + FILES + y + "/" + m + '.webp" alt="Cover of the ' + esc(issueLabel(is)) + ' issue" width="360" height="540"></a>' +
      '<a class="btn" href="' + pdfHref(is) + '" target="_blank" rel="noopener">Read the issue</a>' +
      '<p class="muted small">PDF, ' + plural(is.pages, "page") + ", " + (is.kb >= 1024 ? (is.kb / 1024).toFixed(1) + " MB" : is.kb + " KB") + "</p>" +
      '<div class="prevnext">' +
      (prev ? '<a href="' + issueHref(prev) + '">\u2190 ' + esc(issueLabel(prev)) + "</a>" : "<span></span>") +
      (next ? '<a href="' + issueHref(next) + '">' + esc(issueLabel(next)) + " \u2192</a>" : "<span></span>") +
      "</div></aside><div><h2>" + esc(monthLabel(m)) + " " + y + '</h2><p class="muted">Volume ' + is.vol + ", Number " + is.no + " \u00b7 " + plural(is.arts.length, "article") + "</p>" +
      '<ol class="contents">' + is.arts.map(function (a) {
        return '<li><a class="c-row" href="' + pdfHref(is, a.p) + '" target="_blank" rel="noopener"><span class="c-page">' + a.p + '</span><span class="c-main"><span class="c-title">' + esc(a.t) + "</span>" +
          (a.note ? ' <span class="badge part">Note</span>' : "") +
          '<span class="c-by">' + a.a.map(function (id) { return D.authors[id] ? esc(D.authors[id].n) : ""; }).join(", ") + "</span></span></a></li>";
      }).join("") + "</ol></div></div>";
    document.title = issueLabel(is) + " | Public Affairs journal archive | Gokhale Institute of Public Affairs";
    return html;
  }

  /* ---------- Articles and Notes ---------- */
  function viewArticles(kind, letter) {
    var notes = kind === "notes";
    var all = D.arts.filter(function (a) { return !notes || a.note; });
    var counts = {};
    all.forEach(function (a) { var L = letterOf(a.t); counts[L] = (counts[L] || 0) + 1; });
    var L = letter && counts[letter] ? letter : ALPHA.filter(function (x) { return counts[x]; })[0];
    var rows = all.filter(function (a) { return letterOf(a.t) === L; })
      .sort(function (a, b) { return fold(a.t).toLowerCase().replace(/^[^a-z0-9]+/, "") < fold(b.t).toLowerCase().replace(/^[^a-z0-9]+/, "") ? -1 : 1; });
    document.title = (notes ? "Notes" : "Articles") + " " + L + " | Public Affairs journal archive | Gokhale Institute of Public Affairs";
    return '<p class="lede">' + (notes ? plural(all.length, "note") + " that the journal\u2019s index lists as notes, " : plural(all.length, "article") + " in all, ") +
      "in alphabetical order of title.</p>" + letterBar(kind, ALPHA, L, counts) +
      '<h2 class="list-head">' + (L === "#" ? "Titles beginning with a number" : L) + ' <span class="muted">' + plural(rows.length, "entry", "entries") + "</span></h2>" +
      '<ul class="art-list">' + rows.map(artRow).join("") + "</ul>";
  }

  /* ---------- Authors ---------- */
  function viewAuthors(letter) {
    var list = Object.keys(D.authors).map(function (id) { var a = D.authors[id]; a.id = id; return a; })
      .filter(function (a) { return a.c > 0; });
    var counts = {};
    list.forEach(function (a) { var L = letterOf(a.s); counts[L] = (counts[L] || 0) + 1; });
    var L = letter && counts[letter] ? letter : ALPHA.filter(function (x) { return counts[x]; })[0];
    var rows = list.filter(function (a) { return letterOf(a.s) === L; })
      .sort(function (a, b) { return a.s.localeCompare(b.s, "en"); });
    document.title = "Authors " + L + " | Public Affairs journal archive | Gokhale Institute of Public Affairs";
    return '<p class="lede">' + plural(list.length, "author") + ", listed by surname.</p>" + letterBar("authors", ALPHA, L, counts) +
      '<h2 class="list-head">' + (L === "#" ? "Other names" : L) + ' <span class="muted">' + plural(rows.length, "author") + "</span></h2>" +
      '<ul class="author-list">' + rows.map(function (a) {
        return '<li><a href="#authors/id/' + a.id + '"><span>' + esc(a.s) + '</span><span class="count">' + plural(a.c, "article") + "</span></a></li>";
      }).join("") + "</ul>";
  }
  function viewAuthor(id) {
    var a = D.authors[id];
    if (!a) return notFound();
    var rows = D.arts.filter(function (x) { return x.a.indexOf(+id) >= 0; });
    document.title = a.n + " | Public Affairs journal archive | Gokhale Institute of Public Affairs";
    return crumbs([["#authors/" + encodeURIComponent(letterOf(a.s)), "Authors"], [null, esc(a.n)]]) +
      "<h2>" + esc(a.n) + '</h2><p class="muted">' + plural(rows.length, "article") + "</p>" +
      '<ul class="art-list">' + rows.map(artRow).join("") + "</ul>";
  }
  function notFound() {
    return '<div class="empty">That page of the archive was not found. <a href="#volumes">Go to the volumes</a>.</div>';
  }

  /* ---------- Search ---------- */
  function params(q) {
    var o = {};
    (q || "").split("&").forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf("=");
      o[decodeURIComponent(kv.slice(0, i < 0 ? kv.length : i))] = i < 0 ? "" : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, " "));
    });
    return o;
  }
  function yearOptions(sel) {
    return D.years.map(function (y) { return '<option value="' + y + '"' + (+sel === y ? " selected" : "") + ">" + y + "</option>"; }).join("");
  }
  function viewSearch(p) {
    var first = D.years[0], last = D.years[D.years.length - 1];
    var html =
      '<form class="search-form card" id="ar-form" role="search" autocomplete="off">' +
      '<div class="sf-grid">' +
      '<div class="field"><label for="sf-t">Title</label><input id="sf-t" name="t" type="text" value="' + esc(p.t || "") + '"></div>' +
      '<div class="field"><label for="sf-a">Author</label><input id="sf-a" name="a" type="text" value="' + esc(p.a || "") + '"></div>' +
      '<div class="field full"><label for="sf-w">Words in the text</label><input id="sf-w" name="w" type="text" value="' + esc(p.w || "") + '"></div>' +
      '<fieldset class="field match"><legend>Match</legend>' +
      '<label><input type="radio" name="m" value="all"' + (p.m === "any" ? "" : " checked") + '> all of the words</label>' +
      '<label><input type="radio" name="m" value="any"' + (p.m === "any" ? " checked" : "") + '> any of the words</label></fieldset>' +
      '<div class="field"><label for="sf-f">From</label><select id="sf-f" name="f">' + yearOptions(p.f || first) + "</select></div>" +
      '<div class="field"><label for="sf-u">To</label><select id="sf-u" name="u">' + yearOptions(p.u || last) + "</select></div>" +
      "</div>" +
      '<div class="actions"><button class="btn" type="submit">Search</button><a class="btn ghost" href="#search">Clear</a></div>' +
      '<p class="muted small help">&ldquo;Words in the text&rdquo; looks through every page of every issue. End a word with * to include longer forms, for example <em>swaraj*</em>. The scans were read by machine, so a few words are misread; if a search finds nothing, try a shorter word or another spelling.</p>' +
      "</form>" +
      '<div id="ar-results" aria-live="polite"></div>';
    document.title = "Search | Public Affairs journal archive | Gokhale Institute of Public Affairs";
    return html;
  }

  function terms(w) {
    var out = [], seen = {};
    (w || "").split(/\s+/).forEach(function (raw) {
      if (!raw) return;
      var star = /\*\s*$/.test(raw);
      var parts = fold(raw).toLowerCase().match(/[a-z0-9]+/g) || [];
      parts.forEach(function (t, n) {
        var prefix = star && n === parts.length - 1;
        var digits = /^[0-9]+$/.test(t);
        if (!prefix && !digits && (STOPSET[t] || t.length < 3)) return;
        if (digits && t.length !== 4 && !prefix) return;
        if (t.length < 3 && !(digits && t.length === 4)) return;
        if (seen[t + prefix]) return;
        seen[t + prefix] = 1;
        out.push({ w: t, prefix: prefix });
      });
    });
    return out;
  }
  function shard(name) {
    if (!idxCache[name]) idxCache[name] = getJSON(DATA + "idx/" + name + ".json").catch(function () { return {}; });
    return idxCache[name];
  }
  function decode(d) {
    var out = new Array(d.length), s = 0;
    for (var k = 0; k < d.length; k++) { s += d[k]; out[k] = s; }
    return out;
  }
  function postings(t) {      // sorted page numbers (global) holding the term
    return shard(t.w.slice(0, 2)).then(function (sh) {
      if (!t.prefix) return sh[t.w] ? decode(sh[t.w]) : [];
      var seen = {}, all = [];
      Object.keys(sh).forEach(function (k) {
        if (k.indexOf(t.w) === 0) decode(sh[k]).forEach(function (g) { if (!seen[g]) { seen[g] = 1; all.push(g); } });
      });
      return all.sort(function (a, b) { return a - b; });
    });
  }
  function pageTexts(i) {
    if (!textCache[i]) {
      var is = D.issues[i];
      textCache[i] = getJSON(DATA + "text/" + is.y + "-" + is.m + ".json").then(function (j) { return j.p; }).catch(function () { return []; });
    }
    return textCache[i];
  }
  function snippet(text, ts) {
    if (!text) return "";
    var alts = ts.map(function (t) { return t.w.replace(/[^a-z0-9]/g, "") + (t.prefix ? "[A-Za-z0-9]*" : ""); });
    var re = new RegExp("(^|[^A-Za-z0-9])(" + alts.join("|") + ")(?![A-Za-z0-9])", "gi");
    var m = re.exec(text);
    var at = m ? m.index + m[1].length : 0;
    var s = Math.max(0, at - 100), e = Math.min(text.length, at + 190);
    if (s > 0) { var sp = text.indexOf(" ", s); if (sp > -1 && sp < at) s = sp + 1; }
    if (e < text.length) { var sp2 = text.lastIndexOf(" ", e); if (sp2 > at) e = sp2; }
    var raw = text.slice(s, e), html = "", last = 0, mm;
    re.lastIndex = 0;
    while ((mm = re.exec(raw))) {
      var st = mm.index + mm[1].length;
      html += esc(raw.slice(last, st)) + "<mark>" + esc(mm[2]) + "</mark>";
      last = st + mm[2].length;
    }
    html += esc(raw.slice(last));
    return (s > 0 ? "\u2026" : "") + html + (e < text.length ? "\u2026" : "");
  }
  function words(s) { return fold(s || "").toLowerCase().match(/[a-z0-9]+/g) || []; }
  function titleOk(a, q) { return q.every(function (w) { return a.f.indexOf(w) >= 0; }); }
  function authorOk(a, q) { return q.every(function (w) { return a.af.indexOf(w) >= 0; }); }

  function showResults(box) {
    if (firstRoute) return;
    var top = box.getBoundingClientRect().top + window.pageYOffset - 110;
    window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
  }
  function runSearch(p) {
    var box = document.getElementById("ar-results");
    var tq = words(p.t), aq = words(p.a), ts = terms(p.w);
    var from = +p.f || D.years[0], to = +p.u || D.years[D.years.length - 1];
    if (from > to) { var x = from; from = to; to = x; }
    var wantWords = (p.w || "").trim() !== "";
    if (!tq.length && !aq.length && !wantWords && !p.f && !p.u) { box.innerHTML = ""; return; }

    function inPeriod(i) { var y = D.issues[i].y; return y >= from && y <= to; }
    function artOk(a) {
      return inPeriod(a.i) && (!tq.length || titleOk(a, tq)) && (!aq.length || authorOk(a, aq));
    }

    if (!wantWords) {                        // titles, authors and period only: a list of articles
      var rows = D.arts.filter(artOk);
      box.innerHTML = '<p class="result-count">' + (rows.length ? plural(rows.length, "article") + " found" : "No article found") + "</p>" +
        (rows.length ? '<ul class="art-list">' + rows.map(artRow).join("") + "</ul>" : '<div class="empty">Nothing matches. Try fewer or shorter words.</div>');
      showResults(box);
      return;
    }
    if (!ts.length) {
      box.innerHTML = '<div class="empty">Please give at least one word of three letters or more (common little words such as <em>the</em> and <em>and</em> are left out).</div>';
      showResults(box);
      return;
    }
    box.innerHTML = '<p class="result-count muted">Searching\u2026</p>';
    var any = p.m === "any";
    Promise.all(ts.map(postings)).then(function (lists) {
      var count = {}, need = any ? 1 : ts.length;
      lists.forEach(function (l) { l.forEach(function (g) { count[g] = (count[g] || 0) + 1; }); });
      var hits = Object.keys(count).map(Number).filter(function (g) {
        if (count[g] < need) return false;
        var i = issueOfPage(g);
        if (!inPeriod(i)) return false;
        if (tq.length || aq.length) {
          var a = articleOnPage(D.issues[i], g - D.issues[i].off + 1);
          if (!a || !artOk(a)) return false;
        }
        return true;
      });
      hits.sort(function (a, b) { return (count[b] - count[a]) || (a - b); });
      var issuesHit = {};
      hits.forEach(function (g) { issuesHit[issueOfPage(g)] = 1; });
      if (!hits.length) {
        box.innerHTML = '<p class="result-count">No page found</p><div class="empty">Nothing matches. Try fewer words, choose \u201cany of the words\u201d, or end a word with * to include longer forms.</div>';
        showResults(box);
        return;
      }
      box.innerHTML = '<p class="result-count">' + plural(hits.length, "page") + " in " + plural(Object.keys(issuesHit).length, "issue") + " " +
        (any ? "contain at least one of the words" : "contain all the words") + '</p><ul class="hit-list"></ul><div class="more" hidden><button class="btn ghost" type="button">Show more</button></div>';
      var list = box.querySelector(".hit-list"), more = box.querySelector(".more"), shown = 0;
      function next() {
        var batch = hits.slice(shown, shown + PAGE);
        var need = {};
        batch.forEach(function (g) { need[issueOfPage(g)] = 1; });
        Promise.all(Object.keys(need).map(function (i) { return pageTexts(+i); })).then(function () {
          return Promise.all(batch.map(function (g) { var i = issueOfPage(g); return pageTexts(i).then(function (t) { return [g, i, t]; }); }));
        }).then(function (rows) {
          list.insertAdjacentHTML("beforeend", rows.map(function (r) {
            var g = r[0], i = r[1], is = D.issues[i], pg = g - is.off + 1, a = articleOnPage(is, pg);
            return '<li class="hit"><a class="hit-link" href="' + pdfHref(is, pg) + '" target="_blank" rel="noopener">' +
              '<span class="hit-title">' + (a ? esc(a.t) : "Front matter") + "</span>" +
              '<span class="hit-meta">' + (a && a.a.length ? a.a.map(function (id) { return D.authors[id] ? esc(D.authors[id].n) : ""; }).join(", ") + " \u00b7 " : "") +
              esc(issueLabel(is)) + " \u00b7 page " + pg + "</span>" +
              '<span class="hit-snip">' + snippet(r[2][pg - 1], ts) + "</span></a></li>";
          }).join(""));
          shown += batch.length;
          more.hidden = shown >= hits.length;
        });
      }
      more.querySelector("button").addEventListener("click", next);
      next();
      showResults(box);
    }).catch(function () {
      box.innerHTML = '<div class="empty">The search could not be completed. Please reload the page and try again.</div>';
    });
  }

  function bindSearch(p) {
    var form = document.getElementById("ar-form");
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var f = new FormData(form), q = [];
      ["t", "a", "w", "m", "f", "u"].forEach(function (k) {
        var v = (f.get(k) || "").toString().trim();
        if (k === "f" && +v === D.years[0]) v = "";
        if (k === "u" && +v === D.years[D.years.length - 1]) v = "";
        if (k === "m" && v === "all") v = "";
        if (v) q.push(k + "=" + encodeURIComponent(v));
      });
      var h = "#search" + (q.length ? "?" + q.join("&") : "");
      if (location.hash === h) runSearch(readForm()); else location.hash = h;
    });
    function readForm() {
      var f = new FormData(form), o = {};
      ["t", "a", "w", "m", "f", "u"].forEach(function (k) { o[k] = (f.get(k) || "").toString(); });
      return o;
    }
    runSearch(p);
  }

  /* ---------- router ---------- */
  function route() {
    if (!D) return;
    var h = location.hash.replace(/^#/, ""), q = "", qi = h.indexOf("?");
    if (qi >= 0) { q = h.slice(qi + 1); h = h.slice(0, qi); }
    var parts = h.split("/").filter(Boolean).map(function (s) { try { return decodeURIComponent(s); } catch (e) { return s; } });
    var sec = parts[0] || "volumes", html = "", after = null;
    if (sec === "volumes") {
      html = parts.length === 1 || !parts.length ? viewYears() : parts.length === 2 ? viewYear(+parts[1]) : viewIssue(+parts[1], parts[2]);
    } else if (sec === "articles" || sec === "notes") {
      html = viewArticles(sec, parts[1]);
    } else if (sec === "authors") {
      html = parts[1] === "id" ? viewAuthor(parts[2]) : viewAuthors(parts[1]);
    } else if (sec === "search") {
      var p = params(q);
      html = viewSearch(p);
      after = function () { bindSearch(p); };
    } else {
      sec = "volumes"; html = notFound();
    }
    setTab(sec);
    view.innerHTML = html;
    if (after) after();
    if (!firstRoute) {
      var top = tabsEl.getBoundingClientRect().top + window.pageYOffset - 100;
      window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
    }
    firstRoute = false;
  }

  window.addEventListener("hashchange", route);
  getJSON(DATA + "archive.json").then(function (raw) {
    D = prepare(raw);
    var n = document.getElementById("ar-counts");
    if (n) n.textContent = plural(D.issues.length, "issue") + " and " + plural(D.arts.length, "article") + ", " + D.years[0] + " to " + D.years[D.years.length - 1];
    route();
  }).catch(function () {
    view.innerHTML = '<div class="empty">The archive could not be loaded. If you opened this page directly from a folder, please view the site through its web address instead.</div>';
  });
})();
