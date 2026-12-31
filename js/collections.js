/* The other collections on the Archives page: The Indian Review of Reviews, The Karnataka, All About Mysore.
   They are laid out exactly like Public Affairs (js/archive.js): a title, a short introduction, a counts line,
   tabs, and then tiles of volumes, a grid of issue covers, an issue page with its contents, lists A to Z, authors
   and a search form. Which one is showing is chosen by the address after the # sign:
     #c/review-of-reviews                       Volumes (the first tab)
     #c/review-of-reviews/volumes/1925          the issues of one volume
     #c/review-of-reviews/volumes/1925/1925-07  one issue and its contents
     #c/review-of-reviews/articles/B            Articles, Authors, Notes in the same way, and #.../search?t=...
     #c/karnataka/volumes/english/1915-10-20    an issue of the newspaper;  #c/all-about-mysore  the book
   Public Affairs is left as it was; this script only shows one block or the other.
   Data: data/archive/collections.json (loaded only when a collection is opened).
   PDFs and cover pictures: archive/collections/<collection>/... (made by tools in the Review of Reviews
   working folder, see the README). No sizes are shown for these collections, only numbers of pages. */
(function () {
  "use strict";

  var DATA = "data/archive/collections.json";
  var FILES = "archive/collections/";
  var SITE = " | Archives | Gokhale Institute of Public Affairs";
  var ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#".split("");
  function $(id) { return document.getElementById(id); }
  var pa = $("pa"), col = $("col"), cards = $("ar-collections");
  var titleEl = $("col-title"), introEl = $("col-intro"), countsEl = $("col-counts"), tabsEl = $("col-tabs"), view = $("col-view");
  if (!pa || !col || !view || !tabsEl) return;

  var TABS = {
    journal: [["volumes", "Volumes"], ["articles", "Articles"], ["authors", "Authors"], ["notes", "Notes"], ["search", "Search"]],
    newspaper: [["volumes", "Editions"], ["search", "Search"]],
    book: [["contents", "Chapters"], ["search", "Search"]]
  };
  var D = null, loading = null, byId = {}, C = null, firstRoute = true;

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fold(s) { return String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function words(s) { return fold(s).match(/[a-z0-9]+/g) || []; }
  function plural(n, one, many) { return n.toLocaleString("en-IN") + " " + (n === 1 ? one : many || one + "s"); }
  function slug(s) { return fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function letterOf(s) {
    var c = fold(s).replace(/^[^a-z0-9]+/, "").charAt(0).toUpperCase();
    return /[A-Z]/.test(c) ? c : "#";
  }
  function sortKey(s) { return fold(s).replace(/^[^a-z0-9]+/, ""); }
  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }
  function cHref(rest) { return "#c/" + C.id + (rest ? "/" + rest : ""); }
  function volHref(v) { return cHref("volumes/" + encodeURIComponent(v.id)); }
  function issHref(is) {
    return C.kind === "book" ? cHref("contents") : cHref("volumes/" + encodeURIComponent(is.v.id) + "/" + encodeURIComponent(is.id));
  }
  function pdf(it, page) {
    return FILES + C.id + "/" + it.f.split("/").map(encodeURIComponent).join("/") + (page ? "#page=" + page : "");
  }
  function pages(n) { return plural(n, "page"); }
  function pp(it) { return it.p ? (/[\u2013-]/.test(it.p) ? "pp. " : "p. ") + esc(it.p) : ""; }

  /* ---------- preparing the data once ---------- */
  function prepare(c) {
    if (c.ready) return;
    c.ready = true;
    c.issues = []; c.arts = []; c.authors = {};
    var printed = 0;
    c.volumes.forEach(function (v) {
      v.nIssues = v.issues.length;
      v.front.concat(v.back).forEach(function (it) { it.v = v; it.tf = fold(it.t); });
      v.issues.forEach(function (is) {
        is.v = v; is.i = c.issues.length; c.issues.push(is);
        is.pages = 0; is.nArts = 0;
        is.items.forEach(function (it) {
          it.v = v; it.is = is; it.tf = fold(it.t); it.af = fold(it.a);
          it.sf = (it.i || []).map(function (x) { return fold(x[0]); });
          is.pages += it.n;
          if (it.m) return;
          is.nArts++;
          c.arts.push(it);
          if (it.p) { var e = parseInt(String(it.p).split(/[\u2013-]/).pop(), 10); if (e > printed) printed = e; }
          if (it.a) {
            var id = slug(it.a), a = c.authors[id] || (c.authors[id] = { id: id, n: it.a, s: it.as || it.a, items: [] });
            a.items.push(it);
          }
        });
      });
    });
    c.yrs = [];
    c.issues.forEach(function (is) { if (is.y && c.yrs.indexOf(is.y) < 0) c.yrs.push(is.y); });
    c.yrs.sort();
    if (c.kind === "journal") {
      c.counts = plural(c.issues.length, "issue") + " and " + plural(c.arts.length, "article") + ", " + c.yrs[0] + " to " + c.yrs[c.yrs.length - 1];
    } else if (c.kind === "newspaper") {
      c.counts = plural(c.issues.length, "issue") + ", " + c.yrs[0] + " to " + c.yrs[c.yrs.length - 1];
    } else {
      c.counts = plural(c.arts.length, "chapter") + " and " + plural(printed, "printed page");
    }
    c.first = TABS[c.kind][0][0];
  }
  function volume(id) {
    return C.volumes.filter(function (v) { return v.id === id; })[0];
  }
  function issue(v, id) {
    return v ? v.issues.filter(function (is) { return is.id === id; })[0] : null;
  }

  /* ---------- reusable pieces ---------- */
  function crumbs(parts) {
    return '<nav class="ar-crumbs" aria-label="Where you are">' + parts.map(function (p, n) {
      var last = n === parts.length - 1;
      return (n ? '<span aria-hidden="true">/</span>' : "") + (last || !p[0] ? "<span" + (last ? ' aria-current="page"' : "") + ">" + p[1] + "</span>" : '<a href="' + p[0] + '">' + p[1] + "</a>");
    }).join("") + "</nav>";
  }
  function letterBar(base, active, counts) {
    return '<nav class="letters" aria-label="Letters">' + ALPHA.map(function (L) {
      var n = counts[L] || 0;
      if (!n) return '<span class="letter off" aria-hidden="true">' + L + "</span>";
      return '<a class="letter' + (L === active ? " on" : "") + '" href="' + cHref(base + "/" + encodeURIComponent(L)) + '"' +
        (L === active ? ' aria-current="true"' : "") + ' title="' + plural(n, "entry", "entries") + '">' + L + "</a>";
    }).join("") + "</nav>";
  }
  function inside(it, open, only) {      // the short items listed inside one PDF, each opening at its own page
    var list = (it.i || []).filter(function (x, k) { return !only || only.indexOf(k) >= 0; });
    if (!list.length) return "";
    return '<details class="col-in"' + (open ? " open" : "") + "><summary>" + plural(list.length, it.g ? "item" : "part") + " inside</summary><ul>" +
      list.map(function (x) {
        return '<li><a href="' + pdf(it, x[2]) + '" target="_blank" rel="noopener">' + esc(x[0]) + "</a>" +
          (x[1] ? ' <span class="muted">p. ' + esc(x[1]) + "</span>" : "") + "</li>";
      }).join("") + "</ul></details>";
  }
  function by(it) {
    return it.a ? '<a href="' + cHref("authors/id/" + slug(it.a)) + '">' + esc(it.a) + "</a>" : "";
  }
  function artRow(it, open, only) {      // one article in a list: title, author, where it is
    var where = [];
    if (it.is && C.kind !== "book") where.push('<a href="' + issHref(it.is) + '">' + esc(it.is.label) + "</a>");
    if (it.s) where.push("<span>" + esc(it.s) + "</span>");
    where.push("<span>" + (it.p ? pp(it) : pages(it.n)) + "</span>");
    return '<li class="art-row"><a class="art-title" href="' + pdf(it) + '" target="_blank" rel="noopener">' + esc(it.t) + "</a>" +
      (it.g ? ' <span class="badge part">Short items</span>' : "") +
      '<div class="art-by">' + by(it) + '</div><div class="art-where">' + where.join("") + "</div>" + inside(it, open, only) + "</li>";
  }
  function issueRow(is) {                // one issue of the newspaper in a list
    var it = is.items[0];
    return '<li class="art-row"><a class="art-title" href="' + pdf(it) + '" target="_blank" rel="noopener">' + esc(is.label) + "</a>" +
      '<div class="art-where"><a href="' + volHref(is.v) + '">' + esc(is.v.title) + "</a>" +
      (is.no ? "<span>" + esc(is.no) + "</span>" : "") + "<span>" + pages(is.pages) + "</span></div></li>";
  }
  function contentsRow(it) {             // one line of an issue's contents
    return '<li><a class="c-row" href="' + pdf(it) + '" target="_blank" rel="noopener"><span class="c-page">' + (it.p1 || "\u2013") +
      '</span><span class="c-main"><span class="c-title">' + esc(it.t) + "</span>" + (it.g ? ' <span class="badge part">Short items</span>' : "") +
      '<span class="c-by">' + esc(it.a || "") + '</span></span><span class="c-len">' + pages(it.n) + "</span></a>" + inside(it) + "</li>";
  }
  function coverImg(is, cls) {
    return '<img src="' + FILES + is.cover + '" alt="' + (cls ? "First page of the " + esc(is.label) + (C.kind === "journal" ? " issue" : "") : "") + '" ' + (cls ? "" : 'loading="lazy" ') + 'width="360" height="540">';
  }
  function prevNext(is) {
    var prev = C.issues[is.i - 1], next = C.issues[is.i + 1];
    if (prev && C.kind === "newspaper" && prev.v !== is.v) prev = null;
    if (next && C.kind === "newspaper" && next.v !== is.v) next = null;
    var name = function (x) { return esc(C.kind === "newspaper" ? x.short : x.label); };
    return '<div class="prevnext">' +
      (prev ? '<a href="' + issHref(prev) + '">\u2190 ' + name(prev) + "</a>" : "<span></span>") +
      (next ? '<a href="' + issHref(next) + '">' + name(next) + " \u2192</a>" : "<span></span>") + "</div>";
  }
  function notFound() {
    document.title = "Not found" + SITE;
    return '<div class="empty">That page of the archive was not found. <a href="' + cHref("") + '">Go to the start of this collection</a>.</div>';
  }
  function issueTile(is) {
    var metas = C.kind === "journal"
      ? [(is.v.vs ? is.v.vs + ", " : "") + is.no, plural(is.nArts, "article")]
      : [is.no, pages(is.pages)];
    return '<li><a class="issue" href="' + issHref(is) + '"><span class="cover">' + coverImg(is) + "</span>" +
      '<span class="issue-name">' + esc(C.kind === "journal" ? is.label : is.short) + "</span>" +
      metas.filter(Boolean).map(function (m) { return '<span class="issue-meta">' + esc(m) + "</span>"; }).join("") + "</a></li>";
  }

  /* ---------- Volumes (journal), Editions (newspaper) ---------- */
  function viewVolumes() {
    var byDec = {}, decs = [];
    C.volumes.forEach(function (v) {
      var d = Math.floor(parseInt(v.label, 10) / 10) * 10;
      if (!byDec[d]) { byDec[d] = []; decs.push(d); }
      byDec[d].push(v);
    });
    document.title = (C.kind === "newspaper" ? "Editions | " : "Volumes | ") + C.title + SITE;
    return decs.map(function (d) {
      return '<h2 class="decade">' + d + 's</h2><div class="yr-grid vol">' + byDec[d].map(function (v) {
        return '<a class="yr-tile" href="' + volHref(v) + '"><span class="yr">' + esc(v.label) + '</span><span class="yr-n">' + plural(v.nIssues, "issue") +
          '</span><span class="yr-v">' + esc(v.tag) + "</span></a>";
      }).join("") + "</div>";
    }).join("");
  }
  function viewVolume(vid) {
    var v = volume(vid);
    if (!v) return notFound();
    var news = C.kind === "newspaper";
    var html = crumbs([[cHref("volumes"), news ? "All editions" : "All volumes"], [null, esc(news ? v.title : v.label)]]) +
      "<h2>" + esc(news ? v.title + ", " + v.label : v.label) + '</h2><p class="muted">' + esc(news ? v.sub : v.title + ", " + v.sub) + "</p>";
    if (news) {
      var month = null, open = false;
      v.issues.forEach(function (is) {
        if (is.month !== month) {
          if (open) html += "</ul>";
          html += '<h2 class="decade">' + esc(is.month) + '</h2><ul class="issue-grid">';
          month = is.month; open = true;
        }
        html += issueTile(is);
      });
      html += "</ul>";
    } else {
      html += '<ul class="issue-grid">' + v.issues.map(issueTile).join("") + "</ul>";
    }
    var matter = v.front.concat(v.back);
    if (matter.length) {
      html += '<h2 class="list-head" style="margin-top:2.4rem">Title page and index</h2><ul class="art-list">' + matter.map(function (it) {
        return '<li class="art-row"><a class="art-title" href="' + pdf(it) + '" target="_blank" rel="noopener">' + esc(it.t) + '</a><div class="art-where"><span>' + pages(it.n) + "</span></div></li>";
      }).join("") + "</ul>";
    }
    document.title = (news ? v.title : v.label) + " | " + C.title + SITE;
    return html;
  }

  /* ---------- one issue ---------- */
  function viewIssue(vid, iid) {
    var v = volume(vid), is = issue(v, iid);
    if (!is) return notFound();
    var news = C.kind === "newspaper";
    var first = news ? is.items[0] : is.items[is.ci || 0];
    var html = crumbs([[cHref("volumes"), news ? "All editions" : "All volumes"], [volHref(v), esc(news ? v.title : v.label)], [null, esc(is.label)]]) +
      '<div class="issue-layout"><aside class="issue-side"><a class="cover big" href="' + pdf(first) + '" target="_blank" rel="noopener">' + coverImg(is, true) + "</a>" +
      (news ? '<a class="btn" href="' + pdf(first) + '" target="_blank" rel="noopener">Read the issue</a><p class="muted small">PDF, ' + pages(is.pages) + "</p>"
            : '<p class="muted small">' + pages(is.pages) + "</p>") +
      prevNext(is) + "</aside><div><h2>" + esc(is.label) + "</h2>";
    if (news) {
      html += '<p class="muted">' + (is.no ? esc(is.no) + " \u00b7 " : "") + esc(v.title) + "</p>" +
        (first.note ? '<p class="lede">This issue is a scan of the printed pages only, so its text cannot be searched.</p>' : "") +
        '<h2 class="list-head">All issues in ' + esc(is.month) + "</h2>" +
        '<ol class="contents col-contents">' + v.issues.filter(function (x) { return x.month === is.month; }).map(function (x) {
          return '<li><a class="c-row"' + (x === is ? ' aria-current="page"' : "") + ' href="' + issHref(x) + '"><span class="c-page">' + parseInt(x.id.slice(8), 10) + '</span><span class="c-main"><span class="c-title">' + esc(x.label) + "</span>" +
            '<span class="c-by">' + esc(x.no) + '</span></span><span class="c-len">' + pages(x.pages) + "</span></a></li>";
        }).join("") + "</ol>";
    } else {
      html += '<p class="muted">' + (v.vs ? esc(v.vs) + ", " : "") + esc(is.no) + " \u00b7 " + plural(is.nArts, "article") + "</p>" +
        '<ol class="contents col-contents">' + is.items.map(contentsRow).join("") + "</ol>";
    }
    html += "</div></div>";
    document.title = is.label + " | " + C.title + SITE;
    return html;
  }

  /* ---------- the book ---------- */
  function viewBook() {
    var is = C.issues[0], first = is.items[0];
    document.title = "Chapters | " + C.title + SITE;
    return '<div class="issue-layout"><aside class="issue-side"><a class="cover big" href="' + pdf(first) + '" target="_blank" rel="noopener"><img src="' + FILES + is.cover +
      '" alt="Title page of ' + esc(C.title) + '" width="360" height="540"></a><p class="muted small">' + pages(is.pages) + "</p></aside>" +
      "<div><h2>" + esc(C.title) + '</h2><p class="muted">' + plural(C.arts.length, "chapter") + " \u00b7 compiled and edited by D. V. Gundappa</p>" +
      '<ol class="contents col-contents">' + is.items.map(contentsRow).join("") + "</ol></div></div>";
  }

  /* ---------- Articles and Notes ---------- */
  function viewArticles(kind, letter) {
    var notes = kind === "notes";
    var all = C.arts.filter(function (a) { return !notes || a.g; });
    var counts = {};
    all.forEach(function (a) { var L = letterOf(a.t); counts[L] = (counts[L] || 0) + 1; });
    var L = letter && counts[letter] ? letter : ALPHA.filter(function (x) { return counts[x]; })[0];
    var rows = all.filter(function (a) { return letterOf(a.t) === L; }).sort(function (a, b) {
      var x = sortKey(a.t), y = sortKey(b.t);
      return x < y ? -1 : x > y ? 1 : a.is.i - b.is.i;
    });
    document.title = (notes ? "Notes " : "Articles ") + L + " | " + C.title + SITE;
    return '<p class="lede">' + (notes ? plural(all.length, "column") + " of short items (notes, comments and the like), each kept together as one PDF, " : plural(all.length, "article") + " in all, ") +
      "in alphabetical order of title.</p>" + letterBar(kind, L, counts) +
      '<h2 class="list-head">' + (L === "#" ? "Titles beginning with a number" : L) + ' <span class="muted">' + plural(rows.length, "entry", "entries") + "</span></h2>" +
      '<ul class="art-list">' + rows.map(function (a) { return artRow(a); }).join("") + "</ul>";
  }

  /* ---------- Authors ---------- */
  function viewAuthors(letter) {
    var list = Object.keys(C.authors).map(function (id) { return C.authors[id]; });
    var counts = {};
    list.forEach(function (a) { var L = letterOf(a.s); counts[L] = (counts[L] || 0) + 1; });
    var L = letter && counts[letter] ? letter : ALPHA.filter(function (x) { return counts[x]; })[0];
    var rows = list.filter(function (a) { return letterOf(a.s) === L; }).sort(function (a, b) { return a.s.localeCompare(b.s, "en"); });
    document.title = "Authors " + L + " | " + C.title + SITE;
    return '<p class="lede">' + plural(list.length, "author") + ", listed by surname. Only the articles whose author\u2019s name is given are listed here.</p>" + letterBar("authors", L, counts) +
      '<h2 class="list-head">' + (L === "#" ? "Other names" : L) + ' <span class="muted">' + plural(rows.length, "author") + "</span></h2>" +
      '<ul class="author-list">' + rows.map(function (a) {
        return '<li><a href="' + cHref("authors/id/" + a.id) + '"><span>' + esc(a.n) + '</span><span class="count">' + plural(a.items.length, "article") + "</span></a></li>";
      }).join("") + "</ul>";
  }
  function viewAuthor(id) {
    var a = C.authors[id];
    if (!a) return notFound();
    document.title = a.n + " | " + C.title + SITE;
    return crumbs([[cHref("authors/" + encodeURIComponent(letterOf(a.s))), "Authors"], [null, esc(a.n)]]) +
      "<h2>" + esc(a.n) + '</h2><p class="muted">' + plural(a.items.length, "article") + "</p>" +
      '<ul class="art-list">' + a.items.map(function (it) { return artRow(it); }).join("") + "</ul>";
  }

  /* ---------- Search ---------- */
  function params(q) {
    var o = {};
    (q || "").split("&").forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf("=");
      try { o[decodeURIComponent(kv.slice(0, i < 0 ? kv.length : i))] = i < 0 ? "" : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, " ")); } catch (e) { /* ignore a broken piece */ }
    });
    return o;
  }
  function yearOptions(sel, dflt) {
    return C.yrs.map(function (y) { return '<option value="' + y + '"' + (+(sel || dflt) === y ? " selected" : "") + ">" + y + "</option>"; }).join("");
  }
  function field(id, label, val, full, hint) {
    return '<div class="field' + (full ? " full" : "") + '"><label for="sf-' + id + '">' + label + '</label><input id="sf-' + id + '" name="' + id + '" type="text" value="' + esc(val || "") + '"' + (hint ? ' placeholder="' + esc(hint) + '"' : "") + "></div>";
  }
  function searchFields() {         // the form of each kind, and the note under it
    return C.kind === "journal" ? ["t", "a", "f", "u"] : C.kind === "newspaper" ? ["q", "e"] : ["t"];
  }
  function viewSearch(p) {
    var f, help;
    if (C.kind === "journal") {
      f = field("t", "Title", p.t) + field("a", "Author", p.a) +
        '<div class="field"><label for="sf-f">From</label><select id="sf-f" name="f">' + yearOptions(p.f, C.yrs[0]) + "</select></div>" +
        '<div class="field"><label for="sf-u">To</label><select id="sf-u" name="u">' + yearOptions(p.u, C.yrs[C.yrs.length - 1]) + "</select></div>";
      help = "Looks through the titles (including the headings of the short items kept inside a column), the authors and the years. The words on the pages themselves are not searched here; use the Find command of your PDF viewer inside an article.";
    } else if (C.kind === "newspaper") {
      f = field("q", "Date or number", p.q, true, "for example December 1915, Saturday or No. 70") +
        '<div class="field"><label for="sf-e">Edition</label><select id="sf-e" name="e"><option value="">Both editions</option>' +
        C.volumes.map(function (v) { return '<option value="' + esc(v.id) + '"' + (p.e === v.id ? " selected" : "") + ">" + esc(v.title) + "</option>"; }).join("") + "</select></div>";
      help = "Type any of the date, the weekday, the month, the year or the issue number. The words on the pages themselves are not searched here; use the Find command of your PDF viewer inside an issue (the Kannada issues are scans only).";
    } else {
      f = field("t", "Chapter or heading", p.t, true, "for example Education, Railways or Dewans");
      help = "Looks through the chapter titles and the headings inside them. The words on the pages themselves are not searched here; use the Find command of your PDF viewer inside a chapter.";
    }
    document.title = "Search | " + C.title + SITE;
    return '<form class="search-form card" id="col-form" role="search" autocomplete="off"><div class="sf-grid">' + f + "</div>" +
      '<div class="actions"><button class="btn" type="submit">Search</button><a class="btn ghost" href="' + cHref("search") + '">Clear</a></div>' +
      '<p class="muted small help">' + help + "</p></form>" + '<div id="col-results" aria-live="polite"></div>';
  }
  function showResults(box) {
    if (firstRoute) return;
    var top = box.getBoundingClientRect().top + window.pageYOffset - 110;
    window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
  }
  function runSearch(p) {
    var box = $("col-results");
    if (!box) return;
    var rows = [], head = "", empty = '<div class="empty">Nothing matches. Try fewer or shorter words.</div>';
    if (C.kind === "journal") {
      var tq = words(p.t), aq = words(p.a), from = +p.f || C.yrs[0], to = +p.u || C.yrs[C.yrs.length - 1];
      if (from > to) { var x = from; from = to; to = x; }
      if (!tq.length && !aq.length && !p.f && !p.u) { box.innerHTML = ""; return; }
      var found = [];
      C.arts.forEach(function (it) {
        if (it.is.y < from || it.is.y > to) return;
        if (aq.length && !aq.every(function (w) { return it.af.indexOf(w) >= 0; })) return;
        var own = tq.every(function (w) { return it.tf.indexOf(w) >= 0; }), subs = [];
        if (tq.length && !own) {
          it.sf.forEach(function (s, k) { if (tq.every(function (w) { return s.indexOf(w) >= 0; })) subs.push(k); });
          if (!subs.length) return;
        }
        found.push([it, !own, subs]);
      });
      head = found.length ? plural(found.length, "article") + " found" : "No article found";
      rows = found.map(function (r) { return artRow(r[0], r[1], r[1] ? r[2] : null); });
    } else if (C.kind === "newspaper") {
      var qw = words(p.q), list = C.issues.filter(function (is) { return !p.e || is.v.id === p.e; });
      if (!qw.length && !p.e) { box.innerHTML = ""; return; }
      list = list.filter(function (is) {
        var hw = words(is.label + " " + is.no + " " + is.month);
        return qw.every(function (w) { return hw.some(function (h) { return h.indexOf(w) === 0; }); });
      });
      head = list.length ? plural(list.length, "issue") + " found" : "No issue found";
      rows = list.map(issueRow);
    } else {
      var bq = words(p.t);
      if (!bq.length) { box.innerHTML = ""; return; }
      var hits = [];
      C.arts.forEach(function (it) {
        var own = bq.every(function (w) { return (it.tf + " " + fold(it.s)).indexOf(w) >= 0; }), subs = [];
        if (!own) {
          it.sf.forEach(function (s, k) { if (bq.every(function (w) { return s.indexOf(w) >= 0; })) subs.push(k); });
          if (!subs.length) return;
        }
        hits.push([it, !own, subs]);
      });
      head = hits.length ? plural(hits.length, "chapter") + " found" : "No chapter found";
      rows = hits.map(function (r) { return artRow(r[0], r[1], r[1] ? r[2] : null); });
    }
    box.innerHTML = '<p class="result-count">' + head + "</p>" + (rows.length ? '<ul class="art-list">' + rows.join("") + "</ul>" : empty);
    showResults(box);
  }
  function bindSearch(p) {
    var form = $("col-form");
    function read() {
      var f = new FormData(form), o = {};
      searchFields().forEach(function (k) { o[k] = (f.get(k) || "").toString().trim(); });
      return o;
    }
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var o = read(), q = [];
      searchFields().forEach(function (k) {
        var v = o[k];
        if (k === "f" && +v === C.yrs[0]) v = "";
        if (k === "u" && +v === C.yrs[C.yrs.length - 1]) v = "";
        if (v) q.push(k + "=" + encodeURIComponent(v));
      });
      var h = cHref("search") + (q.length ? "?" + q.join("&") : "");
      if (location.hash === h) runSearch(o); else location.hash = h;
    });
    runSearch(p);
  }

  /* ---------- router ---------- */
  function setCard(id) {
    [].forEach.call(cards.querySelectorAll("a"), function (a) {
      if (a.getAttribute("data-c") === id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }
  function load() {
    if (!loading) {
      loading = getJSON(DATA).then(function (j) {
        D = j;
        j.collections.forEach(function (c) { byId[c.id] = c; });
      });
    }
    return loading;
  }
  function draw() {
    var h = location.hash.replace(/^#/, ""), q = "", qi = h.indexOf("?");
    if (qi >= 0) { q = h.slice(qi + 1); h = h.slice(0, qi); }
    var parts = h.split("/").filter(Boolean).map(function (s) { try { return decodeURIComponent(s); } catch (e) { return s; } });
    if (parts[0] !== "c") return;                      // the visitor has moved on while the data was loading
    C = byId[parts[1]];
    if (!C) {
      titleEl.textContent = "Collection not found"; introEl.textContent = ""; countsEl.textContent = ""; tabsEl.innerHTML = "";
      document.title = "Not found" + SITE;
      view.innerHTML = '<div class="empty">That collection was not found. <a href="#volumes">Go to Public Affairs</a>.</div>';
      return;
    }
    prepare(C);
    titleEl.textContent = C.title + (C.years ? ", " + C.years : "");
    introEl.textContent = C.blurb;
    countsEl.textContent = C.counts;
    var sec = parts[2] || C.first, html = "", after = null;
    var known = TABS[C.kind].some(function (t) { return t[0] === sec; });
    if (!known) sec = C.first;
    if (sec === "volumes") {
      html = parts.length <= 3 ? viewVolumes() : parts.length === 4 ? viewVolume(parts[3]) : viewIssue(parts[3], parts[4]);
    } else if (sec === "contents") {
      html = viewBook();
    } else if (sec === "articles" || sec === "notes") {
      html = viewArticles(sec, parts[3]);
    } else if (sec === "authors") {
      html = parts[3] === "id" ? viewAuthor(parts[4]) : viewAuthors(parts[3]);
    } else {
      var p = params(q);
      html = viewSearch(p);
      after = function () { bindSearch(p); };
    }
    tabsEl.setAttribute("aria-label", C.title);
    tabsEl.innerHTML = TABS[C.kind].map(function (t) {
      return '<a class="tab" href="' + cHref(t[0] === C.first ? "" : t[0]) + '"' + (t[0] === sec ? ' aria-current="page"' : "") + ">" + t[1] + "</a>";
    }).join("");
    view.innerHTML = html;
    if (after) after();
    if (!firstRoute) {
      var top = tabsEl.getBoundingClientRect().top + window.pageYOffset - 100;
      window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
    }
    firstRoute = false;
  }
  function route() {
    var m = /^#c\/([^\/?]+)/.exec(location.hash);
    setCard(m ? decodeURIComponent(m[1]) : "pa");
    pa.hidden = !!m;
    col.hidden = !m;
    if (!m) return;
    load().then(draw).catch(function () {
      view.innerHTML = '<div class="empty">This collection could not be loaded. If you opened this page directly from a folder, please view the site through its web address instead.</div>';
    });
  }

  window.addEventListener("hashchange", route);
  route();
})();
