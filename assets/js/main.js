/* Haumdio v2: shared behaviour. No libraries. */

// Pure: turns enquiry form fields into the WhatsApp / email message text.
function buildEnquiry(f) {
  var lines = ["Hi Haumdio, I'd like to start a project.", ""];
  lines.push("Name: " + f.name);
  if (f.business) lines.push("Business: " + f.business);
  if (f.services && f.services.length) lines.push("Services: " + f.services.join(", "));
  if (f.budget) lines.push("Budget: " + f.budget);
  lines.push("", f.message);
  return lines.join("\n");
}

if (typeof module !== "undefined") module.exports = { buildEnquiry: buildEnquiry };

if (typeof document !== "undefined") (function () {
  var d = document, html = d.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  var WA = "https://wa.me/2349116016608";

  function store(area, k, v) {
    try {
      if (v === undefined) return window[area].getItem(k);
      window[area].setItem(k, v);
    } catch (e) { return null; }
  }

  /* ---------- header ---------- */
  var hd = d.querySelector(".hd");
  function onScrollHeader() { if (hd) hd.classList.toggle("is-solid", scrollY > 24); }
  addEventListener("scroll", onScrollHeader, { passive: true });
  onScrollHeader();

  /* ---------- mobile menu ---------- */
  var menuBtn = d.querySelector(".hd__menu"), menu = d.getElementById("menu");
  function setMenu(open, returnFocus) {
    if (!menuBtn || !menu) return;
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.textContent = open ? "Close" : "Menu";
    menu.hidden = !open;
    html.style.overflow = open ? "hidden" : "";
    if (open) menu.querySelector("a").focus();
    else if (returnFocus) menuBtn.focus();
  }
  if (menuBtn && menu) {
    menuBtn.addEventListener("click", function () { setMenu(menu.hidden, true); });
    d.addEventListener("keydown", function (e) {
      if (menu.hidden) return;
      if (e.key === "Escape") { setMenu(false, true); return; }
      if (e.key !== "Tab") return;
      // keep focus inside the open menu (button + menu links)
      var items = [menuBtn].concat([].slice.call(menu.querySelectorAll("a")));
      var i = items.indexOf(d.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
      else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
    });
    matchMedia("(min-width: 900px)").addEventListener("change", function (m) { if (m.matches) setMenu(false); });
  }

  /* ---------- currency (NGN default, remembered) ---------- */
  var CUR = "hs-currency";
  function applyCurrency(c) {
    d.querySelectorAll("[data-ngn]").forEach(function (el) { el.textContent = c === "usd" ? el.dataset.usd : el.dataset.ngn; });
    d.querySelectorAll(".currency button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.cur === c)); });
  }
  if (d.querySelector("[data-ngn]")) applyCurrency(store("localStorage", CUR) === "usd" ? "usd" : "ngn");
  d.querySelectorAll(".currency button").forEach(function (b) {
    b.addEventListener("click", function () { applyCurrency(b.dataset.cur); store("localStorage", CUR, b.dataset.cur); });
  });

  /* ---------- intro: loader (first home visit), page curtain, hero lines ---------- */
  var curtain = d.querySelector(".curtain");
  function later(fn, ms) { return setTimeout(fn, ms); }
  function nextFrame(fn) { requestAnimationFrame(function () { requestAnimationFrame(fn); }); }
  function ready() { html.classList.add("is-ready"); }

  if (html.classList.contains("is-first")) {
    nextFrame(function () {
      html.classList.add("is-mark");
      later(function () {
        html.classList.add("is-lift");
        later(ready, 380);
        later(function () { html.classList.remove("is-first", "is-mark", "is-lift"); }, 1100);
      }, 1050);
    });
  } else if (html.classList.contains("is-cut") && curtain) {
    nextFrame(function () {
      curtain.classList.add("is-leave");
      later(ready, 260);
      later(function () { html.classList.remove("is-cut"); curtain.classList.remove("is-leave"); }, 950);
    });
  } else {
    nextFrame(ready);
  }
  store("sessionStorage", "hs-seen", "1");

  // dip to the curtain before leaving for another page on this site
  d.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || reduce || !curtain || e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    var url = new URL(a.href, location.href);
    if (url.protocol !== location.protocol || url.host !== location.host) return;
    if (url.pathname === location.pathname) return; // same page or in-page anchor
    if (!/(\.html?|\/)$/.test(url.pathname)) return;
    e.preventDefault();
    store("sessionStorage", "hs-cut", "1");
    curtain.classList.add("is-cover");
    later(function () { location.href = url.href; }, 720);
  });
  addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    if (curtain) curtain.classList.remove("is-cover", "is-leave");
    html.classList.remove("is-cut");
    ready();
    setMenu(false);
  });

  /* ---------- the cut: reveal images as they enter ---------- */
  var cuts = d.querySelectorAll(".cut");
  if (reduce || !("IntersectionObserver" in window)) {
    cuts.forEach(function (c) { c.classList.add("is-in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.01 });
    cuts.forEach(function (c) { io.observe(c); });
  }

  /* ---------- reel: vertical scroll drives a horizontal gallery (lerped) ---------- */
  var reel = d.querySelector("[data-reel]");
  if (reel && !reduce) {
    var track = reel.querySelector(".reel__track");
    var bar = reel.querySelector(".reel__bar span");
    var wide = matchMedia("(min-width: 900px)");
    var dist = 0, top = 0, cur = 0, raf = 0, pinned = false;

    var tick = function () {
      var target = Math.min(Math.max(scrollY - top, 0), dist);
      cur += (target - cur) * 0.11;
      if (Math.abs(target - cur) < 0.4) cur = target;
      track.style.transform = "translate3d(" + (-cur).toFixed(2) + "px,0,0)";
      if (bar) bar.style.transform = "scaleX(" + (dist ? cur / dist : 0).toFixed(4) + ")";
      raf = cur !== target ? requestAnimationFrame(tick) : 0;
    };
    var measure = function () {
      pinned = wide.matches;
      reel.classList.toggle("is-pinned", pinned);
      if (!pinned) { reel.style.height = ""; track.style.transform = ""; return; }
      dist = Math.max(0, track.scrollWidth - innerWidth);
      reel.style.height = dist + innerHeight + "px";
      top = reel.getBoundingClientRect().top + scrollY;
      cur = Math.min(Math.max(scrollY - top, 0), dist);
      tick();
    };
    addEventListener("scroll", function () { if (pinned && !raf) raf = requestAnimationFrame(tick); }, { passive: true });
    addEventListener("resize", measure);
    addEventListener("load", measure);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(measure);
    measure();
  }

  /* ---------- cursor: ember dot, grows to "View" on work ---------- */
  if (fine && !reduce) {
    var cursor = d.createElement("div");
    cursor.className = "cursor is-hidden";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = '<div class="cursor__dot"><span>View</span></div>';
    d.body.appendChild(cursor);
    html.classList.add("has-cursor");
    var mx = -100, my = -100, cx = -100, cy = -100, craf = 0;
    var follow = function () {
      cx += (mx - cx) * 0.22; cy += (my - cy) * 0.22;
      if (Math.abs(mx - cx) < 0.2 && Math.abs(my - cy) < 0.2) { cx = mx; cy = my; }
      cursor.style.transform = "translate3d(" + cx + "px," + cy + "px,0)";
      craf = cx !== mx || cy !== my ? requestAnimationFrame(follow) : 0;
    };
    d.addEventListener("mousemove", function (e) {
      mx = e.clientX; my = e.clientY;
      var t = e.target.closest ? e.target : e.target.parentElement;
      var field = t && t.closest("input, textarea, select");
      var view = t && t.closest("[data-cursor]");
      cursor.classList.toggle("is-hidden", !!field);
      cursor.classList.toggle("is-view", !!view);
      cursor.classList.toggle("is-link", !view && !!(t && t.closest("a, button, label")));
      if (!craf) craf = requestAnimationFrame(follow);
    }, { passive: true });
    d.addEventListener("mouseleave", function () { cursor.classList.add("is-hidden"); });
  }

  /* ---------- enquiry form: builds a WhatsApp message (no backend) ---------- */
  var form = d.querySelector("[data-enquiry]");
  if (form) {
    var read = function () {
      var budget = form.elements.budget;
      return buildEnquiry({
        name: form.elements.name.value.trim(),
        business: form.elements.business.value.trim(),
        services: [].slice.call(form.querySelectorAll('input[name="service"]:checked')).map(function (i) { return i.value; }),
        budget: budget.value ? budget.options[budget.selectedIndex].textContent.trim() : "",
        message: form.elements.message.value.trim()
      });
    };
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var url = WA + "?text=" + encodeURIComponent(read());
      var w = window.open(url, "_blank");
      if (w) w.opener = null; else location.href = url;
    });
    var mail = form.querySelector("[data-mailto]");
    if (mail) mail.addEventListener("click", function () {
      if (!form.reportValidity()) return;
      var subject = "Project enquiry from " + form.elements.name.value.trim();
      location.href = "mailto:haumarstudio@gmail.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(read());
    });
  }
})();
