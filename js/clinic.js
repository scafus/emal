/* Расписание клиники: открыта ли сейчас, свободное время врачей, сохранённая запись.
   Времени на сервере нет, это концепт: занятость вычисляется из даты и врача,
   поэтому при каждом заходе она одна и та же. */
(function () {
  "use strict";

  var data = window.EMAL;
  var clinic = data.clinic;
  var TIMES = ["9:00", "9:45", "10:30", "11:30", "12:15", "14:00", "14:45", "15:30", "16:30", "17:15", "18:00", "19:15", "20:00"];
  var WD = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
  var WDF = ["в воскресенье", "в понедельник", "во вторник", "в среду", "в четверг", "в пятницу", "в субботу"];
  var MO = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  var KEY = "emal-visit";

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function key(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parse(k) { var p = k.split("-"); return new Date(+p[0], p[1] - 1, +p[2]); }
  function add(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function at(k, time) { var d = parse(k), t = time.split(":"); d.setHours(+t[0], +t[1]); return d; }
  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15;
    return h >>> 0;
  }
  function doctor(id) { return data.doctors.filter(function (d) { return d.id === id; })[0]; }
  function service(id) { return data.services.filter(function (s) { return s.id === id; })[0]; }
  /* Врачи, которые ведут услугу. Без услуги подходят все */
  function doctorsFor(serviceId) {
    var list = data.doctors.filter(function (d) { return !serviceId || d.services.indexOf(serviceId) > -1; });
    return list.length ? list : data.doctors;
  }

  function days(n) {
    var out = [], now = new Date();
    for (var i = 0; i < n; i++) out.push(add(now, i));
    return out;
  }
  /* Время одного врача в один день: [{time, free}] */
  function slots(k, id) {
    var d = parse(k);
    if (d.getDay() === 0) return [];
    var soon = Date.now() + 60 * 60 * 1000;
    return TIMES.map(function (t) {
      return { time: t, free: hash(k + id + t) % 100 < 42 && at(k, t).getTime() > soon };
    });
  }
  /* Время нескольких врачей вместе: свободно, если свободен хоть один */
  function merged(k, docs) {
    if (parse(k).getDay() === 0) return [];
    var all = docs.map(function (d) { return slots(k, d.id); });
    return TIMES.map(function (t, i) {
      var who = docs.filter(function (d, n) { return all[n][i].free; })[0];
      return { time: t, free: !!who, doctor: who && who.id };
    });
  }
  function nearest(docs, count) {
    var out = [];
    days(21).some(function (d) {
      var k = key(d);
      merged(k, docs).forEach(function (s) {
        if (s.free && out.length < count) out.push({ date: k, time: s.time, doctor: s.doctor });
      });
      return out.length >= count;
    });
    return out;
  }

  function dayWord(k) {
    var today = new Date();
    if (k === key(today)) return "сегодня";
    if (k === key(add(today, 1))) return "завтра";
    var d = parse(k);
    return WD[d.getDay()] + ", " + d.getDate() + "\u00A0" + MO[d.getMonth()];
  }
  function longDay(k) { var d = parse(k); return WDF[d.getDay()] + ", " + d.getDate() + "\u00A0" + MO[d.getMonth()]; }

  function status() {
    var now = new Date(), h = now.getHours() + now.getMinutes() / 60, wd = now.getDay();
    if (wd !== 0 && h >= clinic.open && h < clinic.close) return { open: true, text: "Сейчас открыто, до\u00A0" + clinic.close + ":00" };
    if (wd !== 0 && h < clinic.open) return { open: false, text: "Откроемся сегодня в\u00A0" + clinic.open + ":00" };
    return { open: false, text: "Закрыто, откроемся " + (wd === 6 ? "в\u00A0понедельник" : "завтра") + " в\u00A0" + clinic.open + ":00" };
  }

  var memory = null;
  function visit() {
    var v = memory;
    try { v = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { /* без хранилища запись живёт до перезагрузки */ }
    return v && at(v.date, v.time) > new Date() ? v : null;
  }
  function saveVisit(v) {
    memory = v;
    try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) { /* то же */ }
    document.dispatchEvent(new CustomEvent("emal:visit"));
  }

  /* Короткие слова и числа не отрываются от следующего слова, диапазоны не рвутся */
  function glue(text) {
    return String(text).replace(/(\d)–(?=\d)/g, "$1\u2060–\u2060").split(" ").reduce(function (line, word) {
      var prev = line.split(/[ \u00A0]/).pop();
      var short = /^([а-яё]{1,2}|для|\d[\d–,\u2060]*)$/i.test(prev) && !/^(бы|ли|же)$/i.test(prev);
      return line + (short ? "\u00A0" : " ") + word;
    });
  }
  function el(tag, className, text) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined && text !== null) n.textContent = glue(text);
    return n;
  }
  function price(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, "\u00A0") + "\u00A0₽"; }

  window.EmalClinic = {
    WD: WD, key: key, parse: parse, at: at, days: days, slots: slots, merged: merged, nearest: nearest,
    dayWord: dayWord, longDay: longDay, status: status, doctor: doctor, service: service, doctorsFor: doctorsFor,
    visit: visit, saveVisit: saveVisit, glue: glue, el: el, price: price
  };
})();
