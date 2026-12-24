/* Запись на приём. Открывается панелью поверх любой страницы по [data-book],
   а на странице контактов стоит прямо в разметке ([data-form-slot]).
   Три шага: что нужно → врач и время → имя и телефон. Потом подтверждение,
   файл для календаря и отмена. Данные никуда не уходят, это демо.
   Кнопка может сразу передать выбор: data-service, data-doctor, data-date, data-time, data-plan.
   data-ask: время уже выбрано, но сначала спросить, что нужно. */
(function () {
  "use strict";

  var C = window.EmalClinic, el = C.el;
  var root = (window.EmalLayout && window.EmalLayout.root) || "";
  var REASONS = [
    ["", "Осмотр и план"], ["treatment", "Болит зуб"], ["hygiene", "Гигиена"], ["veneers", "Виниры"],
    ["implants", "Имплантация"], ["aligners", "Элайнеры"], ["whitening", "Отбеливание"]
  ];
  function reasonName(id) { return REASONS.filter(function (r) { return r[0] === id; })[0][1]; }
  var uid = 0;

  function phoneError(raw) {
    raw = raw.trim();
    var digits = raw.replace(/\D/g, "");
    if (!raw) return "Укажите номер для обратного звонка";
    if (/[a-zа-яё]/i.test(raw) || !digits) return "В номере должны быть только цифры";
    if (raw[0] === "+" && digits[0] !== "7") return digits.length >= 8 && digits.length <= 15 ? "" : "В номере должно быть от 8 до 15 цифр";
    var withCode = raw[0] === "+" || digits.length > 10;
    if (withCode && !/^[78]/.test(digits)) return "Начните номер с +7 или 8";
    var missing = 10 - (withCode ? digits.length - 1 : digits.length);
    if (missing > 0) return "В номере не хватает " + missing + (missing === 1 ? " цифры" : " цифр");
    return missing < 0 ? "В номере лишние цифры, проверьте его" : "";
  }

  function ics(v) {
    var start = C.at(v.date, v.time), end = new Date(start.getTime() + 45 * 60000);
    function f(d) { return C.key(d).replace(/-/g, "") + "T" + ("0" + d.getHours()).slice(-2) + ("0" + d.getMinutes()).slice(-2) + "00"; }
    var c = window.EMAL.clinic;
    var text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Emal concept//RU", "BEGIN:VEVENT",
      "UID:" + v.date + v.time.replace(":", "") + "@emal.example", "DTSTAMP:" + f(new Date()), "DTSTART:" + f(start), "DTEND:" + f(end),
      "SUMMARY:Эмаль\\, " + C.doctor(v.doctor).name, "LOCATION:" + (c.address + ", " + c.entrance).replace(/,/g, "\\,"),
      "DESCRIPTION:Концепт студии Scafus. Клиника вымышлена\\, запись учебная.", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    return URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  }

  function Flow(box) {
    var id = "b" + (++uid);
    var s = { step: 0, service: null, doctor: "", date: "", time: "", plan: "" };
    box.classList.add("flow");
    var bar = el("div", "flow__bar"), back = el("button", "flow__back", "Назад"), count = el("p", "flow__count");
    back.type = "button";
    bar.append(back, count);
    var view = el("div", "flow__view");
    box.append(bar, view);

    function docs() { return C.doctorsFor(s.service || ""); }
    function chosen() { return s.doctor ? [C.doctor(s.doctor)] : docs(); }
    function title(text) {
      var h = el("h3", "flow__title", text);
      h.tabIndex = -1;
      return h;
    }
    function go(step, focus) {
      s.step = step;
      render();
      if (focus !== false) { var h = view.querySelector(".flow__title"); if (h) h.focus({ preventScroll: true }); }
      var panel = box.closest(".sheet__panel");
      if (panel) panel.scrollTop = 0;
    }
    back.addEventListener("click", function () { go(s.held && s.step === 2 ? 0 : s.step - 1); });

    function reasons() {
      view.append(title("Что нужно?"));
      var list = el("div", "flow__reasons");
      REASONS.forEach(function (r) {
        if (s.held && r[0] && C.doctor(s.doctor).services.indexOf(r[0]) < 0) return;
        var b = el("button", "flow__reason", r[1]);
        b.type = "button";
        if (r[0]) b.append(el("span", "", "от " + C.price(C.service(r[0]).from)));
        else b.append(el("span", "", C.price(window.EMAL.firstVisit)));
        b.addEventListener("click", function () {
          s.service = r[0]; s.plan = "";
          if (s.held) { go(2); return; }
          if (s.doctor && docs().indexOf(C.doctor(s.doctor)) < 0) s.doctor = "";
          s.date = s.time = "";
          go(1);
        });
        list.append(b);
      });
      view.append(list);
    }

    function when() {
      view.append(title("Когда и к кому?"));
      var who = el("div", "flow__who");
      who.setAttribute("role", "group");
      who.setAttribute("aria-label", "Врач");
      var people = docs();
      (people.length > 1 ? [null] : []).concat(people).forEach(function (d) {
        var b = el("button", "flow__doc");
        b.type = "button";
        if (d) {
          var im = document.createElement("img");
          im.src = root + d.photo; im.alt = "";
          b.append(im);
        }
        var t = el("span", "", d ? d.name : "Любой врач");
        t.append(el("small", "", d ? d.role : "кто раньше свободен"));
        b.append(t);
        var on = d ? s.doctor === d.id || people.length === 1 : !s.doctor;
        b.setAttribute("aria-pressed", String(on));
        b.addEventListener("click", function () { s.doctor = d ? d.id : ""; s.time = ""; s.date = ""; render(); view.querySelector(".flow__doc[aria-pressed=true]").focus({ preventScroll: true }); });
        who.append(b);
      });
      view.append(who);

      var days = C.days(14).map(function (d) {
        var k = C.key(d);
        return { d: d, k: k, free: C.merged(k, chosen()).filter(function (x) { return x.free; }).length };
      });
      if (!s.date) s.date = (days.filter(function (x) { return x.free; })[0] || days[0]).k;
      var strip = el("div", "flow__days");
      strip.setAttribute("role", "group");
      strip.setAttribute("aria-label", "День");
      strip.setAttribute("data-lenis-prevent-touch", "");
      days.forEach(function (x) {
        var b = el("button", "flow__day");
        b.type = "button";
        b.disabled = !x.free;
        b.append(el("small", "", C.WD[x.d.getDay()]), document.createTextNode(x.d.getDate()));
        b.setAttribute("aria-label", C.dayWord(x.k) + (x.free ? "" : ", нет времени"));
        b.setAttribute("aria-pressed", String(x.k === s.date));
        b.addEventListener("click", function () { s.date = x.k; s.time = ""; var left = strip.scrollLeft; render(); var n = view.querySelector(".flow__days"); n.scrollLeft = left; n.querySelector("[aria-pressed=true]").focus({ preventScroll: true }); });
        strip.append(b);
      });
      view.append(strip);

      var grid = el("div", "flow__times");
      grid.setAttribute("role", "group");
      grid.setAttribute("aria-label", "Время " + C.longDay(s.date));
      C.merged(s.date, chosen()).forEach(function (x, i) {
        if (!x.free) return;
        var b = el("button", "flow__time", x.time);
        b.type = "button";
        b.style.setProperty("--i", i);
        if (!s.doctor && people.length > 1) b.append(el("small", "", C.doctor(x.doctor).name.split(" ")[1]));
        b.addEventListener("click", function () { s.time = x.time; s.picked = x.doctor; go(2); });
        grid.append(b);
      });
      view.append(grid);
      var cur = strip.querySelector("[aria-pressed=true]");
      if (cur) strip.scrollLeft = cur.offsetLeft - strip.offsetLeft - 40;
    }

    function summary(v) {
      var d = C.doctor(v.doctor);
      var card = el("div", "flow__card");
      var im = document.createElement("img");
      im.src = root + d.photo; im.alt = "";
      var t = el("div");
      t.append(el("p", "flow__when", C.dayWord(v.date) + ", " + v.time), el("p", "", d.name + ", " + d.role.toLowerCase()), el("p", "", v.plan || reasonName(v.service)));
      card.append(im, t);
      return card;
    }

    function contact() {
      var v = { service: s.service || "", doctor: s.picked || s.doctor, date: s.date, time: s.time, plan: s.plan };
      view.append(title("Как вас записать?"), summary(v));
      var form = el("form", "flow__form");
      form.noValidate = true;
      form.innerHTML =
        '<div class="field"><label for="' + id + 'n">Имя</label><input id="' + id + 'n" name="name" type="text" autocomplete="given-name" aria-describedby="' + id + 'en"><p class="field__error" id="' + id + 'en"></p></div>' +
        '<div class="field"><label for="' + id + 'p">Телефон</label><input id="' + id + 'p" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+7" aria-describedby="' + id + 'ep"><p class="field__error" id="' + id + 'ep"></p></div>' +
        '<button class="button" type="submit">Записаться на ' + v.time + '</button>' +
        '<p class="flow__note">Демо: данные не&nbsp;отправляются, телефон нигде не&nbsp;сохраняется.</p>';
      var name = form.elements.name, phone = form.elements.phone;
      name.value = s.name || ""; phone.value = s.phone || "";
      function check(input) {
        var m = input === name ? (name.value.trim() ? "" : "Напишите, как к вам обращаться") : phoneError(phone.value);
        input.parentNode.querySelector(".field__error").textContent = m;
        input.setAttribute("aria-invalid", String(!!m));
        return !m;
      }
      form.addEventListener("input", function (e) {
        s.name = name.value; s.phone = phone.value;
        if (e.target.getAttribute("aria-invalid") === "true") check(e.target);
      });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var a = check(name), b = check(phone);
        if (!a || !b) { (a ? phone : name).focus(); return; }
        v.name = name.value.trim();
        s.phone = "";
        C.saveVisit(v);
        go(3);
      });
      view.append(form);
    }

    function done() {
      var v = C.visit();
      if (!v) { s.step = 0; return render(); }
      view.append(title((v.name ? v.name + ", ждём" : "Ждём") + " вас " + C.longDay(v.date) + ", в " + v.time), summary(v));
      var c = window.EMAL.clinic;
      view.append(el("p", "flow__text", c.address + ", " + c.entrance + ". С собой нужен паспорт. Если есть старые снимки, захватите."));
      var acts = el("div", "flow__acts");
      var cal = el("a", "button", "Добавить в календарь");
      cal.href = ics(v);
      cal.download = "emal-" + v.date + ".ics";
      var cancel = el("button", "textlink", "Отменить запись");
      cancel.type = "button";
      cancel.addEventListener("click", function () {
        C.saveVisit(null);
        s = { step: 0, service: null, doctor: "", date: "", time: "", plan: "", name: v.name };
        go(0);
      });
      acts.append(cal, cancel);
      view.append(acts, el("p", "flow__note", "Это демо: клиника вымышлена, звонка не будет. Запись видна только в этом браузере."));
    }

    function render() {
      view.textContent = "";
      back.hidden = s.step === 0 || s.step === 3;
      count.textContent = s.step < 3 ? "Шаг " + (s.step + 1) + " из 3" : "Вы записаны";
      box.dataset.step = s.step;
      [reasons, when, contact, done][s.step]();
      view.classList.remove("is-new"); view.offsetWidth; view.classList.add("is-new");
    }

    /* Начать с тем, что уже известно из нажатой кнопки */
    function start(p) {
      p = p || {};
      if (C.visit() && !p.force) { s.step = 3; return render(); }
      s.service = p.service !== undefined ? p.service : null;
      s.doctor = p.doctor || ""; s.plan = p.plan || ""; s.date = p.date || ""; s.time = p.time || ""; s.picked = p.doctor || "";
      s.held = !!(p.ask && s.time && s.doctor);
      s.step = s.held ? 0 : s.time && s.doctor ? 2 : (s.service !== null || s.doctor ? 1 : 0);
      if (s.step === 1 && s.doctor && s.service === null) s.service = C.doctor(s.doctor).services[0];
      if (s.service && s.doctor && docs().indexOf(C.doctor(s.doctor)) < 0) s.doctor = "";
      render();
    }
    return { start: start, step: function () { return s.step; } };
  }

  /* ---------- Панель поверх страницы ---------- */
  var sheet = null, sheetFlow = null, slotFlow = null, closing = 0;
  function build() {
    sheet = document.createElement("dialog");
    sheet.className = "sheet";
    sheet.setAttribute("aria-label", "Запись на приём");
    sheet.setAttribute("data-lenis-prevent", "");
    sheet.innerHTML = '<div class="sheet__panel"><button class="sheet__close" type="button">Закрыть</button><div data-flow></div></div>';
    document.body.append(sheet);
    sheetFlow = Flow(sheet.querySelector("[data-flow]"));
    sheet.querySelector(".sheet__close").addEventListener("click", shut);
    sheet.addEventListener("click", function (e) { if (e.target === sheet) shut(); });
    sheet.addEventListener("cancel", function (e) { e.preventDefault(); shut(); });
  }
  function lock(on) { if (window.EmalSite && window.EmalSite.lock) window.EmalSite.lock(on); }
  function open(p) {
    if (!sheet) build();
    clearTimeout(closing);
    sheet.classList.remove("is-closing");
    sheetFlow.start(p);
    if (!sheet.open) sheet.showModal();
    lock(true);
    var h = sheet.querySelector(".flow__title");
    if (h) h.focus({ preventScroll: true });
  }
  function shut() {
    sheet.classList.add("is-closing");
    closing = setTimeout(function () { sheet.close(); sheet.classList.remove("is-closing"); lock(false); },
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 320);
  }

  var slot = document.querySelector("[data-form-slot]");
  if (slot) { slotFlow = Flow(slot); slotFlow.start(); }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-book]");
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    if (!slot && !window.HTMLDialogElement) return; // старый браузер: обычный переход на контакты
    e.preventDefault();
    var d = a.dataset, p = {};
    ["service", "doctor", "date", "time", "plan"].forEach(function (k) { if (d[k] !== undefined) p[k] = d[k]; });
    p.ask = d.ask !== undefined;
    if (slot && a.getAttribute("href") === "#booking") { if (!C.visit()) slotFlow.start(p); return; }
    open(p);
  });

  /* Если человек уже записан, кнопки говорят об этом */
  function label() {
    var v = C.visit();
    document.querySelectorAll("[data-book-label]").forEach(function (a) {
      a.textContent = v ? "Вы записаны: " + C.dayWord(v.date).split(",")[0] + ", " + v.time : "Записаться";
    });
    if (slotFlow && ((v && slotFlow.step() !== 3) || (!v && slotFlow.step() === 3))) slotFlow.start();
  }
  document.addEventListener("emal:visit", label);
  label();

  window.EmalBooking = { open: open };
})();
