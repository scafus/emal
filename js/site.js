/* Общее для всех страниц: прокрутка, шапка, меню, якоря */
(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var lenis = null;

  /* Плавная прокрутка колесом. На телефоне остаётся родная */
  if (!reduced && finePointer && window.Lenis) {
    lenis = new Lenis({ lerp: 0.12 });
    requestAnimationFrame(function frame(t) { lenis.raf(t); requestAnimationFrame(frame); });
  }

  var header = document.querySelector("[data-header]");
  var toggle = document.querySelector("[data-menu-toggle]");
  var behind = document.querySelectorAll("main, footer");

  function setMenu(open) {
    if (header.classList.contains("is-open") === open) return;
    header.classList.toggle("is-open", open);
    if (toggle) {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "Закрыть" : "Меню";
    }
    behind.forEach(function (el) { el.inert = open; });
    document.documentElement.style.overflow = open ? "hidden" : "";
    document.documentElement.classList.toggle("menu-open", open);
    updateCta();
    if (lenis) lenis[open ? "stop" : "start"]();
  }
  if (toggle) toggle.addEventListener("click", function () {
    setMenu(!header.classList.contains("is-open"));
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && header.classList.contains("is-open")) {
      setMenu(false);
      if (toggle) toggle.focus();
    }
  });
  window.matchMedia("(min-width: 900px)").addEventListener("change", function () { setMenu(false); });

  /* Тон шапки по блоку под ней: над мятными блоками мятная */
  var hero = document.querySelector("[data-hero]");
  function tint() {
    var y = header.offsetHeight + 1; // по полной высоте шапки, даже когда она спрятана
    var under = null;
    var stack = document.elementsFromPoint ? document.elementsFromPoint(window.innerWidth / 2, Math.max(1, y)) : [];
    for (var i = 0; i < stack.length; i++) {
      if (header.contains(stack[i]) || stack[i].closest("[data-cta]")) continue;
      under = stack[i].closest("[data-tone], section, footer");
      if (under) break;
    }
    var mint = !!under && under.getAttribute("data-tone") === "mint";
    header.classList.toggle("is-mint", mint);
  }
  tint();

  var last = window.scrollY;
  window.addEventListener("scroll", function () {
    var y = window.scrollY;
    tint();
    if (Math.abs(y - last) < 6) return;
    header.classList.toggle("is-away", y > last && y > 120 && !header.classList.contains("is-open"));
    last = y;
  }, { passive: true });

  function goTo(hash, instant) {
    var target = document.getElementById(hash.slice(1));
    if (!target) return;
    /* Страница может подготовить цель, например раскрыть нужную услугу */
    var detail = { target: target, scrollTo: target };
    document.dispatchEvent(new CustomEvent("emal:goto", { detail: detail }));
    if (lenis) {
      lenis.scrollTo(detail.scrollTo, {
        immediate: !!instant,
        duration: 0.8,
        easing: function (t) { return 1 - Math.pow(1 - t, 4); }
      });
    } else {
      detail.scrollTo.scrollIntoView({ behavior: reduced || instant ? "auto" : "smooth" });
    }
    detail.target.focus({ preventScroll: true });
  }
  document.addEventListener("click", function (e) {
    var link = e.target.closest('a[href^="#"]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    setMenu(false);
    var hash = link.getAttribute("href");
    try { history.pushState(null, "", hash); } catch (err) { /* file:// в старых браузерах */ }
    goTo(hash);
  });

  /* Кнопка записи внизу экрана (только телефон, см. base.css).
     Появляется, когда первый экран прокручен, и прячется, как только снизу
     до блока записи остаётся 40 px: пока она гаснет, под ней только верхний отступ блока,
     а форму и подвал она не закрывает. */
  var cta = document.querySelector("[data-cta]");
  var ctaStop = document.querySelector("[data-cta-stop]");
  var ctaFrame = 0;
  /* Пока на экране видна другая кнопка записи, вторая такая же не нужна.
     Нижняя кнопка гаснет заранее, за 160 px до того, как другая выйдет
     на экран снизу или сверху, поэтому двух кнопок сразу не бывает даже на быстрой прокрутке */
  var otherButtons = document.querySelectorAll("main a.button[data-book]");
  var AHEAD = 160;
  function otherButtonInView() {
    for (var i = 0; i < otherButtons.length; i++) {
      var r = otherButtons[i].getBoundingClientRect();
      if (r.height && r.top < window.innerHeight + AHEAD && r.bottom > header.offsetHeight - AHEAD) return true;
    }
    return false;
  }
  function updateCta() {
    if (!cta) return;
    var first = hero ? hero.getBoundingClientRect().bottom : window.innerHeight - window.scrollY;
    var stop = ctaStop ? ctaStop.getBoundingClientRect().top : Infinity;
    var on = first <= header.offsetHeight &&
      stop > window.innerHeight + 40 &&
      !header.classList.contains("is-open") &&
      !otherButtonInView();
    cta.classList.toggle("is-on", on);
  }
  if (cta) {
    window.addEventListener("scroll", function () {
      if (!ctaFrame) ctaFrame = requestAnimationFrame(function () { ctaFrame = 0; updateCta(); });
    }, { passive: true });
    window.addEventListener("resize", updateCta);
    updateCta();
  }

  /* ---------- Переход между страницами: по экрану проходит мятное поле ----------
     Уход: поле за 0,3 с закрывает экран. Приход: на новой странице за 0,3 с уходит вправо.
     При prefers-reduced-motion обычный переход. */
  var root = document.documentElement;
  function sameSite(a) {
    if (!a.href || a.target || a.hasAttribute("download")) return false;
    var url = new URL(a.href, location.href);
    if (url.protocol !== location.protocol || url.host !== location.host) return false;
    // ссылка на блок этой же страницы: прокрутка, без перехода
    return url.pathname !== location.pathname || (!url.hash && url.search !== location.search);
  }
  if (!reduced) {
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest("a");
      if (!a || !sameSite(a)) return;
      e.preventDefault();
      setMenu(false);
      root.classList.add("leaving");
      try { sessionStorage.setItem("emal-wipe", "1"); } catch (err) { /* без хранилища просто без перехода на входе */ }
      setTimeout(function () { location.href = a.href; }, 300);
    });
  }
  if (root.classList.contains("arriving")) {
    setTimeout(function () { root.classList.remove("arriving"); }, 400);
  }
  /* Возврат кнопкой «Назад» из кэша: поле не должно остаться на экране */
  window.addEventListener("pageshow", function (e) {
    if (e.persisted) root.classList.remove("leaving", "arriving");
  });

  /* Пришли по ссылке с якорем: прокручиваем к блоку после загрузки */
  if (location.hash.length > 1) {
    window.addEventListener("load", function () { setTimeout(function () { goTo(location.hash, true); }, 50); });
  }

  /* Пока открыта панель записи, страница под ней не прокручивается */
  function lock(on) {
    document.documentElement.style.overflow = on ? "hidden" : "";
    if (lenis) lenis[on ? "stop" : "start"]();
  }

  window.EmalSite = { lock: lock, goTo: goTo, reduced: reduced, finePointer: finePointer };
})();
