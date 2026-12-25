/* Полка «Сделанные работы»: кейсы стоят дугой, центральный поворачивается к зрителю.
   Логика та же, что в архиве VHS: дуга, пружина, перетаскивание, колесо, стрелки, лист деталей.
   Данные — из window.NXT_CASES (база), фото — из нашего хранилища. */
(() => {
  const $ = id => document.getElementById(id);
  const wrap = $("wshelf");
  if (!wrap) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lang = () => (document.documentElement.lang === "ru" ? "ru" : "en");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let list = [], N = 0, TOT = 0, COPIES = 3, P = 1400;
  let H = 300, ws = 60, d = 200, gap = 10, W = 1000, cy = 200, U = 300;
  const XS = [];
  let s = 0, T = 0, active = -1, hover = -1, isOpen = false, dragging = false, dragMoved = false, dx0 = 0, T0 = 0, wheelTimer = 0;
  let tiltX = 0, tiltY = 0, mx = 0, my = 0;
  const tapes = [];

  const scl = u => 1 / (1 + Math.pow(Math.abs(u) / U, 1.6));
  const xsc = u => { const i = Math.min(XS.length - 1, Math.abs(u) / 2 | 0); return Math.sign(u) * XS[i]; };
  const rel = (v, base) => { let r = ((v - base) % TOT + TOT) % TOT; if (r >= TOT / 2) r -= TOT; return r; };
  const B = r => Math.abs(r) >= 1 ? Math.sign(r) * 0.5 : (r + Math.sin(Math.PI * r) / Math.PI) / 2;
  const F = r => r * (ws + gap) + (d - ws + gap * 1.4) * B(r);
  const ss = x => x * x * (3 - 2 * x);

  function measure() {
    W = wrap.clientWidth || innerWidth;
    H = W < 768 ? Math.min(W * 0.7, innerHeight * 0.42) : Math.min(innerHeight * 0.52, W * 0.36);
    ws = H * 142 / 840; d = H * 474 / 900; gap = H * 0.035;
    U = H * (W < 768 ? 1.05 : 1.3);
    XS.length = 0; let acc = 0;
    for (let u = 0; u <= U * 3; u += 2) { XS.push(acc); acc += 2 / (1 + Math.pow(u / U, 1.6)); }
    cy = H / 2 + 50;
    wrap.style.setProperty("--wH", H + "px");
    wrap.style.setProperty("--wcy", cy + "px");
    wrap.style.setProperty("--ws", ws + "px");
    wrap.style.setProperty("--d", d + "px");
  }

  function sameText(v) { return (v && (v[lang()] || v.en)) || ""; }
  function build() {
    const cases = (window.NXT_CASES || []).filter(c => c.kind !== "ba");
    list = cases.map(c => ({
      title: sameText(c.title), text: sameText(c.text), cat: c.cat || "",
      img: c.work || c.after || c.before || "",
    }));
    N = list.length; TOT = N * COPIES;
    const stage = $("wsh-stage"); stage.textContent = ""; tapes.length = 0;
    if (!N) { wrap.hidden = true; return; }
    wrap.hidden = false;
    for (let c = 0; c < COPIES; c++) list.forEach((f, i) => {
      const el = document.createElement("div"); el.className = "wsh__tape";
      const v = c * N + i;
      const spine = `<div class="wsh__face wsh__sp wsh__sp--${i % 2}"><span class="wsh__spt">${esc(f.title)}</span><span class="wsh__spn">NXT</span></div>`;
      const cover = `<div class="wsh__face wsh__cv">${f.img ? `<img src="${esc(f.img)}" alt="">` : `<span class="wsh__ph">${lang() === "ru" ? "Фото скоро" : "Photo soon"}</span>`}</div>`;
      el.innerHTML = spine + cover;
      el.addEventListener("pointerenter", () => { hover = v; });
      el.addEventListener("pointerleave", () => { if (hover === v) hover = -1; });
      el.addEventListener("click", () => { if (dragMoved) return; const r = rel(v, Math.round(s)); if (Math.abs(r) < 0.5) openDetail(); else T = Math.round(T + r); });
      stage.appendChild(el);
      tapes.push({ el, sp: el.children[0], cv: el.children[1], v, lift: 0 });
    });
    s = T = N;   // открываемся на первой работе: настоящие идут раньше заглушек
    active = -1;
  }

  function swap(el, html, dir) {
    const olds = [...el.children], nu = document.createElement("span"); nu.innerHTML = html; el.appendChild(nu);
    if (!olds.length || reduce) { olds.forEach(o => o.remove()); return; }
    const k = { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" };
    nu.animate([{ transform: `translateY(${dir * 105}%)` }, { transform: "translateY(0)" }], k);
    olds.forEach(old => {
      if (old.dataset.out) return; old.dataset.out = 1;
      const from = getComputedStyle(old).transform;
      old.getAnimations().forEach(a => a.cancel());
      old.animate([{ transform: from === "none" ? "translateY(0)" : from }, { transform: `translateY(${-dir * 105}%)` }], k).onfinish = () => old.remove();
    });
  }
  function setActive(i, dir) {
    if (i === active) return; active = i; const f = list[i];
    swap($("wsh-t"), esc(f.title), dir);
    swap($("wsh-s"), esc(f.cat), dir);
    swap($("wsh-n"), `${String(i + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}`, dir);
  }

  /* ---------- управление ---------- */
  const go = t => { T = t; };
  $("wsh-prev").onclick = () => go(Math.round(T) - 1);
  $("wsh-next").onclick = () => go(Math.round(T) + 1);
  $("wsh-play").onclick = () => openDetail();
  wrap.addEventListener("pointerdown", e => { dragging = true; dragMoved = false; dx0 = e.clientX; T0 = T; });
  addEventListener("pointerup", () => { if (dragging) { dragging = false; T = Math.round(T); setTimeout(() => (dragMoved = false)); } });
  addEventListener("pointermove", e => {
    mx = e.clientX; my = e.clientY;
    if (dragging) { const dx = e.clientX - dx0; if (Math.abs(dx) > 5) dragMoved = true; if (dragMoved) T = T0 - dx / (ws + gap); }
  });
  wrap.addEventListener("wheel", e => {
    if (isOpen) return;
    T += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / (ws + gap) * 0.5;
    clearTimeout(wheelTimer); wheelTimer = setTimeout(() => (T = Math.round(T)), 160);
  }, { passive: true });
  addEventListener("keydown", e => {
    if (e.key === "Escape" && isOpen) closeDetail();
    if (isOpen) return;
    if (e.key === "ArrowRight") go(Math.round(T) + 1);
    if (e.key === "ArrowLeft") go(Math.round(T) - 1);
  });

  /* ---------- главный цикл ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (N) {
      const k = reduce ? 1 : 1 - Math.exp(-dt * (dragging ? 18 : 5.2));
      s += (T - s) * k; if (Math.abs(T - s) < 1e-4) s = T;
      if (s > TOT * 4 || s < -TOT * 4) { const sh = Math.round(s / TOT) * TOT; s -= sh; T -= sh; }
      const ai = ((Math.round(s) % N) + N) % N;
      if (ai !== active) setActive(ai, Math.sign(T - s) || 1);

      const ka = 1 - Math.exp(-dt * 7);
      const coverHalf = d * 0.55;
      const onCover = !isOpen && Math.abs(mx - W / 2) < coverHalf && Math.abs(my - (wrap.getBoundingClientRect().top + cy)) < H * 0.55 && Math.abs(T - s) < 0.3;
      tiltY += ((onCover ? (mx - W / 2) / coverHalf * 8 : (mx - W / 2) / W * 4) - tiltY) * ka;
      tiltX += ((onCover ? -(my - (wrap.getBoundingClientRect().top + cy)) / (H / 2) * 5 : 0) - tiltX) * ka;

      for (const tp of tapes) {
        const r = rel(tp.v, s), ar = Math.abs(r);
        const o = ss(Math.max(0, 1 - ar));
        const u = F(r);
        if (Math.abs(u) > U * 1.95) { tp.el.style.visibility = "hidden"; continue; }
        tp.el.style.visibility = "";
        const lift = tp.v === hover && ar > 0.5 && !isOpen ? 1 : 0;
        tp.lift += (lift - tp.lift) * (reduce ? 1 : 1 - Math.exp(-dt * 12));
        const sc = scl(u), kk = 1 / sc;
        const z = P * (1 - kk) + o * H * 0.1;
        const x = xsc(u) * kk, y = (H * 0.5 * (1 - sc) * 0.42 + o * H * 0.012 - tp.lift * H * 0.05) * kk;
        const rotY = Math.sign(u) * Math.min(1, Math.abs(u) / U) * 26 * (1 - o) - 90 * o + tiltY * o;
        const rotX = tiltX * o;
        tp.el.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
        tp.el.style.zIndex = Math.round(3000 + z);
        tp.sp.style.setProperty("--shade", Math.min(0.6, o * 0.55 + (1 - sc) * 0.32).toFixed(3));
        tp.cv.style.setProperty("--shade", ((1 - o) * 0.82).toFixed(3));
      }
      const settle = ss(Math.max(0, 1 - Math.abs(T - s) * 3));
      const play = $("wsh-play");
      play.style.transform = `translate(-50%,-50%) scale(${isOpen ? 0 : settle})`;
    }
    if (shelfInView && !document.hidden) requestAnimationFrame(frame); else shelfLooping = false;
  }

  /* ---------- лист деталей: бумага вырастает из кейса, фото проявляется как чернила ---------- */
  const detail = document.createElement("div");
  detail.className = "wsh__detail"; detail.id = "wsh-detail"; detail.setAttribute("role", "dialog"); detail.setAttribute("aria-modal", "true");
  detail.innerHTML = `
    <button class="wsh__close" id="wsh-close" type="button">Close / Закрыть</button>
    <div class="wsh__txt">
      <span class="wsh__ln"><span id="wsh-dc"></span></span>
      <h2><span class="wsh__ln"><span id="wsh-dt"></span></span></h2>
      <p class="wsh__syn"><span class="wsh__ln"><span id="wsh-dp"></span></span></p>
    </div>
    <div class="wsh__poster">
      <svg id="wsh-psvg" viewBox="0 0 474 900" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <filter id="wsh-inkf" x="-30%" y="-30%" width="160%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency=".011" numOctaves="3" seed="7"/>
            <feDisplacementMap in="SourceGraphic" scale="120" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
          <mask id="wsh-inkm" maskUnits="userSpaceOnUse" x="-200" y="-200" width="874" height="1300"><g filter="url(#wsh-inkf)" id="wsh-blobs"></g></mask>
        </defs>
        <image id="wsh-pimg" href="" x="0" y="0" width="474" height="900" preserveAspectRatio="xMidYMid slice" mask="url(#wsh-inkm)"/>
      </svg>
    </div>`;
  document.body.appendChild(detail);
  const BLOBS = [[150, 330, 0], [340, 600, 120], [250, 120, 220], [90, 760, 300], [400, 250, 360], [260, 860, 420], [230, 470, 180]];
  let inkStart = -1, coverEl = null;
  function coverRect() {
    const tp = tapes.reduce((a, b) => (Math.abs(rel(b.v, s)) < Math.abs(rel(a.v, s)) ? b : a));
    return tp.cv.getBoundingClientRect();
  }
  const clipFrom = r => `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 3px)`;
  function openDetail() {
    if (isOpen || !N) return;
    isOpen = true; T = Math.round(T);
    const f = list[active];
    $("wsh-dt").textContent = f.title; $("wsh-dc").textContent = f.cat; $("wsh-dp").textContent = f.text;
    const pimg = $("wsh-pimg"); pimg.setAttribute("href", f.img || "");
    $("wsh-blobs").innerHTML = BLOBS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0" fill="#fff"/>`).join("");
    const cr = coverRect();
    detail.classList.add("show");
    detail.animate([{ clipPath: clipFrom(cr) }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }],
      { duration: reduce ? 1 : 1050, easing: "cubic-bezier(.76,0,.18,1)", fill: "both" });
    detail.querySelectorAll(".wsh__ln>span").forEach((el, i) => el.animate([{ transform: "translateY(110%)" }, { transform: "translateY(0)" }],
      { duration: reduce ? 1 : 900, delay: reduce ? 0 : 620 + i * 75, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" }));
    inkStart = performance.now() + (reduce ? -5000 : 520);
    requestAnimationFrame(ink);
  }
  function ink(now) {
    const t = now - inkStart;
    [...$("wsh-blobs").children].forEach((c, i) => {
      const p = Math.min(1, Math.max(0, (t - BLOBS[i][2]) / 1250));
      c.setAttribute("r", (720 * (1 - Math.pow(1 - p, 3))).toFixed(1));
    });
    if (isOpen && t < 2400) requestAnimationFrame(ink);
  }
  function closeDetail() {
    if (!isOpen) return;
    const a = detail.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)" }, { clipPath: clipFrom(coverRect()) }],
      { duration: reduce ? 1 : 850, easing: "cubic-bezier(.76,0,.18,1)", fill: "both" });
    a.onfinish = () => { detail.classList.remove("show"); detail.getAnimations().forEach(x => x.cancel()); };
    isOpen = false;
  }
  $("wsh-close").onclick = closeDetail;

  /* ---------- старт ---------- */
  let shelfInView = true, shelfLooping = false;
  new IntersectionObserver(es => { shelfInView = es[0].isIntersecting; if (shelfInView && !shelfLooping && !document.hidden) { shelfLooping = true; requestAnimationFrame(frame); } }).observe(wrap);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && shelfInView && !shelfLooping) { shelfLooping = true; requestAnimationFrame(frame); } });
  function init() { measure(); build(); if (!shelfLooping) { shelfLooping = true; requestAnimationFrame(frame); } }
  addEventListener("resize", () => { measure(); });
  document.addEventListener("nxt-lang", () => { if (tapes.length) build(); });
  if (window.NXT_READY) window.NXT_READY.then(init); else document.addEventListener("DOMContentLoaded", init);
})();
