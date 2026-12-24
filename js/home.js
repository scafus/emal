/* Главная: ближайшее время, услуги, первый визит, врачи */
(function () {
  "use strict";

  var data = window.EMAL, C = window.EmalClinic, site = window.EmalSite;
  var el = C.el, price = C.price;
  function $(s) { return document.querySelector(s); }
  function empty(s) { var n = $(s); n.textContent = ""; return n; }

  /* Кнопка со свободным временем. Нажатие обрабатывает booking.js */
  function slotButton(s, className, extra) {
    var b = el("button", className);
    b.type = "button";
    b.setAttribute("data-book", "");
    b.dataset.doctor = s.doctor; b.dataset.date = s.date; b.dataset.time = s.time;
    for (var k in extra) b.dataset[k] = extra[k];
    return b;
  }

  /* ---------- Первый экран: один раз при входе на снимке включается свет ---------- */
  if (!site.reduced && Element.prototype.animate) {
    $("[data-light]").animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }],
      { duration: 1100, delay: 250, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "backwards" });
  }

  /* ---------- Ближайшее время каждого врача ---------- */
  var near = empty("[data-near]");
  data.doctors.map(function (d) { return C.nearest([d], 1)[0]; }).filter(Boolean).forEach(function (s) {
    var d = C.doctor(s.doctor), b = slotButton(s, "dep", { ask: "" });
    b.append(el("b", "", C.dayWord(s.date) + ", " + s.time), el("span", "", d.name), el("small", "", d.role));
    near.append(b);
  });

  /* ---------- Услуги: строка под курсором или в фокусе меняет снимок ---------- */
  var list = empty("[data-services]"), stage = empty("[data-services-photo]");
  data.services.forEach(function (s, i) {
    var li = el("li", "svc"), a = el("a");
    a.href = s.page || "services/index.html#" + s.id;
    function pic(cls) {
      var im = document.createElement("img");
      im.className = cls; im.src = s.photo; im.alt = ""; im.loading = "lazy"; im.decoding = "async";
      return im;
    }
    var big = pic(i ? "" : "is-on");
    stage.append(big);
    a.append(pic("svc__pic"), el("h3", "", s.name), el("span", "svc__price", "от " + price(s.from)), el("span", "svc__text", s.text), el("span", "svc__time", s.unit + ", " + s.time));
    function on() { stage.childNodes.forEach(function (n) { n.classList.toggle("is-on", n === big); }); }
    a.addEventListener("pointerenter", on);
    a.addEventListener("focus", on);
    li.append(a);
    list.append(li);
  });

  /* ---------- Первый визит ---------- */
  var minutes = empty("[data-minutes]");
  data.firstMinutes.forEach(function (m) {
    var li = el("li"), b = el("b", "", m[0]);
    b.append(el("small", "", " мин"));
    li.append(b, el("h3", "", m[1]), el("p", "", m[2]));
    minutes.append(li);
  });

  /* ---------- Врачи. data-ask: после выбора времени запись спросит, что нужно ---------- */
  var docs = empty("[data-doctors]");
  data.doctors.forEach(function (doc) {
    var card = el("article", "doctor"), a = el("a", "doctor__photo"), img = document.createElement("img");
    a.href = "doctors/index.html#" + doc.id;
    img.src = doc.photo; img.alt = doc.name + ", подробнее"; img.loading = "lazy"; img.decoding = "async";
    a.append(img);
    var box = el("div", "doctor__slots");
    C.nearest([doc], 2).forEach(function (s) {
      var b = slotButton(s, "slot", { ask: "" });
      b.append(el("b", "", s.time), el("small", "", C.dayWord(s.date)));
      box.append(b);
    });
    card.append(a, el("h3", "", doc.name), el("p", "doctor__role", doc.role), box);
    docs.append(card);
  });

  /* ---------- Запись в конце: по одному окну на три ближайших рабочих дня ---------- */
  var daysBox = empty("[data-days]");
  C.days(14).map(function (d) {
    var k = C.key(d), s = C.merged(k, data.doctors).filter(function (x) { return x.free; })[0];
    return s && { date: k, time: s.time, doctor: s.doctor };
  }).filter(Boolean).slice(0, 3).forEach(function (s) {
    var b = slotButton(s, "slot", { service: "" });
    b.append(el("b", "", s.time), el("small", "", C.dayWord(s.date).split(", ").pop()), el("small", "", C.doctor(s.doctor).name.split(" ")[1]));
    daysBox.append(b);
  });
})();
