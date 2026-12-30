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

  /* ---------- Where the programmes come from ----------
     data/config.json may hold "programmes_sheet_csv", the web address of a Google Sheet published as CSV.
     When it is filled in, the programmes are read from that sheet, so the Institute's staff change them in the sheet
     (signed in with their Google account) and the site follows, with no files to edit. If the address is empty, or the
     sheet cannot be read, the programmes in data/events.json are shown instead. See tools/sheet/HOW-TO-UPDATE-PROGRAMMES.md. */

  // A small, strict CSV reader (quotes, commas and line breaks inside cells, Kannada text, optional byte-order mark).
  function parseCSV(text) {
    var rows = [], row = [], field = "", q = false, i = 0, c;
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    for (; i < text.length; i++) {
      c = text.charAt(i);
      if (q) {
        if (c === '"') { if (text.charAt(i + 1) === '"') { field += '"'; i++; } else q = false; }
        else field += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text.charAt(i + 1) === "\n") i++;
        row.push(field); field = ""; rows.push(row); row = [];
      } else field += c;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  var MONTH_NAMES = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function makeDate(y, m, d) {                       // m is 1-based; null if the day does not exist
    var t = new Date(y, m - 1, d);
    return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d ? toISO(y, m - 1, d) : null;
  }
  // 2027-03-15, 15/03/2027, 15.3.2027 and "15 Mar 2027" are accepted. Slashes are read day first, as in India.
  function cleanDate(v) {
    var m;
    v = String(v || "").trim();
    if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return makeDate(+m[1], +m[2], +m[3]);
    if ((m = v.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/))) return makeDate(+m[3], +m[2], +m[1]);
    if ((m = v.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/)) && MONTH_NAMES[m[2].slice(0, 3).toLowerCase()]) {
      return makeDate(+m[3], MONTH_NAMES[m[2].slice(0, 3).toLowerCase()], +m[1]);
    }
    return null;
  }
  // 18:00, 18.00, 6:00 pm and 6.00PM are accepted. "" means no time; null means not understood.
  function cleanTime(v) {
    var m;
    v = String(v || "").trim().toLowerCase().replace(/\./g, ":");
    if (!v) return "";
    m = v.match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm)?$/);
    if (!m) return null;
    var h = +m[1], mi = m[2] ? +m[2] : 0;
    if (m[3] === "pm" && h < 12) h += 12;
    if (m[3] === "am" && h === 12) h = 0;
    return h > 23 || mi > 59 ? null : pad(h) + ":" + pad(mi);
  }

  var SHEET_COLUMNS = {
    date: "date", start: "start", starttime: "start", end: "end", endtime: "end", title: "title",
    type: "category", category: "category", series: "series", part: "part", seriespart: "part",
    day: "day", days: "days", ofdays: "days", totaldays: "days",
    sponsor: "organiser", endowment: "organiser", sponsorendowment: "organiser", organiser: "organiser", organizer: "organiser",
    venue: "venue", notes: "notes", note: "notes"
  };

  // Rows of the sheet -> the same shape as data/events.json. Rows that cannot be used are listed in `problems`.
  function eventsFromSheet(rows) {
    var problems = [], events = [], seen = {};
    if (!rows.length) throw new Error("the sheet is empty");
    var cols = rows[0].map(function (h) {
      var k = String(h).toLowerCase().replace(/[^a-z0-9]/g, "");
      var m = k.match(/^speaker(\d)(role|details|detail|info|about)?$/);
      if (m) return { sp: +m[1], f: !m[2] ? "name" : m[2] === "role" ? "role" : "info" };
      return SHEET_COLUMNS[k] ? { f: SHEET_COLUMNS[k] } : null;
    });
    if (!cols.some(function (c) { return c && c.f === "date"; }) || !cols.some(function (c) { return c && c.f === "title"; })) {
      throw new Error("the first row of the sheet must have the headings Date and Title");
    }
    rows.slice(1).forEach(function (r, idx) {
      var n = idx + 2, v = {}, sp = {};
      cols.forEach(function (c, j) {
        if (!c) return;
        var x = String(r[j] == null ? "" : r[j]).trim();
        if (c.sp) { (sp[c.sp] = sp[c.sp] || {})[c.f] = x; } else v[c.f] = x;
      });
      var any = Object.keys(v).some(function (k) { return v[k]; }) || Object.keys(sp).some(function (k) { return sp[k].name; });
      if (!any) return;                              // a blank row
      var date = cleanDate(v.date), start = cleanTime(v.start), end = cleanTime(v.end), err = null;
      if (!date) err = "the date \u201c" + (v.date || "") + "\u201d is missing or not understood (write it as 2027-03-15)";
      else if (!v.title && !v.series) err = "there is no title";
      else if (start === null) err = "the start time \u201c" + v.start + "\u201d is not understood (write it as 18:00)";
      else if (end === null) err = "the end time \u201c" + v.end + "\u201d is not understood (write it as 19:30)";
      if (err) { problems.push({ row: n, message: err }); return; }
      seen[date] = (seen[date] || 0) + 1;
      events.push({
        id: date + "-" + seen[date], date: date, start: start || "", end: end || "", time_label: "",
        title: v.title || "", category: v.category || "Other", series: v.series || "",
        series_part: v.part ? (isNaN(+v.part) ? v.part : +v.part) : null,
        day: +v.day || 1, days: +v.days || 1,
        speakers: Object.keys(sp).sort().map(function (k) { return sp[k]; })
          .filter(function (x) { return x.name; })
          .map(function (x) { return { name: x.name, role: x.role || "", info: x.info || "" }; }),
        organiser: v.organiser || "", venue: v.venue || "", notes: v.notes || ""
      });
    });
    return { events: events, problems: problems };
  }

  async function readConfig() {
    try {
      var r = await fetch("data/config.json", { cache: "no-cache" });
      return r.ok ? await r.json() : {};
    } catch (e) { return {}; }
  }

  // opts.csv: read this sheet address instead of the one in data/config.json (used by check-programmes.html).
  async function loadEvents(opts) {
    if (cache && !(opts && opts.csv)) return cache;
    var cfg = await readConfig();
    var url = (opts && opts.csv) || cfg.programmes_sheet_csv || "";
    var data = null, sheetError = "";
    if (url) {
      try {
        var sres = await fetch(url, { cache: "no-cache" });
        if (!sres.ok) throw new Error("HTTP " + sres.status);
        var text = await sres.text();
        if (/^\s*</.test(text)) throw new Error("the address does not give the sheet itself (is it published to the web as CSV?)");
        var parsed = eventsFromSheet(parseCSV(text));
        if (!parsed.events.length) throw new Error("the sheet has no usable programme rows");
        data = { meta: { default_venue: cfg.default_venue || "" }, events: parsed.events, source: "sheet", problems: parsed.problems };
      } catch (err) {
        sheetError = err.message;
        if (window.console) console.warn("Programmes sheet not used: " + err.message + ". Showing data/events.json instead.");
      }
    }
    if (!data) {
      var res = await fetch("data/events.json", { cache: "no-cache" });
      if (!res.ok) throw new Error("events.json: HTTP " + res.status);
      data = await res.json();
      data.source = "file"; data.problems = []; data.sheetError = sheetError; data.sheetUrl = url;
      if (!(data.meta && data.meta.default_venue) && cfg.default_venue) data.meta = { default_venue: cfg.default_venue };
    }
    var venue = (data.meta && data.meta.default_venue) || cfg.default_venue || "";
    data.events.forEach(function (e) {
      e.speakers = e.speakers || [];
      e.venue = e.venue || venue;
      e.category = e.category || "Other";
    });
    data.events.sort(function (a, b) {
      return (a.date + (a.start || "")).localeCompare(b.date + (b.start || ""));
    });
    if (!(opts && opts.csv)) cache = data;
    return data;
  }

  function unique(list) {
    return list.filter(function (v, i) { return v && list.indexOf(v) === i; });
  }

  /* ---------- Add a programme to the visitor's own calendar ----------
     "Google Calendar" opens Google Calendar's own "new event" page with the details filled in.
     "Apple Calendar" downloads a small calendar file, which Apple Calendar, Outlook and most other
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
      ? '<div class="addcal"><span class="addcal-label">' + ICON_CAL + 'Add to your calendar</span>' +
        '<a class="addcal-btn" href="' + esc(googleUrl(e)) + '" target="_blank" rel="noopener" aria-label="Add to Google Calendar (opens a new tab)">Google Calendar</a>' +
        '<button type="button" class="addcal-btn" data-ics="' + esc(e.id) + '" aria-label="Add to Apple Calendar or Outlook (downloads a calendar file)">Apple Calendar</button></div>'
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
    loadEvents: loadEvents, eventCard: eventCard, unique: unique, loadError: loadError,
    parseCSV: parseCSV, eventsFromSheet: eventsFromSheet
  };
})();
