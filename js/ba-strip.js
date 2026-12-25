/* «До и после»: пары фото идут дугой справа налево, как карточки Reelmark.
   Дрейф по времени, перетаскивание 1:1, инерция (замедление ~95% в секунду).
   Клик по паре на компьютере открывает подробности (openCase из main.js). */
(() => {
  const grid = document.getElementById("ba-grid");
  if (!grid) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let items = [], offset = 0, vel = 0, dragging = false, moved = false, x0 = 0, o0 = 0, lastX = 0, lastT = 0, W = 0, pitch = 0, L = 0;
  let last = performance.now();
  const lang = () => (document.documentElement.lang === "ru" ? "ru" : "en");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function build() {
    const cases = window.NXT_CASES || [];
    grid.textContent = "";
    grid.classList.add("bas");
    items = cases.map(c => {
      const el = document.createElement("button");
      el.type = "button"; el.className = "bas__card";
      const title = (c.title && (c.title[lang()] || c.title.en)) || "";
      el.innerHTML = `<span class="bas__half">${c.before ? `<img src="${esc(c.before)}" alt="">` : ""}<i>BEFORE</i></span><span class="bas__half">${c.after ? `<img src="${esc(c.after)}" alt="">` : ""}<i>AFTER</i></span><span class="bas__t">${esc(title)}</span>`;
      el.addEventListener("click", () => { if (!moved && window.NXT_OPEN_CASE) window.NXT_OPEN_CASE(c); });
      grid.appendChild(el);
      return { el, c };
    });
    measure();
  }
  // ширина карточки: на телефоне крупная (2 видны целиком), на компьютере средняя-крупная
  const cardW = () => (W <= 820 ? W * 0.42 : Math.min(170, W * 0.13) * 1.7);
  function measure() {
    W = grid.clientWidth || innerWidth;
    pitch = cardW() * 1.12;
    L = Math.max(1, items.length) * pitch;
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (items.length && !dragging) {
      if (Math.abs(vel) > 1) { offset += vel * dt; vel *= Math.pow(0.05, dt); } else { vel = 0; offset += (reduce ? 0 : 40) * dt; }
    }
    const H = grid.clientHeight || 420, half = W / 2;
    items.forEach((it, i) => {
      let t = ((i * pitch - offset) % L + L) % L; if (t > L / 2) t -= L;   // позиция от центра
      const d = Math.min(1, Math.abs(t) / half);
      const cw = cardW() * (1 - 0.05 * d);
      const ch = Math.min(H * 0.92, cw * 1.5 * (1 + 0.3 * Math.pow(d, 2.6)));
      const y = H / 2 - 12 * d * d - ch / 2;
      const rot = Math.sign(t) * d * 18;
      it.el.style.width = cw + "px"; it.el.style.height = ch + "px";
      it.el.style.transform = `translate3d(${W / 2 + t - cw / 2}px, ${y}px, ${-d * 120}px) rotateY(${-rot}deg)`;
      it.el.style.zIndex = Math.round(1000 - d * 500);
    });
    if (inView && !document.hidden) requestAnimationFrame(frame); else looping = false;
  }
  grid.addEventListener("pointerdown", e => {
    dragging = true; moved = false; x0 = lastX = e.clientX; o0 = offset; lastT = performance.now(); vel = 0;
  });
  addEventListener("pointermove", e => {
    if (!dragging) return;
    const dx = e.clientX - x0; if (Math.abs(dx) > 5) moved = true;
    offset = o0 - dx;
    const t = performance.now(), dtv = Math.max(1, t - lastT) / 1000;
    vel = -(e.clientX - lastX) / dtv; lastX = e.clientX; lastT = t;
  });
  addEventListener("pointerup", () => { if (dragging) { dragging = false; setTimeout(() => (moved = false)); } });
  addEventListener("resize", measure);
  // ждём данные и отрисовываем
  let running = false, looping = false, inView = true;
  // пауза вне экрана: не крутим кадры, пока блок не виден
  new IntersectionObserver(es => { inView = es[0].isIntersecting; if (inView && running && !looping && !document.hidden) { looping = true; requestAnimationFrame(frame); } }).observe(grid);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && inView && running && !looping) { looping = true; requestAnimationFrame(frame); } });
  function init() { build(); if (!running) { running = true; looping = true; requestAnimationFrame(frame); } }
  if (window.NXT_READY) window.NXT_READY.then(init); else document.addEventListener("DOMContentLoaded", init);
  document.addEventListener("nxt-data", () => { if (items.length || window.NXT_CASES) init(); });
})();
