/* Шапка, подвал, кнопка записи внизу экрана и переход между страницами.
   Один файл на все страницы. Без JS на странице остаётся простая шапка из её разметки.
   <html data-root="../"> говорит, где корень сайта, <body data-page="…"> — какая это страница. */
(function () {
  "use strict";

  var root = document.documentElement.getAttribute("data-root") || "";
  var page = document.body.getAttribute("data-page") || "";
  var clinic = (window.EMAL && window.EMAL.clinic) || {};

  /* Кнопки «Записаться» открывает поверх страницы booking.js; без него это ссылка на форму в контактах */
  var BOOK = page === "contacts" ? "#booking" : root + "contacts/index.html#booking";
  var NAV = [
    ["services", "Услуги и цены", "services/index.html"],
    ["veneers", "Виниры", "veneers/index.html"],
    ["plan", "План лечения", "plan/index.html"],
    ["doctors", "Врачи", "doctors/index.html"],
    ["contacts", "Контакты", "contacts/index.html"]
  ];
  /* Надпись «ЭМАЛЬ» контурами, штрих для шапки (мастер-файл img/logo-word.svg) */
  var WORD = '<svg class="wordmark__svg" viewBox="0 0 728 100" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7.27 25.76A58 50 0 1 1 7.27 74.24L13.04 71.04A51.4 43.4 0 1 0 13.04 28.96Z"/><path d="M39.44 46.7L110.4 46.7L110.4 53.3L39.44 53.3Z"/><path d="M168 0L174.6 0L174.6 100L168 100Z"/><path d="M275.4 0L282 0L282 100L275.4 100Z"/><path d="M168 0L175.39 0L228.7 88L221.3 88Z"/><path d="M274.61 0L282 0L228.7 88L221.3 88Z"/><path d="M384.3 0L391.7 0L339.39 100L332 100Z"/><path d="M384.3 0L391.7 0L444 100L436.61 100Z"/><path d="M352.96 63.7L423.04 63.7L423.04 70.3L352.96 70.3Z"/><path d="M533.3 0L540.7 0L489.39 100L482 100Z"/><path d="M533.3 0L540.7 0L592 100L584.61 100Z"/><path d="M642 0L648.6 0L648.6 100L642 100Z"/><path d="M642 38.5H697.25A30.75 30.75 0 0 1 697.25 100H642ZM648.6 93.4H697.25A24.15 24.15 0 0 0 697.25 45.1H648.6Z"/></svg>';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- Шапка ---------- */
  var links = NAV.map(function (n) {
    var current = n[0] === page ? ' aria-current="page"' : "";
    return '<a href="' + root + n[2] + '"' + current + ">" + esc(n[1]) + "</a>";
  }).join("");
  var header = document.createElement("header");
  header.className = "header is-mint";
  header.setAttribute("data-header", "");
  header.innerHTML =
    '<a class="wordmark" href="' + (page === "home" ? "#main" : root + "index.html") + '">' +
      '<span class="sr-only">Эмаль, на главную</span>' + WORD + "</a>" +
    '<nav class="nav" id="menu" aria-label="Основное меню">' + links + "</nav>" +
    '<a class="button button--small" href="' + BOOK + '" data-book data-book-label>Записаться</a>' +
    '<button class="menu-toggle" type="button" aria-expanded="false" aria-controls="menu" data-menu-toggle>Меню</button>';
  var old = document.querySelector("[data-header]");
  if (old) old.replaceWith(header); else document.body.prepend(header);

  /* ---------- Подвал ---------- */
  var footer = document.createElement("footer");
  footer.className = "footer";
  footer.id = "contacts";
  footer.innerHTML =
    '<div class="wrap">' +
      '<div class="grid footer__info">' +
        "<p>" + esc(clinic.address || "") + "<br>" + esc(clinic.entrance || "") + "</p>" +
        "<p>" + esc((clinic.hoursShort || [])[0] || "") + "<br>" + esc((clinic.hoursShort || [])[1] || "") + "<br><span data-now></span></p>" +
        '<p class="footer__concept">' + esc(clinic.concept || "") + "</p>" +
      "</div>" +
      '<nav class="footer__nav" aria-label="Страницы">' +
        '<a href="' + (page === "home" ? "#main" : root + "index.html") + '">Главная</a>' + links +
      "</nav>" +
      '<p class="footer__word" aria-hidden="true">Эмаль</p>' +
    "</div>";
  var oldFooter = document.querySelector("[data-footer]");
  if (oldFooter) oldFooter.replaceWith(footer); else document.body.append(footer);

  /* ---------- Кнопка записи внизу экрана на телефоне (показывает site.js) ---------- */
  if (page !== "contacts") {
    var cta = document.createElement("a");
    cta.className = "button cta";
    cta.href = BOOK;
    cta.setAttribute("data-cta", "");
    cta.setAttribute("data-book", "");
    cta.setAttribute("data-book-label", "");
    cta.textContent = "Записаться";
    document.body.append(cta);
  }

  /* Все кнопки записи на странице ведут к форме */
  document.querySelectorAll("[data-book]").forEach(function (a) { a.setAttribute("href", BOOK); });

  /* Открыта ли клиника прямо сейчас: первый экран, подвал, контакты. Раз в минуту обновляется */
  function now() {
    var st = window.EmalClinic.status();
    document.querySelectorAll("[data-now]").forEach(function (p) {
      p.textContent = st.text;
      p.classList.add("now");
      p.classList.toggle("is-open", st.open);
    });
  }
  if (window.EmalClinic) { now(); setInterval(now, 60000); }

  /* ---------- Полоса перехода между страницами ---------- */
  var wipe = document.createElement("div");
  wipe.className = "wipe";
  wipe.setAttribute("aria-hidden", "true");
  document.body.append(wipe);

  window.EmalLayout = { root: root, page: page, book: BOOK };
})();
