/* check-programmes.html: shows what the website reads from the programmes sheet (or from data/events.json),
   the rows it could not use, and every programme as it will appear. Not linked from the menu. */
(function () {
  "use strict";
  var G = window.GIPA, el = document.getElementById("check");
  if (!G || !el) return;
  var esc = G.esc;
  var csv = new URLSearchParams(location.search).get("csv");   // for trying a sheet address before it goes live

  function render(d) {
    var ev = d.events, h = [];
    var from = d.source === "sheet"
      ? "The programmes are being read from the <strong>Google Sheet</strong>."
      : "The programmes are coming from the file <strong>data/events.json</strong>" +
        (d.sheetUrl ? ", because the sheet could not be read (" + esc(d.sheetError) + ")." : ", because no sheet address is set in data/config.json.");
    h.push('<p class="lead">' + from + "</p>");
    h.push("<p><strong>" + ev.length + "</strong> programmes" +
      (ev.length ? ", from " + esc(G.fmtShort(ev[0].date)) + " to " + esc(G.fmtShort(ev[ev.length - 1].date)) : "") + ".</p>");
    if (d.problems.length) {
      h.push('<div class="note warn"><p><strong>' + d.problems.length + " row" + (d.problems.length > 1 ? "s" : "") +
        " could not be used and " + (d.problems.length > 1 ? "are" : "is") + " left out:</strong></p><ul>" +
        d.problems.map(function (p) { return "<li>Row " + p.row + ": " + esc(p.message) + ".</li>"; }).join("") + "</ul></div>");
    } else if (d.source === "sheet") {
      h.push('<p class="ok">Every row of the sheet was understood.</p>');
    }
    // two programmes at the same time are not wrong, but worth a look
    var clash = {}, notes = [];
    ev.forEach(function (e) { if (e.start) { var k = e.date + " " + e.start; (clash[k] = clash[k] || []).push(e); } });
    Object.keys(clash).forEach(function (k) { if (clash[k].length > 1) notes.push(G.fmtShort(clash[k][0].date) + " at " + clash[k][0].start + " has " + clash[k].length + " programmes"); });
    if (notes.length) h.push('<div class="note"><p>Worth a look: ' + notes.map(esc).join("; ") + ".</p></div>");

    h.push('<div class="check-scroll"><table class="check-table"><thead><tr><th>Date</th><th>Time</th><th>Title</th><th>Type</th><th>Speakers</th></tr></thead><tbody>');
    ev.forEach(function (e) {
      var d0 = G.parseISO(e.date);
      h.push("<tr><td>" + esc(G.WEEKDAYS[d0.getDay()].slice(0, 3) + " " + G.fmtShort(e.date)) + "</td><td>" + esc(G.fmtTime(e)) +
        "</td><td lang=\"kn\">" + esc(e.title || e.series) + (e.days > 1 ? " <small>(day " + e.day + " of " + e.days + ")</small>" : "") +
        "</td><td>" + esc(e.category) + "</td><td lang=\"kn\">" + esc(e.speakers.map(function (s) { return s.name; }).join("; ")) + "</td></tr>");
    });
    h.push("</tbody></table></div>");
    el.innerHTML = h.join("");
  }

  G.loadEvents(csv ? { csv: csv } : null).then(render).catch(function (err) { G.loadError(el, err); });
})();
