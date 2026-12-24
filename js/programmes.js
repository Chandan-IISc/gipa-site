/* Programmes page: search and filter the whole list of talks.
   Filters are kept in the address bar, so a filtered view can be bookmarked or shared. */
(function () {
  "use strict";
  var G = window.GIPA;
  var PAGE_SIZE = 30;

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    q: $("f-q"), year: $("f-year"), month: $("f-month"), cat: $("f-cat"),
    org: $("f-org"), spk: $("f-spk"), order: $("f-order"),
    clear: $("f-clear"), count: $("count"), list: $("results"), more: $("more"),
    chips: $("series-chips"), tags: $("active-filters"),
    toggle: $("filters-toggle"), panel: $("filters-panel")
  };
  var LABELS = { q: "Search", year: "Year", month: "Month", cat: "Type", spk: "Speaker", org: "Sponsor / endowment", series: "Series" };
  var X_ICON = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var KEYS = ["q", "year", "month", "cat", "org", "spk", "series", "order"];
  var state = { q: "", year: "", month: "", cat: "", org: "", spk: "", series: "", order: "asc" };
  var all = [];
  var shown = PAGE_SIZE;

  function norm(s) { return String(s || "").normalize("NFC").toLowerCase(); }
  function haystack(e) {
    return norm([e.title, e.series, e.organiser, e.notes, e.venue, e.category,
      e.speakers.map(function (s) { return s.name + " " + s.role + " " + s.info; }).join(" ")].join(" "));
  }
  function option(value, label) {
    var o = document.createElement("option");
    o.value = value;
    o.textContent = label;
    return o;
  }
  function trim(s, n) { return s.length > n ? s.slice(0, n - 1) + "…" : s; }

  function fillSelects() {
    var years = G.unique(all.map(function (e) { return e.date.slice(0, 4); })).sort().reverse();
    years.forEach(function (y) { els.year.appendChild(option(y, y)); });
    G.MONTHS.forEach(function (m, i) { els.month.appendChild(option(G.pad(i + 1), m)); });
    G.unique(all.map(function (e) { return e.category; })).sort().forEach(function (c) {
      els.cat.appendChild(option(c, G.catLabel(c)));
    });
    G.unique(all.map(function (e) { return e.organiser; })).sort(function (a, b) {
      return a.localeCompare(b, "kn");
    }).forEach(function (o) { els.org.appendChild(option(o, trim(o, 70))); });
    // Sort speakers by their name, ignoring titles such as ಶ್ರೀ / ಶ್ರೀಮತಿ / ಡಾ|| / Sri / Dr.
    var TITLE = /^(ಶ್ರೀಮತಿ|ಶ್ರೀ|ಕುಮಾರಿ|ಕು|ಡಾ|ಪ್ರೊ|ವಿದ್ವಾನ್|ವಿದುಷಿ|ಶತಾವಧಾನಿ|ಮಹಾಮಹೋಪಾಧ್ಯಾಯ|ವೇ|ಬ್ರ|Sri|Smt|Dr|Prof)[\s|॥.]*/;
    function sortKey(n) {
      var k = n.normalize("NFC").trim(), prev;
      do { prev = k; k = k.replace(TITLE, ""); } while (k !== prev);
      return k;
    }
    var names = [];
    all.forEach(function (e) { e.speakers.forEach(function (s) { names.push(s.name); }); });
    G.unique(names).sort(function (a, b) { return sortKey(a).localeCompare(sortKey(b), "kn"); })
      .forEach(function (n) { els.spk.appendChild(option(n, n)); });
  }

  function fillSeriesChips() {
    var counts = {};
    all.forEach(function (e) { if (e.series) counts[e.series] = (counts[e.series] || 0) + 1; });
    var names = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
    if (!names.length) { els.chips.hidden = true; return; }
    els.chips.innerHTML = '<span class="muted">Talk series:</span>' + names.map(function (n) {
      return '<button type="button" class="chip" data-series="' + G.esc(n) + '" aria-pressed="false">' +
        G.esc(n) + " (" + counts[n] + ")</button>";
    }).join("");
    els.chips.addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-series]");
      if (!b) return;
      state.series = state.series === b.getAttribute("data-series") ? "" : b.getAttribute("data-series");
      shown = PAGE_SIZE;
      update();
    });
  }

  function matches(e) {
    if (state.year && e.date.slice(0, 4) !== state.year) return false;
    if (state.month && e.date.slice(5, 7) !== state.month) return false;
    if (state.cat && e.category !== state.cat) return false;
    if (state.org && e.organiser !== state.org) return false;
    if (state.series && e.series !== state.series) return false;
    if (state.spk && !e.speakers.some(function (s) { return s.name === state.spk; })) return false;
    if (state.q) {
      var words = norm(state.q).split(/\s+/).filter(Boolean);
      var h = e._h || (e._h = haystack(e));
      for (var i = 0; i < words.length; i++) if (h.indexOf(words[i]) === -1) return false;
    }
    return true;
  }

  // Removable tags for the filters in use, and a count on the mobile "Filters" button.
  function renderTags() {
    var html = "";
    ["q", "year", "month", "cat", "spk", "org", "series"].forEach(function (k) {
      if (!state[k]) return;
      var v = state[k];
      if (k === "month") v = G.MONTHS[+v - 1] || v;
      if (k === "cat") v = G.catLabel(v);
      html += '<button type="button" class="tag" data-clear="' + k + '" aria-label="Remove filter ' + LABELS[k] + ": " + G.esc(v) + '">' +
        "<span>" + LABELS[k] + ": " + G.esc(trim(v, 42)) + "</span>" + X_ICON + "</button>";
    });
    els.tags.innerHTML = html;
    var inPanel = ["year", "month", "cat", "spk", "org"].filter(function (k) { return state[k]; }).length;
    els.toggle.textContent = "Filters" + (inPanel ? " (" + inPanel + " in use)" : "");
  }

  function writeUrl() {
    var p = new URLSearchParams();
    KEYS.forEach(function (k) {
      if (state[k] && !(k === "order" && state[k] === "asc")) p.set(k, state[k]);
    });
    var qs = p.toString();
    history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
  }

  function render() {
    var list = all.filter(matches);
    if (state.order === "desc") list = list.slice().reverse();
    var filtering = KEYS.some(function (k) { return k !== "order" && state[k]; });
    els.clear.hidden = !filtering;
    els.count.textContent = list.length + (list.length === 1 ? " programme" : " programmes") +
      (filtering ? " match your filters" : " in total");

    if (!list.length) {
      els.list.innerHTML = '<div class="empty">No programmes match these filters. Try clearing one of them.</div>';
      els.more.hidden = true;
      return;
    }
    var html = "";
    var lastMonth = "";
    list.slice(0, shown).forEach(function (e) {
      var m = e.date.slice(0, 7);
      if (m !== lastMonth) {
        if (lastMonth) html += "</div>";
        var d = G.parseISO(e.date);
        html += '<h2 class="month-head">' + G.MONTHS[d.getMonth()] + " " + d.getFullYear() +
          '</h2><div class="event-list">';
        lastMonth = m;
      }
      html += G.eventCard(e, { calendarLink: true });
    });
    html += "</div>";
    els.list.innerHTML = html;
    var left = list.length - shown;
    els.more.hidden = left <= 0;
    if (left > 0) els.more.querySelector("button").textContent = "Show more (" + left + " remaining)";
  }

  function syncControls() {
    els.q.value = state.q;
    ["year", "month", "cat", "org", "spk", "order"].forEach(function (k) { els[k].value = state[k]; });
    els.chips.querySelectorAll("button[data-series]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-series") === state.series ? "true" : "false");
    });
  }
  function update() { syncControls(); writeUrl(); renderTags(); render(); }

  function bind() {
    var timer;
    els.q.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { state.q = els.q.value.trim(); shown = PAGE_SIZE; update(); }, 150);
    });
    ["year", "month", "cat", "org", "spk", "order"].forEach(function (k) {
      els[k].addEventListener("change", function () { state[k] = els[k].value; shown = PAGE_SIZE; update(); });
    });
    els.clear.addEventListener("click", function () {
      KEYS.forEach(function (k) { state[k] = k === "order" ? state.order : ""; });
      shown = PAGE_SIZE;
      update();
    });
    els.tags.addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-clear]");
      if (!b) return;
      state[b.getAttribute("data-clear")] = "";
      shown = PAGE_SIZE;
      update();
    });
    els.toggle.addEventListener("click", function () {
      var open = els.panel.classList.toggle("open");
      els.toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    els.more.querySelector("button").addEventListener("click", function () { shown += PAGE_SIZE; render(); });
  }

  G.loadEvents().then(function (data) {
    all = data.events;
    fillSelects();
    fillSeriesChips();
    var p = new URLSearchParams(location.search);
    KEYS.forEach(function (k) { if (p.get(k)) state[k] = p.get(k); });
    bind();
    update();
  }).catch(function (err) { G.loadError(els.list, err); });
})();
