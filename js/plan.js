/* План лечения: человек выбирает, что у него, отмечает нужное и видит сумму.
   Содержимое из js/data.js (plans). Адрес с якорем, например plan/index.html#missing, сразу открывает нужный план. */
(function () {
  "use strict";

  var data = window.EMAL, C = window.EmalClinic, el = C.el, price = C.price;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function $(s) { return document.querySelector(s); }
  var rowsBox = $("[data-plan-rows]"), book = $("[data-plan-book]"), near = $("[data-plan-near]"), choice = $("[data-plan-choice]");
  var plan = null, state = [], pointer = 0;

  function cost(i) { var it = plan.items[i]; return it.variants ? it.variants[state[i].v][1] : it.price; }
  function total(said) {
    var sum = plan.items.reduce(function (a, it, i) { return a + (state[i].on ? cost(i) : 0); }, 0);
    var label = "План «" + plan.name + "», " + price(sum);
    $("[data-price]").textContent = price(sum);
    if (said) $("[data-plan-live]").textContent = "Итого " + price(sum);
    book.dataset.service = plan.service;
    book.dataset.plan = label;
    var slot = near.querySelector("button");
    if (slot) slot.dataset.plan = label;
  }

  /* Ближайшее время врача, который ведёт выбранное лечение. Нажатие обрабатывает booking.js */
  function nearest() {
    near.textContent = "";
    var s = C.nearest(C.doctorsFor(plan.service), 1)[0];
    if (!s) return;
    var b = el("button", "", C.dayWord(s.date) + ", " + s.time);
    b.type = "button";
    b.setAttribute("data-book", "");
    b.dataset.service = plan.service; b.dataset.doctor = s.doctor; b.dataset.date = s.date; b.dataset.time = s.time;
    near.append("Ближайшее время: ", b, el("span", "", C.doctor(s.doctor).name));
  }

  function row(it, i) {
    var li = el("li", "item"), box = el("input"), name = el("label", "item__name", it.name);
    var sum = el("p", "item__price"), note = el("p", "item__note", it.note);
    box.type = "checkbox"; box.id = "item-" + i; box.checked = state[i].on; box.disabled = !!it.fixed;
    box.setAttribute("aria-describedby", box.id + "-note");
    name.htmlFor = box.id;
    note.id = box.id + "-note";
    function show() { sum.textContent = cost(i) ? price(cost(i)) : "входит в курс"; }
    box.addEventListener("change", function () { state[i].on = box.checked; total(true); });
    li.append(box, name, sum, note);
    if (it.variants) {
      var vs = el("div", "item__variants");
      vs.setAttribute("role", "group");
      vs.setAttribute("aria-label", it.name);
      it.variants.forEach(function (v, n) {
        var b = el("button", "", v[0]);
        b.type = "button";
        b.setAttribute("aria-pressed", String(n === 0));
        b.addEventListener("click", function () {
          state[i].v = n; state[i].on = box.checked = true;
          vs.childNodes.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
          show(); total(true);
        });
        vs.append(b);
      });
      li.append(vs);
    }
    show();
    return li;
  }

  function showPlan(p, first) {
    plan = p;
    state = p.items.map(function (it) { return { on: !!(it.fixed || it.on), v: 0 }; });
    $("[data-plan-visits]").textContent = C.glue(p.visits);
    $("[data-plan-say]").textContent = C.glue(p.say);
    rowsBox.textContent = "";
    p.items.forEach(function (it, i) { rowsBox.append(row(it, i)); });
    nearest();
    total(!first);
    /* Короткое появление строк показывает, что список сменился. С клавиатуры сразу, без движения */
    if (!first && !reduced && rowsBox.animate && Date.now() - pointer < 800) {
      Array.prototype.forEach.call(rowsBox.children, function (li, i) {
        li.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: i * 30, easing: "ease-out", fill: "backwards" });
      });
    }
  }

  var start = data.plans.filter(function (p) { return "#" + p.id === location.hash; })[0] || data.plans[0];
  choice.textContent = "";
  data.plans.forEach(function (p) {
    var label = el("label", "choice"), input = el("input");
    input.type = "radio"; input.name = "situation"; input.value = p.id; input.checked = p === start;
    input.addEventListener("change", function () { showPlan(p); });
    label.addEventListener("pointerdown", function () { pointer = Date.now(); });
    label.append(input, el("span", "", p.name));
    choice.append(label);
  });
  showPlan(start, true);
})();
