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

  /* ---------- Add a programme to the visitor's own calendar ----------
     "Google" opens Google Calendar's own "new event" page with the details filled in.
     "Apple / Outlook" downloads a small calendar file, which Apple Calendar, Outlook and most other
     calendar programmes open and add. Times are Indian Standard Time. Nothing is sent to any server by us. */
  var ADDRESS = "Bull Temple Road, N. R. Colony, Bengaluru 560 019";

  function stamp(iso, hhmm) { return iso.replace(/-/g, "") + "T" + hhmm.replace(":", "") + "00"; }
  function addMinutes(iso, hhmm, mins) {           // returns [iso, "HH:MM"] after adding minutes (IST has no daylight saving)
    var d = parseISO(iso);
    var p = hhmm.split(":");
    d.setHours(+p[0], +p[1] + mins, 0, 0);
    return [toISO(d.getFullYear(), d.getMonth(), d.getDate()), pad(d.getHours()) + ":" + pad(d.getMinutes())];
  }
  function calTitle(e) {
    var t = e.title || e.series || "";
    return e.days > 1 && e.day ? t + " (Day " + e.day + " of " + e.days + ")" : t;
  }
  function calPlace(e) {
    return (e.venue ? e.venue + ", " : "") + "Gokhale Institute of Public Affairs, " + ADDRESS;
  }
  function calDetails(e) {
    var lines = [];
    e.speakers.forEach(function (s) {
      lines.push(s.name + (s.info ? " (" + s.info + ")" : "") + (s.role ? " - " + s.role : ""));
    });
    if (e.organiser) lines.push("Sponsor / endowment: " + e.organiser);
    if (e.notes) lines.push(e.notes);
    lines.push("");
    lines.push("Gokhale Institute of Public Affairs");
    lines.push(new URL("events.html?date=" + e.date, window.location.href).href);
    return lines.join("\n");
  }
  function calTimes(e) {                              // [start stamp, end stamp] or null for a programme with no time
    if (!e.start) return null;
    var end = e.end ? [e.date, e.end] : addMinutes(e.date, e.start, 90);
    if (end[0] === e.date && end[1] <= e.start) end = addMinutes(e.date, e.start, 90);
    return [stamp(e.date, e.start), stamp(end[0], end[1])];
  }
  function googleUrl(e) {
    var t = calTimes(e);
    var dates = t ? t[0] + "/" + t[1] : e.date.replace(/-/g, "") + "/" + addMinutes(e.date, "00:00", 24 * 60)[0].replace(/-/g, "");
    return "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" + encodeURIComponent(calTitle(e)) +
      "&dates=" + dates + (t ? "&ctz=Asia/Kolkata" : "") +
      "&details=" + encodeURIComponent(calDetails(e)) +
      "&location=" + encodeURIComponent(calPlace(e));
  }

  // Calendar files are text with CRLF line ends, lines folded at 75 bytes, and , ; \ escaped.
  function icsEscape(v) {
    return String(v).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  }
  function icsFold(line) {
    var enc = new TextEncoder(), out = [], cur = "", bytes = 0, limit = 75;
    Array.from(line).forEach(function (ch) {
      var n = enc.encode(ch).length;
      if (bytes + n > limit) { out.push(cur); cur = " "; bytes = 1; limit = 75; }
      cur += ch; bytes += n;
    });
    out.push(cur);
    return out.join("\r\n");
  }
  function icsFile(e) {
    var t = calTimes(e);
    var now = new Date();
    var utc = now.getUTCFullYear() + pad(now.getUTCMonth() + 1) + pad(now.getUTCDate()) + "T" +
      pad(now.getUTCHours()) + pad(now.getUTCMinutes()) + pad(now.getUTCSeconds()) + "Z";
    var when = t
      ? ["DTSTART;TZID=Asia/Kolkata:" + t[0], "DTEND;TZID=Asia/Kolkata:" + t[1]]
      : ["DTSTART;VALUE=DATE:" + e.date.replace(/-/g, ""), "DTEND;VALUE=DATE:" + addMinutes(e.date, "00:00", 24 * 60)[0].replace(/-/g, "")];
    var lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Gokhale Institute of Public Affairs//Programmes//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VTIMEZONE", "TZID:Asia/Kolkata", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0530", "TZOFFSETTO:+0530", "TZNAME:IST", "END:STANDARD", "END:VTIMEZONE",
      "BEGIN:VEVENT", "UID:" + e.id + "@gipa-programmes", "DTSTAMP:" + utc
    ].concat(when, [
      "SUMMARY:" + icsEscape(calTitle(e)),
      "DESCRIPTION:" + icsEscape(calDetails(e)),
      "LOCATION:" + icsEscape(calPlace(e)),
      "END:VEVENT", "END:VCALENDAR"
    ]);
    return lines.map(icsFold).join("\r\n") + "\r\n";
  }
  function downloadIcs(e) {
    var blob = new Blob([icsFile(e)], { type: "text/calendar;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = "gipa-" + e.id + ".ics";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-ics]");
    if (!b || !cache) return;
    var e = cache.events.filter(function (x) { return x.id === b.getAttribute("data-ics"); })[0];
    if (e) downloadIcs(e);
  });

  var ICON_CAL = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M12 13v4M10 15h4"/></svg>';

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
    var addcal = e.date >= todayISO()
      ? '<div class="addcal">' + ICON_CAL + '<span>Add to calendar</span>' +
        '<a href="' + esc(googleUrl(e)) + '" target="_blank" rel="noopener" aria-label="Add to Google Calendar (opens a new tab)">Google</a>' +
        '<button type="button" data-ics="' + esc(e.id) + '" aria-label="Download a calendar file for Apple Calendar, Outlook and others">Apple / Outlook</button></div>'
      : "";
    var link = opts.calendarLink
      ? '<div class="links"><a href="events.html?date=' + e.date + '">See on calendar &rarr;</a></div>'
      : "";
    return '<article class="event cat-' + esc(e.category) + (showDate ? "" : " nodate") + '">' + block +
      '<div class="event-body"><div class="event-top"><span class="badge">' + esc(catLabel(e.category)) + "</span>" + part + "</div>" +
      "<h3>" + esc(title) + "</h3>" + people +
      (meta.length ? '<div class="meta">' + meta.join("") + "</div>" : "") +
      by + notes + addcal + link + "</div></article>";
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
