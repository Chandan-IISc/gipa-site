/* Calendar page: monthly calendar on the left, the selected day's programmes on the right. */
(function () {
  "use strict";
  var G = window.GIPA;
  var $ = function (id) { return document.getElementById(id); };
  var els = {
    title: $("cal-title"), grid: $("cal-grid"), panel: $("day-panel"), banner: $("banner"),
    prev: $("cal-prev"), next: $("cal-next"), today: $("cal-today"),
    selMonth: $("cal-month"), selYear: $("cal-year"), legend: $("legend")
  };
  var DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  var events = [];
  var byDate = {};
  var today = G.todayISO();
  var view = { y: 0, m: 0 };      // m is 0-based
  var selected = today;
  var autoJump = null;            // message shown when the first month shown is not the current one

  function monthKey(y, m) { return y + "-" + G.pad(m + 1); }
  function eventsOn(iso) { return byDate[iso] || []; }
  function eventsInMonth(y, m) {
    var k = monthKey(y, m);
    return events.filter(function (e) { return e.date.slice(0, 7) === k; });
  }
  function firstEventDay(y, m) {
    var list = eventsInMonth(y, m);
    return list.length ? list[0].date : null;
  }

  function buildLegend() {
    var cats = G.unique(events.map(function (e) { return e.category; })).sort();
    els.legend.innerHTML = cats.map(function (c) {
      return '<span><i class="dot cat-' + G.esc(c) + '"></i>' + G.esc(G.catLabel(c)) + "</span>";
    }).join("");
  }

  function buildJump() {
    G.MONTHS.forEach(function (name, i) {
      var o = document.createElement("option");
      o.value = i; o.textContent = name;
      els.selMonth.appendChild(o);
    });
    var years = events.map(function (e) { return +e.date.slice(0, 4); });
    var nowY = new Date().getFullYear();
    var lo = Math.min.apply(null, years.concat([nowY])) - 0;
    var hi = Math.max.apply(null, years.concat([nowY])) + 1;
    for (var y = hi; y >= lo; y--) {
      var o = document.createElement("option");
      o.value = y; o.textContent = y;
      els.selYear.appendChild(o);
    }
  }

  function renderGrid() {
    els.title.textContent = G.MONTHS[view.m] + " " + view.y;
    els.selMonth.value = view.m;
    els.selYear.value = view.y;
    var first = new Date(view.y, view.m, 1).getDay();
    var days = new Date(view.y, view.m + 1, 0).getDate();
    var html = DOW.map(function (d) { return '<div class="dow" aria-hidden="true">' + d + "</div>"; }).join("");
    for (var b = 0; b < first; b++) html += '<div class="day blank" aria-hidden="true"></div>';
    for (var d = 1; d <= days; d++) {
      var iso = G.toISO(view.y, view.m, d);
      var list = eventsOn(iso);
      var cls = "day" + (list.length ? " has-events" : "") + (iso === today ? " today" : "") +
        (iso === selected ? " selected" : "");
      var label = d + " " + G.MONTHS[view.m] + " " + view.y + ", " +
        (list.length ? list.length + (list.length === 1 ? " programme" : " programmes") : "no programmes") +
        (iso === today ? ", today" : "");
      var dots = list.slice(0, 5).map(function (e) { return '<i class="dot cat-' + G.esc(e.category) + '"></i>'; }).join("");
      html += '<button type="button" class="' + cls + '" data-date="' + iso + '" aria-label="' + label +
        '" aria-pressed="' + (iso === selected ? "true" : "false") + '">' +
        '<span class="n">' + d + "</span>" +
        (list.length ? '<span class="count">' + list.length + (list.length === 1 ? " event" : " events") +
          '</span><span class="dots">' + dots + "</span>" : "") + "</button>";
    }
    // Fill the last week with blank cells so the grid ends in a complete row.
    for (var t = (first + days) % 7; t && t < 7; t++) html += '<div class="day blank" aria-hidden="true"></div>';
    els.grid.innerHTML = html;
  }

  function jumpButton(label, iso) {
    return '<button type="button" class="btn ghost small" data-goto="' + iso + '">' + G.esc(label) + "</button>";
  }

  function renderPanel() {
    var list = eventsOn(selected);
    var d = G.parseISO(selected);
    var html = '<div class="day-head"><div class="big">' + d.getDate() + "</div>" +
      '<div><span class="wd">' + G.WEEKDAYS[d.getDay()] + '</span><span class="my">' +
      G.MONTHS[d.getMonth()] + " " + d.getFullYear() + "</span></div>" +
      (selected === today ? '<span class="live">Today</span>' : "") + '</div><div class="day-body">';
    if (list.length) {
      html += '<div class="event-list">' + list.map(function (e) {
        return G.eventCard(e, { showDate: false });
      }).join("") + "</div>";
    } else {
      html += '<div class="empty">No programmes are listed for this day.</div>';
    }
    var next = events.filter(function (e) { return e.date > selected; })[0];
    var prev = events.filter(function (e) { return e.date < selected; }).pop();
    var jumps = "";
    if (prev) jumps += jumpButton("\u2190 Previous: " + G.fmtShort(prev.date), prev.date);
    if (next) jumps += jumpButton("Next: " + G.fmtShort(next.date) + " \u2192", next.date);
    if (jumps) html += '<div class="jump">' + jumps + "</div>";
    els.panel.innerHTML = html + "</div>";
  }

  function renderBanner() {
    if (!autoJump) { els.banner.hidden = true; return; }
    els.banner.hidden = false;
    els.banner.innerHTML = "<span>" + G.esc(autoJump) + "</span>" +
      '<button type="button" class="btn ghost small" id="go-today">Go to today</button>';
    $("go-today").addEventListener("click", function () { goTo(today); });
  }

  function render() { renderBanner(); renderGrid(); renderPanel(); }

  // Move the calendar to the month of `iso` and select that day.
  function goTo(iso) {
    var d = G.parseISO(iso);
    view.y = d.getFullYear(); view.m = d.getMonth();
    selected = iso;
    autoJump = null;
    history.replaceState(null, "", location.pathname + "?date=" + iso);
    render();
  }

  function stepMonth(delta) {
    var d = new Date(view.y, view.m + delta, 1);
    view.y = d.getFullYear(); view.m = d.getMonth();
    autoJump = null;
    var sameMonthAsToday = view.y === G.parseISO(today).getFullYear() && view.m === G.parseISO(today).getMonth();
    selected = sameMonthAsToday ? today : (firstEventDay(view.y, view.m) || G.toISO(view.y, view.m, 1));
    render();
  }

  function bind() {
    els.prev.addEventListener("click", function () { stepMonth(-1); });
    els.next.addEventListener("click", function () { stepMonth(1); });
    els.today.addEventListener("click", function () { goTo(today); });
    function jump() {
      view.y = +els.selYear.value; view.m = +els.selMonth.value;
      autoJump = null;
      selected = firstEventDay(view.y, view.m) || G.toISO(view.y, view.m, 1);
      render();
    }
    els.selMonth.addEventListener("change", jump);
    els.selYear.addEventListener("change", jump);
    els.grid.addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-date]");
      if (!b) return;
      selected = b.getAttribute("data-date");
      autoJump = null;
      render();
      var sel = els.grid.querySelector('[data-date="' + selected + '"]');
      if (sel) sel.focus();
    });
    els.panel.addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-goto]");
      if (b) goTo(b.getAttribute("data-goto"));
    });
  }

  function start(data) {
    events = data.events;
    events.forEach(function (e) { (byDate[e.date] = byDate[e.date] || []).push(e); });
    buildLegend();
    buildJump();
    bind();

    var asked = new URLSearchParams(location.search).get("date");
    if (asked && /^\d{4}-\d{2}-\d{2}$/.test(asked)) {
      var d = G.parseISO(asked);
      view.y = d.getFullYear(); view.m = d.getMonth(); selected = asked;
      return render();
    }
    var t = G.parseISO(today);
    view.y = t.getFullYear(); view.m = t.getMonth();
    if (!eventsInMonth(view.y, view.m).length) {
      // The current month has nothing listed: open the nearest month that has programmes.
      var upcoming = events.filter(function (e) { return e.date >= today; })[0];
      var target = upcoming || events[events.length - 1];
      if (target) {
        var td = G.parseISO(target.date);
        view.y = td.getFullYear(); view.m = td.getMonth();
        selected = target.date;
        autoJump = upcoming
          ? "Nothing is listed for the current month, so the calendar opened at the next programmes."
          : "Nothing is listed for " + G.fmtShort(today) + " or after it. Showing the most recent month with programmes.";
      }
    }
    render();
  }

  G.loadEvents().then(start).catch(function (err) { G.loadError(els.panel, err); });
})();
