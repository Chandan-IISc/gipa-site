/* Shared helpers for the events data (data/events.json).
   Used by the home page, the Programmes page and the Calendar page. */
window.GIPA = (function () {
  "use strict";

  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December"];

  // Category -> label shown to visitors. Anything not listed is shown as it is.
  var CATEGORIES = {
    Lecture: "Lecture (ಉಪನ್ಯಾಸ)",
    Discourse: "Discourse (ಪ್ರವಚನ)",
    Music: "Music (ಸಂಗೀತ)",
    Dance: "Dance (ನೃತ್ಯ)",
    Harikathe: "Harikathe (ಹರಿಕಥೆ)",
    Gamaka: "Gamaka (ಗಮಕ)",
    Avadhana: "Avadhana (ಅವಧಾನ)"
  };

  var cache = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function toISO(y, m, d) { return y + "-" + pad(m + 1) + "-" + pad(d); } // m is 0-based
  function parseISO(iso) {
    var p = iso.split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function todayISO() {
    var n = new Date();
    return toISO(n.getFullYear(), n.getMonth(), n.getDate());
  }
  function fmtLong(iso) {
    var d = parseISO(iso);
    return WEEKDAYS[d.getDay()] + ", " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }
  function fmtShort(iso) {
    var d = parseISO(iso);
    return d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3) + " " + d.getFullYear();
  }
  function clock(hhmm) {
    var p = hhmm.split(":");
    var h = +p[0];
    var suffix = h >= 12 ? "pm" : "am";
    h = h % 12 || 12;
    return h + ":" + p[1] + " " + suffix;
  }
  function fmtTime(e) {
    if (e.start && e.end) return clock(e.start) + " - " + clock(e.end);
    if (e.start) return clock(e.start);
    return e.time_label || "";
  }
  function catLabel(c) { return CATEGORIES[c] || c || "Other"; }

  async function loadEvents() {
    if (cache) return cache;
    var res = await fetch("data/events.json", { cache: "no-cache" });
    if (!res.ok) throw new Error("events.json: HTTP " + res.status);
    var data = await res.json();
    var venue = (data.meta && data.meta.default_venue) || "";
    data.events.forEach(function (e) {
      e.speakers = e.speakers || [];
      e.venue = e.venue || venue;
      e.category = e.category || "Other";
    });
    data.events.sort(function (a, b) {
      return (a.date + (a.start || "")).localeCompare(b.date + (b.start || ""));
    });
    cache = data;
    return data;
  }

  function unique(list) {
    return list.filter(function (v, i) { return v && list.indexOf(v) === i; });
  }

  var ICON_CLOCK = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var ICON_PIN = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>';

  // One programme as an HTML card. opts.showDate=false drops the date block
  // (used where the date is already shown, such as the day panel on the Calendar page).
  function eventCard(e, opts) {
    opts = opts || {};
    var showDate = opts.showDate !== false;
    var d = parseISO(e.date);
    var block = showDate
      ? '<div class="date-block" aria-hidden="true"><span class="wd">' + WEEKDAYS[d.getDay()].slice(0, 3) +
        '</span><span class="d">' + d.getDate() +
        '</span><span class="m">' + MONTHS[d.getMonth()].slice(0, 3) +
        '</span><span class="y">' + d.getFullYear() + "</span></div>"
      : "";
    var title = e.title || e.series;
    var part = (e.series_part ? '<span class="badge part">Part ' + e.series_part + "</span>" : "") +
      (e.days > 1 && e.day ? '<span class="badge part">Day ' + e.day + " of " + e.days + "</span>" : "");
    var people = e.speakers.length
      ? '<ul class="people">' + e.speakers.map(function (s) {
        return "<li><strong>" + esc(s.name) + "</strong>" +
          (s.info ? ' <span class="role">(' + esc(s.info) + ")</span>" : "") +
          (s.role ? ' <span class="role">&ndash; ' + esc(s.role) + "</span>" : "") + "</li>";
      }).join("") + "</ul>"
      : "";
    var meta = [];
    var t = fmtTime(e);
    if (t) meta.push("<span>" + ICON_CLOCK + esc(t) + "</span>");
    if (e.venue) meta.push("<span>" + ICON_PIN + esc(e.venue) + "</span>");
    var by = e.organiser ? '<div class="by">Sponsor / endowment: ' + esc(e.organiser) + "</div>" : "";
    var notes = e.notes ? '<div class="by">' + esc(e.notes) + "</div>" : "";
    var link = opts.calendarLink
      ? '<div class="links"><a href="events.html?date=' + e.date + '">See on calendar &rarr;</a></div>'
      : "";
    return '<article class="event cat-' + esc(e.category) + (showDate ? "" : " nodate") + '">' + block +
      '<div class="event-body"><div class="event-top"><span class="badge">' + esc(catLabel(e.category)) + "</span>" + part + "</div>" +
      "<h3>" + esc(title) + "</h3>" + people +
      (meta.length ? '<div class="meta">' + meta.join("") + "</div>" : "") +
      by + notes + link + "</div></article>";
  }

  function loadError(target, err) {
    target.innerHTML = '<div class="empty">Could not load the events data (' + esc(err.message) +
      "). Open this site through the local web server, for example http://localhost:8000, " +
      "not by double-clicking the file.</div>";
  }

  return {
    WEEKDAYS: WEEKDAYS, MONTHS: MONTHS, CATEGORIES: CATEGORIES,
    esc: esc, pad: pad, toISO: toISO, parseISO: parseISO, todayISO: todayISO,
    fmtLong: fmtLong, fmtShort: fmtShort, fmtTime: fmtTime, catLabel: catLabel,
    loadEvents: loadEvents, eventCard: eventCard, unique: unique, loadError: loadError
  };
})();
