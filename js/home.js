/* Home page: "Programme of the day" and "Kagga of the day".
   Programme of the day shows today's programmes. If none is listed for today, it shows the next day
   that has one, followed by a short "Coming up" list. Kagga of the day cycles through data/kaggas.json,
   one verse per calendar day. */
(function () {
  "use strict";
  var G = window.GIPA;
  var potd = document.getElementById("potd");
  var kaggaEl = document.getElementById("kagga");
  var today = G.todayISO();

  // ---- Programme of the day ----
  function rangeLabel(a, b) {
    var da = G.parseISO(a), db = G.parseISO(b);
    var m = function (d) { return G.MONTHS[d.getMonth()].slice(0, 3); };
    if (a === b) return da.getDate() + " " + m(da);
    if (da.getMonth() === db.getMonth()) return da.getDate() + "\u2013" + db.getDate() + " " + m(da);
    return da.getDate() + " " + m(da) + " \u2013 " + db.getDate() + " " + m(db);
  }
  // Runs of the same programme on consecutive days become one line: "4-7 Jan  Title".
  function groupRuns(list) {
    var runs = [];
    list.forEach(function (e) {
      var last = runs[runs.length - 1];
      var who = e.speakers.map(function (s) { return s.name; }).join("|");
      if (last && last.title === e.title && last.who === who && e.date > last.to) {
        last.to = e.date;
      } else {
        runs.push({ from: e.date, to: e.date, title: e.title, who: who, name: e.speakers.length ? e.speakers[0].name : "" });
      }
    });
    return runs;
  }

  G.loadEvents().then(function (data) {
    var all = data.events;
    var d, heading, when, shown, rest, live = false;
    var todays = all.filter(function (e) { return e.date === today; });
    var future = all.filter(function (e) { return e.date > today; });

    if (todays.length) {
      shown = todays; live = true; heading = "Programme of the day";
      when = "Today, " + G.fmtLong(today);
      rest = future;
    } else if (future.length) {
      d = future[0].date;
      shown = future.filter(function (e) { return e.date === d; });
      heading = "Programme of the day";
      when = "Nothing is listed for today. Next programme: " + G.fmtLong(d);
      rest = future.filter(function (e) { return e.date > d; });
    } else {
      d = all.length ? all[all.length - 1].date : today;
      shown = all.filter(function (e) { return e.date === d; });
      heading = "Latest programme";
      when = G.fmtLong(d);
      rest = [];
    }
    if (todays.length) rest = future.filter(function (e) { return e.date > today; });

    var runs = groupRuns(rest).slice(0, 4);
    var later = runs.length
      ? '<div class="later"><h3>Coming up</h3><ul>' + runs.map(function (r) {
        return "<li><time>" + rangeLabel(r.from, r.to) + "</time><span>" + G.esc(r.title) +
          (r.name ? ' <span class="muted">&middot; ' + G.esc(r.name) + "</span>" : "") + "</span></li>";
      }).join("") + "</ul></div>"
      : "";

    potd.innerHTML =
      '<p class="kicker">' + (live ? '<span class="live">Today</span>' : "Programme") + "</p>" +
      "<h2>" + heading + "</h2>" +
      '<p class="when">' + G.esc(when) + "</p>" +
      '<div class="event-list">' + shown.map(function (e) { return G.eventCard(e, { showDate: false }); }).join("") + "</div>" +
      '<div class="actions"><a class="btn" href="programmes.html">All programmes</a>' +
      '<a class="btn ghost" href="events.html' + (shown.length ? "?date=" + shown[0].date : "") + '">Monthly calendar</a></div>' + later;
  }).catch(function (err) { G.loadError(potd, err); });

  // ---- Kagga of the day ----
  function dayNumber() {
    var n = new Date();
    return Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 86400000);
  }
  fetch("data/kaggas.json", { cache: "no-cache" }).then(function (r) {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }).then(function (data) {
    var verses = data.verses;
    var idx = dayNumber() % verses.length;
    function paint() {
      kaggaEl.innerHTML =
        '<p class="kicker">Mankutimmana Kagga</p><h2>Kagga of the day</h2>' +
        '<blockquote class="verse" lang="kn" style="margin:0"><p>' + G.esc(verses[idx].text).replace(/ \|/g, "\u00a0|") + "</p>" +
        "<cite>" + G.esc(data.book) + " &middot; " + G.esc(data.author) + "</cite></blockquote>" +
        '<button type="button" class="link-btn again">Another verse</button>';
      kaggaEl.querySelector(".again").addEventListener("click", function () {
        idx = (idx + 1) % verses.length;
        paint();
      });
    }
    paint();
  }).catch(function () { kaggaEl.innerHTML = '<div class="empty">The verse could not be loaded.</div>'; });
})();
