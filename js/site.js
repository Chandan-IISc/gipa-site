/* Shared page layout: top bar, header, menu, breadcrumbs, contents list and footer are written here
   once, so a change to the menu only has to be made in this file. */
(function () {
  "use strict";

  // The menu. A plain entry is a link; an entry with "items" is a drop-down group.
  // Each link in a group is [file, label, page id, optional short description shown under the label].
  var NAV = [
    { href: "index.html", label: "Home", page: "home" },
    { label: "About", href: "background.html", items: [
      ["background.html", "Background", "background"],
      ["founder.html", "The Founder", "founder"],
      ["council.html", "Council of Management", "council"]
    ] },
    { label: "Activities", href: "activities.html", items: [
      ["activities.html#programmes", "About our programmes", "activities"],
      ["activities.html#study-circle", "Study Circle", "activities"],
      ["activities.html#library", "Library", "activities"],
      ["activities.html#reading-room", "Reading Room", "activities"],
      ["activities.html#puraskara", "The DVG Smaraka Puraskara", "activities"]
    ] },
    { href: "programmes.html", label: "Programmes", page: "programmes" },
    { href: "events.html", label: "Calendar", page: "events" },
    { label: "Resources", href: "resources.html", items: [
      ["resources.html#youtube", "YouTube Channel", "resources", "Search and watch the lectures"],
      ["archive.html", "Archives", "archive", "Public Affairs, 1949 to 1982"],
      ["resources.html#ebooks", "E-books", "resources"],
      ["resources.html#gallery", "Gallery", "resources"]
    ] },
    { href: "contact.html", label: "Contact Us", page: "contact" },
    { href: "support.html", label: "Support Us", page: "support", cta: true }
  ];

  var current = document.body.getAttribute("data-page") || "";

  function here(page) { return page === current ? ' aria-current="page"' : ""; }

  var items = NAV.map(function (n) {
    if (!n.items) {
      return '<li><a class="nav-link' + (n.cta ? " nav-cta" : "") + '" href="' + n.href + '"' + here(n.page) + ">" + n.label + "</a></li>";
    }
    var inGroup = n.items.some(function (i) { return i[2] === current; });
    var sub = n.items.map(function (i) {
      var single = n.items.filter(function (x) { return x[2] === i[2]; }).length === 1;
      return '<li><a href="' + i[0] + '"' + (single ? here(i[2]) : "") + ">" + i[1] +
        (i[3] ? "<small>" + i[3] + "</small>" : "") + "</a></li>";
    }).join("");
    return '<li class="has-sub' + (inGroup ? " is-current" : "") + '">' +
      '<button class="nav-link" type="button" aria-expanded="false" aria-haspopup="true">' + n.label +
      '<span class="caret" aria-hidden="true"></span></button><ul class="sub">' + sub + "</ul></li>";
  }).join("");

  var header =
    '<a class="skip-link" href="#main">Skip to content</a>' +
    '<div class="topbar"><div class="container">' +
    '<span class="topbar-address">Bull Temple Road, N. R. Colony, Bengaluru 560 004</span>' +
    '<span><a href="tel:+918026613148">080-26613148</a><span class="sep">|</span>' +
    '<a href="#" data-mail="blr.gipa|gmail.com">blr.gipa at gmail.com</a></span></div></div>' +
    '<header class="site-header"><div class="container bar">' +
    '<a class="brand" href="index.html"><img src="images/logo.png" alt="" width="52" height="52">' +
    '<span><span class="brand-name">Gokhale Institute of Public Affairs</span>' +
    '<span class="brand-sub" lang="kn">ಗೋಖಲೆ ಸಾರ್ವಜನಿಕ ವಿಚಾರ ಸಂಸ್ಥೆ</span></span></a>' +
    '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">' +
    '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>Menu</button>' +
    '<nav class="site-nav" id="site-nav" aria-label="Main"><ul class="nav-list">' + items + "</ul></nav>" +
    "</div></header>";

  var footLinks = [
    ["background.html", "Background"], ["founder.html", "The Founder"], ["council.html", "Council of Management"],
    ["activities.html", "Activities"], ["programmes.html", "Programmes"], ["events.html", "Calendar"],
    ["resources.html", "Resources"], ["support.html", "Support Us"], ["contact.html", "Contact Us"]
  ];
  var footer =
    '<footer class="site-footer"><div class="container foot-top">' +
    '<div><div class="foot-brand"><img src="images/logo.png" alt="" width="54" height="54">' +
    "<strong>Gokhale Institute<br>of Public Affairs</strong></div>" +
    '<p class="foot-quote">Public life must be spiritualized<br><span class="muted-light">&mdash;Gopal Krishna Gokhale</span></p></div>' +
    '<nav aria-label="Footer"><h2>Explore</h2><ul>' +
    footLinks.map(function (l) { return '<li><a href="' + l[0] + '">' + l[1] + "</a></li>"; }).join("") +
    "</ul></nav>" +
    "<div><h2>Visit and contact</h2><address><strong>Gokhale Institute of Public Affairs</strong><br>" +
    "Bull Temple Road, N. R. Colony<br>Bengaluru 560 004, Karnataka<br>" +
    'Ph: <a href="tel:+918026613148">080-26613148</a><br>' +
    'E-mail: <a href="#" data-mail="blr.gipa|gmail.com">blr.gipa at gmail.com</a></address></div>' +
    '</div><div class="container foot-bottom"><div class="foot-credit"><span>&copy; Gokhale Institute of Public Affairs, Bengaluru</span>' +
    '<span>Developed and maintained by Chandan Jayaram</span></div>' +
    '<span>Contributions are eligible for deduction under Section 80G.</span></div></footer>';

  document.body.insertAdjacentHTML("afterbegin", header);
  document.body.insertAdjacentHTML("beforeend", footer);

  var main = document.querySelector("main");
  if (main && !main.id) main.id = "main";

  // Breadcrumb above the page title: Home / group / page.
  var crumbHost = document.querySelector(".page-hero .container");
  var h1 = document.querySelector(".page-hero h1");
  if (crumbHost && current && current !== "home") {
    var trail = null;
    NAV.forEach(function (n) {
      if (n.items) {
        var hits = n.items.filter(function (i) { return i[2] === current; });
        // A page that several menu entries point to (Resources, Activities) is the group's own page: Home / Resources.
        // A page with its own entry is Home / group / page, and the group is a link when it has a page of its own
        // (Resources, Activities, and About, which opens its first page, Background).
        if (hits.length === 1) trail = [["index.html", "Home"], [n.href || null, n.label], [null, hits[0][1]]];
        else if (hits.length) trail = [["index.html", "Home"], [null, n.label]];
      } else if (n.page === current) {
        trail = [["index.html", "Home"], [null, n.label]];
      }
    });
    if (trail) {
      var thisFile = location.pathname.split("/").pop() || "index.html";
      var html = trail.map(function (t, idx) {
        var last = idx === trail.length - 1;
        // The group name is a link, except on the page it would lead to (About on the Background page).
        var node = t[0] && !last && t[0] !== thisFile ? '<a href="' + t[0] + '">' + t[1] + "</a>"
          : "<span" + (last ? ' aria-current="page"' : "") + ">" + t[1] + "</span>";
        return (idx ? '<span aria-hidden="true">/</span>' : "") + node;
      }).join("");
      crumbHost.insertAdjacentHTML("afterbegin", '<nav class="crumbs" aria-label="Breadcrumb">' + html + "</nav>");
    }
  }

  // Menu behaviour: mobile toggle and drop-downs (click, Enter or Space; Esc closes; mouse hover also works).
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  var groups = [].slice.call(document.querySelectorAll(".has-sub"));

  function closeGroups(except) {
    groups.forEach(function (li) {
      if (li === except) return;
      li.classList.remove("open");
      li.querySelector("button").setAttribute("aria-expanded", "false");
    });
  }
  toggle.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  groups.forEach(function (li) {
    var b = li.querySelector("button");
    b.addEventListener("click", function () {
      var open = !li.classList.contains("open");
      closeGroups(li);
      li.classList.toggle("open", open);
      b.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });
  // A link to a tab on the page you are already on should close the menu.
  document.querySelectorAll(".site-nav a").forEach(function (a) {
    a.addEventListener("click", function () {
      closeGroups();
      nav.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });
  document.addEventListener("click", function (ev) {
    if (!ev.target.closest(".has-sub")) closeGroups();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape") return;
    var openGroup = document.querySelector(".has-sub.open");
    closeGroups();
    if (openGroup) openGroup.querySelector("button").focus();
    if (nav.classList.contains("open")) {
      nav.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.focus();
    }
  });

  // E-mail addresses are built here so they are not sitting in the page source.
  document.querySelectorAll("[data-mail]").forEach(function (a) {
    var p = a.getAttribute("data-mail").split("|");
    var addr = p[0] + "@" + p[1];
    a.href = "mailto:" + addr;
    a.textContent = addr;
  });

  // Contents list for long pages: <aside class="toc"></aside> next to a .prose block.
  var toc = document.querySelector(".toc");
  if (toc) {
    var heads = [].slice.call(document.querySelectorAll(".reading-layout .prose h2"));
    if (heads.length < 3) {
      toc.hidden = true;
      var lay = toc.closest(".reading-layout");
      if (lay) lay.classList.add("no-toc");
    } else {
      var links = heads.map(function (h, i) {
        if (!h.id) h.id = "sec-" + (i + 1);
        return '<a href="#' + h.id + '">' + h.textContent + "</a>";
      }).join("");
      toc.innerHTML = "<h2>On this page</h2>" + links;
      var anchors = [].slice.call(toc.querySelectorAll("a"));
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            anchors.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id); });
          });
        }, { rootMargin: "-20% 0px -70% 0px" });
        heads.forEach(function (h) { io.observe(h); });
      }
    }
  }
})();
