/* =========================================================
   Новогодняя гирлянда под шапкой (включается в админке).
   Строится под реальную ширину экрана: на телефоне лампочек меньше,
   на компьютере больше. Без реакции на касания, для глаз — aria-hidden.
   Выключается сама с 15 января 2027 (см. js/db.js).
   ========================================================= */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const root = document.documentElement;
  let box = null, timer = 0;

  /* простой детерминированный генератор: одинаковая гирлянда при каждом построении */
  function rnd(seed) {
    let s = seed * 9301 + 49297;
    return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  }

  function params(W) {
    if (W <= 640)  return { spans: 3, per: 3, sag: 14, y0: 4, r: 4.6, cord: [11, 17] };
    if (W <= 1024) return { spans: 4, per: 4, sag: 20, y0: 5, r: 5.6, cord: [14, 22] };
    if (W <= 1600) return { spans: 5, per: 5, sag: 28, y0: 6, r: 6.4, cord: [16, 26] };
    return { spans: 6, per: 5, sag: 32, y0: 6, r: 6.8, cord: [18, 28] };
  }

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function build() {
    const hero = document.querySelector(".hero");
    if (!hero) return;
    if (!box) {
      box = document.createElement("div");
      box.className = "xmas";
      box.setAttribute("aria-hidden", "true");
      hero.insertBefore(box, hero.firstChild);
    }
    box.textContent = "";

    const W = Math.round(root.clientWidth);
    const P = params(W);
    const rand = rnd(7);
    const total = P.spans * P.per;
    const maxCord = P.cord[1];
    const H = Math.ceil(P.y0 + P.sag + maxCord + P.r * 2.6 + 8);
    root.style.setProperty("--xmas-h", H + "px");

    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, preserveAspectRatio: "xMidYMid meet" }, box);
    const defs = el("defs", {}, svg);
    const rg = el("radialGradient", { id: "xm-bulb", cx: "40%", cy: "35%", r: "65%" }, defs);
    el("stop", { offset: "0%", "stop-color": "#fffaf0" }, rg);
    el("stop", { offset: "55%", "stop-color": "#f4dfae" }, rg);
    el("stop", { offset: "100%", "stop-color": "#c99a4e" }, rg);
    const rr = el("radialGradient", { id: "xm-bulb-red", cx: "40%", cy: "35%", r: "65%" }, defs);
    el("stop", { offset: "0%", "stop-color": "#ffd0c8" }, rr); el("stop", { offset: "55%", "stop-color": "#e5483c" }, rr); el("stop", { offset: "100%", "stop-color": "#8a1a14" }, rr);
    const rb = el("radialGradient", { id: "xm-bulb-blue", cx: "40%", cy: "35%", r: "65%" }, defs);
    el("stop", { offset: "0%", "stop-color": "#d4e6ff" }, rb); el("stop", { offset: "55%", "stop-color": "#3a7bd5" }, rb); el("stop", { offset: "100%", "stop-color": "#143a7a" }, rb);
    const gl = el("radialGradient", { id: "xm-glow" }, defs);
    el("stop", { offset: "0%", "stop-color": "#ffe9b8", "stop-opacity": ".55" }, gl);
    el("stop", { offset: "100%", "stop-color": "#ffe9b8", "stop-opacity": "0" }, gl);

    const wire = el("g", { class: "xm-wire" }, svg);  // провод «натягивается» слева направо
    const bulbs = el("g", { class: "xm-bulbs" }, svg);

    const xa = [], step = (W + 20) / P.spans;
    for (let i = 0; i <= P.spans; i++) xa.push(-10 + i * step);

    for (let s = 0; s < P.spans; s++) {
      const x0 = xa[s], x1 = xa[s + 1], xm = (x0 + x1) / 2;
      const c = P.y0 + 2 * P.sag;
      // провод провисает дугой между двумя точками крепления
      el("path", { d: `M${x0} ${P.y0} Q${xm} ${c} ${x1} ${P.y0}`, fill: "none", stroke: "#8a6a3a", "stroke-width": "1.1", "stroke-opacity": ".85" }, wire);
      const quad = t => ({
        x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * xm + t * t * x1,
        y: (1 - t) * (1 - t) * P.y0 + 2 * (1 - t) * t * c + t * t * P.y0,
      });
      for (let k = 0; k < P.per; k++) {
        const idx = s * P.per + k;
        let t = (k + 0.5) / P.per + (rand() - 0.5) * 0.06;
        const p = quad(t);
        const cord = P.cord[0] + rand() * (P.cord[1] - P.cord[0]);
        const r = P.r * (0.92 + rand() * 0.14);
        const by = p.y + cord;               // центр лампочки
        const dur = (4 + rand() * 2).toFixed(2) + "s";   // 4–6 секунд на цикл
        const delay = (-rand() * 6).toFixed(2) + "s";    // разный сдвиг, мерцают вразнобой
        // внешняя группа — появление (спуск), внутренняя — мерцание: они не конфликтуют
        const hang = el("g", { class: "xm-hang", style: `--k:${idx}` }, bulbs);
        const g = el("g", { class: "xm-bulb", style: `--t:${dur};--d:${delay}` }, hang);
        const colour = ["url(#xm-bulb)", "url(#xm-bulb-red)", "url(#xm-bulb-blue)"][idx % 3];
        // шнур от провода к цоколю
        el("line", { x1: p.x, y1: p.y, x2: p.x, y2: by - r - r * 0.62, stroke: "#8a6a3a", "stroke-width": "0.8", "stroke-opacity": ".8" }, g);
        // цоколь
        el("rect", { x: p.x - r * 0.42, y: by - r - r * 0.62, width: r * 0.84, height: r * 0.62, rx: "0.8", fill: "#b8893f", stroke: "#6e4f22", "stroke-width": "0.5" }, g);
        // ореол
        el("circle", { cx: p.x, cy: by, r: r * 3.2, fill: "url(#xm-glow)", class: "xm-halo" }, g);
        // стеклянная колба
        el("circle", { cx: p.x, cy: by, r: r, fill: colour, stroke: "#8a6a3a", "stroke-opacity": ".55", "stroke-width": "0.6" }, g);
        // блик
        el("ellipse", { cx: p.x - r * 0.35, cy: by - r * 0.35, rx: r * 0.18, ry: r * 0.12, fill: "#ffffff", "fill-opacity": ".85" }, g);
      }
    }
    syncServices();
  }

  // гирлянда в блоке «Наши услуги»: копия той же гирлянды, появляется при прокрутке
  let svcObs = null;
  function watchSvc(el) {
    if (!("IntersectionObserver" in window)) { el.classList.add("is-on"); return; }
    svcObs = svcObs || new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("is-on"); svcObs.unobserve(e.target); }
    }), { threshold: 0.2 });
    svcObs.observe(el);
  }
  function syncServices() {
    const svc = document.getElementById("services");
    if (!svc || !box) return;
    let sb = svc.querySelector(".xmas--svc");
    if (!sb) {
      sb = document.createElement("div");
      sb.className = "xmas xmas--svc";
      sb.setAttribute("aria-hidden", "true");
      svc.insertBefore(sb, svc.firstChild);
      watchSvc(sb);
    }
    sb.innerHTML = box.innerHTML;
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(build, 140);
  }

  function init() {
    if (!root.classList.contains("holiday--garland")) return;
    build();
    window.addEventListener("resize", schedule);
  }

  if (window.NXT_READY) window.NXT_READY.then(init); else document.addEventListener("DOMContentLoaded", init);
})();
