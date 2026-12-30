/* Photographs: click one to see it large. Arrow buttons or the left and right keys move to the
   next photograph in the same set; Esc or the Close button goes back. A set is any element marked
   data-lightbox-set (or, failing that, the .gallery the photograph is in). */
(function () {
  "use strict";
  var box = document.getElementById("lightbox");
  if (!box) return;
  var img = box.querySelector("img");
  var cap = box.querySelector("p");
  var prev = box.querySelector(".prev");
  var next = box.querySelector(".next");
  var full = box.querySelector(".full");
  var list = [];
  var idx = 0;
  var opener = null;

  function show(i) {
    idx = (i + list.length) % list.length;
    var b = list[idx];
    var c = b.getAttribute("data-caption") || "";
    img.src = b.getAttribute("data-full");
    if (full) full.href = b.getAttribute("data-full");
    img.alt = b.getAttribute("data-alt") || c;
    cap.textContent = c;
    cap.hidden = !c;
    prev.hidden = next.hidden = list.length < 2;
  }
  function open(b) {
    opener = b;
    var scope = b.closest("[data-lightbox-set]") || b.closest(".gallery");
    list = [].slice.call(scope.querySelectorAll("button[data-full]"));
    show(list.indexOf(b));
    box.classList.add("open");
    box.querySelector(".close").focus();
  }
  function close() {
    box.classList.remove("open");
    img.removeAttribute("src");
    if (opener) opener.focus();
  }

  document.addEventListener("click", function (ev) {
    var b = ev.target.closest(".gallery button[data-full]");
    if (b) open(b);
  });
  box.addEventListener("click", function (ev) {
    if (ev.target === box || ev.target.classList.contains("close")) close();
    else if (ev.target.closest(".prev")) show(idx - 1);
    else if (ev.target.closest(".next")) show(idx + 1);
  });
  document.addEventListener("keydown", function (ev) {
    if (!box.classList.contains("open")) return;
    if (ev.key === "Escape") close();
    else if (ev.key === "ArrowLeft") show(idx - 1);
    else if (ev.key === "ArrowRight") show(idx + 1);
  });
})();
