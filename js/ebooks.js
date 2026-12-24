/* E-books (Resources > E-books): a card with the book's description appears when a title is hovered
   or focused with the keyboard. The descriptions are the ones on Google Play Books, saved in
   data/ebooks.json by tools/ebooks/fetch_descriptions.py. On a touch screen, where there is no hover,
   each title has a small "i" button that opens the same text under the title.
   Without this script the list still works: every title links to its page on Google Play Books. */
(function () {
  "use strict";

  var list = document.querySelector("#panel-ebooks .link-list");
  if (!list) return;

  var books = null, pending = [], loading = false;
  var tip = null, shownFor = null;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function idOf(a) {
    var m = /[?&]id=([^&]+)/.exec(a.getAttribute("href") || "");
    return m ? decodeURIComponent(m[1]) : "";
  }

  function load(cb) {
    if (books) return cb();
    pending.push(cb);
    if (loading) return;
    loading = true;
    fetch("data/ebooks.json").then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      books = d.books || {};
      pending.splice(0).forEach(function (f) { f(); });
    }).catch(function () {
      books = {};                                   // no descriptions: the plain links still work
      pending.splice(0).forEach(function (f) { f(); });
    });
  }

  /* The text of one card: English title, description, and where it comes from. */
  function content(b) {
    var h = "";
    if (b.en) h += '<p class="bt-en" lang="en">' + esc(b.en) + "</p>";
    if (b.desc) h += '<p class="bt-desc" lang="kn">' + esc(b.desc) + "</p>";
    else h += '<p class="bt-none">Google Play Books gives no description for this book. Open it there to read a free sample.</p>';
    var meta = [b.author, b.published].filter(Boolean).join(" · ");
    h += '<p class="bt-meta">' + (meta ? esc(meta) + " · " : "") + "Opens Google Play Books</p>";
    return h;
  }

  /* ---- hover and keyboard ---- */
  function ensureTip() {
    if (tip) return tip;
    tip = document.createElement("div");
    tip.className = "book-tip";
    tip.id = "book-tip";
    tip.setAttribute("role", "tooltip");
    tip.hidden = true;
    document.body.appendChild(tip);
    return tip;
  }

  function place(a) {
    var r = a.closest("li").getBoundingClientRect();
    var w = tip.offsetWidth, h = tip.offsetHeight, m = 10;
    var left = Math.min(Math.max(m, r.left), window.innerWidth - w - m);
    var top = r.bottom + 6;
    if (top + h > window.innerHeight - m) top = Math.max(m, r.top - h - 6);
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  }

  function show(a) {
    if (window.matchMedia("(hover: none)").matches && a !== document.activeElement) return;
    shownFor = a;
    load(function () {
      if (shownFor !== a) return;                   // the pointer has moved on while the data loaded
      var b = books[idOf(a)];
      if (!b) return;
      ensureTip().innerHTML = content(b);
      tip.hidden = false;
      place(a);
      a.setAttribute("aria-describedby", "book-tip");
    });
  }
  function hide() {
    if (shownFor) shownFor.removeAttribute("aria-describedby");
    shownFor = null;
    if (tip) tip.hidden = true;
  }

  list.addEventListener("mouseover", function (e) {
    var a = e.target.closest("a");
    if (a && list.contains(a) && a !== shownFor) show(a);
  });
  list.addEventListener("mouseout", function (e) {
    var to = e.relatedTarget;
    if (to && shownFor && shownFor.closest("li").contains(to)) return;
    hide();
  });
  list.addEventListener("focusin", function (e) {
    var a = e.target.closest("a");
    if (a && list.contains(a)) show(a);
  });
  list.addEventListener("focusout", hide);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
  // Scrolling hides a hover card (the pointer is now over another row), but a card shown for the
  // keyboard focus stays: tabbing down the list scrolls the page, so it just follows its row.
  window.addEventListener("scroll", function () {
    if (shownFor && shownFor === document.activeElement && tip && !tip.hidden) place(shownFor);
    else hide();
  }, { passive: true });
  window.addEventListener("resize", hide);

  /* ---- touch screens: an "i" button under which the description opens ---- */
  [].forEach.call(list.querySelectorAll("li"), function (li) {
    var a = li.querySelector("a");
    if (!a) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "book-more";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", "About this book: " + a.textContent.trim());
    btn.textContent = "i";
    li.appendChild(btn);
  });
  list.addEventListener("click", function (e) {
    var btn = e.target.closest(".book-more");
    if (!btn) return;
    var li = btn.closest("li");
    var note = li.querySelector(".book-note");
    if (note) {                                     // already open: close it
      note.remove();
      btn.setAttribute("aria-expanded", "false");
      return;
    }
    load(function () {
      var b = books[idOf(li.querySelector("a"))];
      if (!b) return;
      note = document.createElement("div");
      note.className = "book-note";
      note.innerHTML = content(b);
      li.appendChild(note);
      btn.setAttribute("aria-expanded", "true");
    });
  });
})();
