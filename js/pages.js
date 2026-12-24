/* Внутренние страницы: услуги, виниры, врачи, контакты. Всё содержимое из js/data.js.
   Подключается до site.js, чтобы прокрутка к якорю нашла уже готовые блоки. */
(function () {
  "use strict";

  var data = window.EMAL, C = window.EmalClinic, el = C.el, price = C.price;
  var root = window.EmalLayout.root, page = window.EmalLayout.page;
  function $(s) { return document.querySelector(s); }

  function photo(src, className, alt, first) {
    var box = el("div", className), img = document.createElement("img");
    img.alt = alt || "";
    if (!first) img.loading = "lazy";
    img.decoding = "async";
    img.src = root + src;
    box.append(img);
    return box;
  }
  function priceTable(rows, caption) {
    var table = el("table", "prices"), body = el("tbody");
    rows.forEach(function (r) {
      var tr = el("tr"), th = el("th", "", r[0]);
      th.scope = "row";
      tr.append(th, el("td", "", price(r[1])));
      body.append(tr);
    });
    table.append(el("caption", "sr-only", caption), body);
    return table;
  }
  /* Линия с остановками: [название, пояснение, срок] */
  function steps(rows, ol) {
    ol = ol || el("ol", "steps");
    rows.forEach(function (x) {
      var li = el("li");
      if (x[2]) li.append(el("em", "", x[2]));
      li.append(el("strong", "", x[0]), el("span", "", x[1]));
      ol.append(li);
    });
    return ol;
  }
  function fold(title, body, className) {
    var d = el("details", "fold");
    d.append(el("summary", className, title), body);
    return d;
  }

  /* ---------- Услуги и цены ---------- */
  if (page === "services") {
    var nav = $("[data-catalog-nav]"), list = $("[data-catalog]");
    data.services.forEach(function (s, i) {
      var link = el("a", "", s.name), item = el("li");
      link.href = "#" + s.id;
      item.append(link);
      nav.append(item);

      var art = el("article", "entry"), wrap = el("div", "wrap"), text = el("div"), top = el("div", "entry__top");
      art.id = s.id;
      art.tabIndex = -1;
      top.append(el("h2", "", s.name), el("p", "entry__price", "от " + price(s.from)), el("p", "entry__unit", s.unit + ", " + s.time));
      var ul = el("ul", "ticks");
      s.includes.forEach(function (x) { ul.append(el("li", "", x)); });
      var actions = el("p", "entry__actions"), book = el("a", "button", "Записаться");
      book.href = window.EmalLayout.book;
      book.setAttribute("data-book", "");
      book.dataset.service = s.id;
      actions.append(book);
      if (s.page) {
        var more = el("a", "link", "Подробно о винирах");
        more.href = root + s.page;
        actions.append(more);
      }
      /* Ссылка на готовый план с этой услугой */
      var plan = data.plans.filter(function (p) { return p.service === s.id; })[0];
      if (plan) {
        var count = el("a", "link", "Посчитать план лечения");
        count.href = root + "plan/index.html#" + plan.id;
        actions.append(count);
      }
      text.append(top, el("p", "entry__lead", s.text), priceTable(s.prices, "Цены: " + s.name), fold("Что входит", ul), actions);
      wrap.append(photo(s.photo, "entry__photo", "", !i), text, steps(s.steps));
      art.append(wrap);
      list.append(art);
    });

    /* Подчёркнут пункт той услуги, которая сейчас в середине экрана */
    var links = nav.querySelectorAll("a");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          links.forEach(function (a) {
            if (a.getAttribute("href") !== "#" + en.target.id) return;
            a.classList.toggle("is-current", en.isIntersecting);
            if (!en.isIntersecting) { a.removeAttribute("aria-current"); return; }
            a.setAttribute("aria-current", "true");
            if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - 20 });
          });
        });
      }, { rootMargin: "-45% 0px -54% 0px" });
      list.querySelectorAll(".entry").forEach(function (a) { io.observe(a); });
    }
  }

  /* ---------- Виниры ---------- */
  if (page === "veneers") {
    var v = data.veneers, ven = C.service("veneers");
    $("[data-ven-lead]").textContent = C.glue(v.lead);
    $("[data-ven-from]").textContent = "от\u00A0" + price(ven.from);
    $("[data-ven-unit]").textContent = ven.unit;
    steps(v.path.map(function (p) { return [p[0], p[2], p[1]]; }), $("[data-ven-path]"));
    $("[data-ven-life]").textContent = v.life;
    $("[data-ven-life-text]").textContent = C.glue(v.lifeText);
    v.care.forEach(function (c) { $("[data-ven-care]").append(el("li", "", c)); });
    $("[data-ven-cost]").append(priceTable(ven.prices, "Из чего складывается цена виниров"));
    $("[data-ven-cost-note]").textContent = C.glue(v.costNote);
    v.faq.forEach(function (q) { $("[data-ven-faq]").append(fold(q[0], el("p", "", q[1]))); });
  }

  /* ---------- Контакты: адрес и часы ---------- */
  if (page === "contacts") {
    var c = data.clinic;
    $("[data-c-address]").textContent = c.address;
    $("[data-c-entrance]").textContent = c.entrance;
    $("[data-c-hours]").textContent = c.hours;
    $("[data-c-line]").textContent = C.glue(c.address + ", " + c.entrance + ".");
    ["пн", "вт", "ср", "чт", "пт", "сб", "вс"].forEach(function (d, i) {
      $("[data-week]").append(el("li", (i === (new Date().getDay() + 6) % 7 ? "is-today" : "") + (i === 6 ? " is-shut" : ""), d));
    });
  }

  /* ---------- Врачи ---------- */
  if (page === "doctors") {
    data.doctors.forEach(function (d, i) {
      var art = el("article", "person"), wrap = el("div", "wrap"), text = el("div");
      art.id = d.id;
      art.tabIndex = -1;
      var near = el("div", "person__near"), slots = el("div", "person__slots");
      C.nearest([d], 4).forEach(function (s) {
        var b = el("button", "slot");
        b.type = "button";
        b.setAttribute("data-book", "");
        b.dataset.doctor = s.doctor; b.dataset.date = s.date; b.dataset.time = s.time; b.dataset.ask = "";
        b.append(el("b", "", s.time), el("small", "", C.dayWord(s.date)));
        slots.append(b);
      });
      near.append(el("h3", "", "Ближайшее время"), slots);
      var edu = el("div", "person__edu");
      edu.append(el("h3", "", "Учёба"), steps(d.education));
      var srv = el("div", "person__srv"), ul = el("ul");
      d.services.forEach(function (id) {
        var s = C.service(id), a = el("a", "link", s.name), li = el("li");
        a.href = root + (s.page || "services/index.html#" + s.id);
        li.append(a);
        ul.append(li);
      });
      srv.append(el("h3", "", "Ведёт"), ul);
      text.append(el("h2", "", d.name), el("p", "person__role", d.role), el("p", "person__focus", d.focus), near, edu, srv);
      wrap.append(photo(d.photo, "person__photo", d.name + ", " + d.role.toLowerCase(), !i), text);
      art.append(wrap);
      $("[data-team]").append(art);
    });
  }
})();
