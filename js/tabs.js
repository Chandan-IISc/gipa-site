/* Tabs for pages such as Activities and Resources.
   Markup: <div data-tabs> with a .tablist of buttons [role=tab][data-tab="name"] and panels
   [role=tabpanel][data-panel="name"]. The address bar carries the tab (page.html#name), so the
   menu can link straight to a tab, and the Back button works. Arrow keys move between tabs. */
(function () {
  "use strict";
  var root = document.querySelector("[data-tabs]");
  if (!root) return;
  var tabs = [].slice.call(root.querySelectorAll('[role="tab"]'));
  var panels = [].slice.call(root.querySelectorAll('[role="tabpanel"]'));

  function show(name, focus) {
    var found = false;
    tabs.forEach(function (t) {
      var on = t.getAttribute("data-tab") === name;
      if (on) found = true;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    panels.forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== name; });
    return found;
  }
  function fromHash() {
    var name = decodeURIComponent((location.hash || "").slice(1));
    if (!name || !show(name)) show(tabs[0].getAttribute("data-tab"));
  }

  tabs.forEach(function (t, idx) {
    t.addEventListener("click", function () {
      var name = t.getAttribute("data-tab");
      show(name);
      history.replaceState(null, "", "#" + name);
    });
    t.addEventListener("keydown", function (ev) {
      var to = null;
      if (ev.key === "ArrowRight") to = tabs[(idx + 1) % tabs.length];
      if (ev.key === "ArrowLeft") to = tabs[(idx - 1 + tabs.length) % tabs.length];
      if (ev.key === "Home") to = tabs[0];
      if (ev.key === "End") to = tabs[tabs.length - 1];
      if (to) { ev.preventDefault(); to.click(); to.focus(); }
    });
  });
  window.addEventListener("hashchange", function () {
    fromHash();
    var top = root.getBoundingClientRect().top + window.pageYOffset - 100;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  });
  fromHash();
})();
