/* =========================================================
   NXT — загрузка, язык, появление текста, панели услуг
   ========================================================= */
(function () {
  "use strict";
  const C = window.NXT;
  const TXT = window.NXT_TEXT;
  const SERVICES = window.NXT_SERVICES;
  const root = document.documentElement;
  const touch = window.matchMedia("(hover: none)").matches;

  /* ---------- Статистика нажатий: одна запись в день на посетителя и на кнопку ---------- */
  function visitorId() {
    try {
      let v = localStorage.getItem("nxt-vid");
      if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem("nxt-vid", v); }
      return v;
    } catch (e) { return ""; }
  }
  function track(kind) {
    const DB = window.NXT_DB; if (!DB || !kind) return;
    const vid = visitorId(); if (!vid) return;
    fetch(DB.url + "/rest/v1/nxt_events", {
      method: "POST",
      headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({ kind, visitor: vid }),
      keepalive: true,
    }).catch(() => {});
  }
  document.addEventListener("click", e => {
    const a = e.target.closest("a.js-track");
    if (!a) return;
    if (a.dataset.mail === "1") a.href = "mailto:" + C.email;
    track(a.dataset.kind);
  });

  /* ---------- Язык ---------- */
  let lang = "en";
  try { if (localStorage.getItem("nxt-lang") === "ru") lang = "ru"; } catch (e) {}
  const t = k => (TXT[lang] && TXT[lang][k]) || TXT.en[k] || k;
  const L = o => (o && (o[lang] || o.en)) || "";

  /* Разбивка текста на буквы для появления «снизу из-под маски» */
  function splitChars(el, text, startDelay, step) {
    el.textContent = "";
    el.setAttribute("aria-label", text);
    let i = 0;
    text.split(" ").forEach((word, w, arr) => {
      const wEl = document.createElement("span");
      wEl.className = "w";
      wEl.setAttribute("aria-hidden", "true");
      [...word].forEach(ch => {
        const m = document.createElement("span");
        m.className = "ch";
        const c = document.createElement("span");
        c.textContent = ch;
        c.style.setProperty("--d", (startDelay + i * step).toFixed(3) + "s");
        m.appendChild(c); wEl.appendChild(m); i++;
      });
      el.appendChild(wEl);
      if (w < arr.length - 1) el.appendChild(document.createTextNode(" "));
    });
    return i;
  }

  function splitWords(el, text, startDelay, step) {
    el.textContent = "";
    el.setAttribute("aria-label", text);
    text.split(" ").forEach((word, i, arr) => {
      const m = document.createElement("span");
      m.className = "wd";
      m.setAttribute("aria-hidden", "true");
      const c = document.createElement("span");
      c.textContent = word;
      c.style.setProperty("--d", (startDelay + i * step).toFixed(3) + "s");
      m.appendChild(c); el.appendChild(m);
      if (i < arr.length - 1) el.appendChild(document.createTextNode(" "));
    });
  }

  function renderHero() {
    const IM = (window.NXT_CFG && window.NXT_CFG.intro_ms) || {};
    const LET = IM.letter ? IM.letter / 1000 : 0.045;
    const n = splitChars(document.getElementById("hero-name"), t("brand.name"), 0.05, LET);
    const base = 0.05 + n * LET;
    splitChars(document.getElementById("hero-sub"), t("brand.sub"), base + 0.05, 0.018);
    splitWords(document.getElementById("hero-tag-1"), t("tagline.1"), base + 0.35, 0.06);
    splitWords(document.getElementById("hero-tag-2"), t("tagline.2"), base + 0.6, 0.06);
  }

  function renderStatic() {
    root.lang = lang;
    document.querySelectorAll("[data-t]").forEach(el => { el.textContent = t(el.dataset.t); });
    document.querySelectorAll("[data-t-label]").forEach(el => el.setAttribute("aria-label", t(el.dataset.tLabel)));
    document.querySelectorAll(".lang__btn").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
    document.querySelectorAll(".js-since").forEach(el => (el.textContent = C.since));
    document.querySelectorAll(".js-count").forEach(el => (el.textContent = SERVICES.length));
    document.querySelectorAll(".js-rating").forEach(el => (el.textContent = C.rating));
    document.querySelectorAll(".js-version").forEach(el => (el.textContent = "v" + C.version));
    document.querySelectorAll(".js-year").forEach(el => (el.textContent = new Date().getFullYear()));
    document.querySelectorAll(".js-wa").forEach(a => (a.href = "https://wa.me/" + C.whatsapp));
    document.querySelectorAll(".js-ig").forEach(a => (a.href = "https://instagram.com/" + C.instagram));
    document.querySelectorAll(".js-phone-link, a[data-kind=call]").forEach(a => (a.href = "tel:+" + C.phone.replace(/[^\d]/g, "")));
    document.querySelectorAll("a[data-kind=call]").forEach(a => (a.textContent = C.phone));
    document.querySelectorAll("a[data-kind=email]").forEach(a => { if (C.email) { a.href = "mailto:" + C.email; a.textContent = C.email; } else a.hidden = true; });
    const hint = document.getElementById("services-hint");
    if (hint) hint.textContent = t(touch ? "services.hintTouch" : "services.hint");
  }

  /* ---------- Панели услуг ---------- */
  function renderServices() {
    const wrap = document.getElementById("panels");
    wrap.textContent = "";
    const over = (window.NXT_CFG && window.NXT_CFG.services && window.NXT_CFG.services.items) || {};
    SERVICES.forEach((s0, i) => {
      // переопределения из админки: название, текст, картинка, ссылка
      const o = over[s0.id] || {};
      const s = {
        id: s0.id, tone: s0.tone, image: o.image || "",
        title: { ru: o.title_ru || s0.title.ru, en: o.title_en || s0.title.en },
        text: { ru: o.text_ru || s0.text.ru, en: o.text_en || s0.text.en },
        link: o.link || "", bg: o.bg || "",
      };
      const p = document.createElement("article");
      p.className = "panel";
      p.tabIndex = 0;
      p.style.setProperty("--k", i);
      p.innerHTML = `
        <div class="panel__inner">
          <div class="panel__face panel__front tone-${s.tone}">
            <span class="panel__num">${String(i + 1).padStart(2, "0")}</span>
            <h3 class="panel__title"></h3>
          </div>
          <div class="panel__face panel__back">
            <span class="panel__num">${String(i + 1).padStart(2, "0")}</span>
            <h3 class="panel__title"></h3>
            <p class="panel__text"></p>
            <a class="panel__link js-wa" target="_blank" rel="noopener"></a>
          </div>
        </div>`;
      p.querySelectorAll(".panel__title").forEach(h => (h.textContent = L(s.title)));
      p.querySelector(".panel__text").textContent = L(s.text);
      p.querySelector(".panel__link").textContent = t("services.more") + " →";
      if (s.link) {
        const a = p.querySelector(".panel__link");
        a.href = s.link; a.removeAttribute("target"); a.classList.remove("js-wa");
        if (s.link.startsWith("#")) a.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); document.querySelector(s.link)?.scrollIntoView({ behavior: "smooth" }); });
      }
      if (s.bg) p.querySelector(".panel__back").style.background = s.bg;
      if (s.image) { p.querySelector(".panel__front").style.backgroundImage = `linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,.45)), url("${s.image}")`; p.querySelector(".panel__front").style.backgroundSize = "cover"; p.querySelector(".panel__front").style.backgroundPosition = "center"; }
      p.setAttribute("aria-label", L(s.title));
      wrap.appendChild(p);
    });
    bindPanels();
  }

  /* Повороты: угол покоя −50°, повёрнутая панель 180° (видна обратная сторона) */
  const REST = -50, TURNED = 180;
  let dialProgress = 0;  // 0 — покой, 1 — все развёрнуты (телефон)

  function setAngle(p, deg, animate) {
    p.classList.toggle("is-dragging", !animate);
    p.style.setProperty("--ry", deg + "deg");
  }

  function bindPanels() {
    const panels = [...document.querySelectorAll(".panel")];
    panels.forEach(p => {
      setAngle(p, REST, true);
      if (!touch) {
        p.addEventListener("mouseenter", () => setAngle(p, TURNED, true));
        p.addEventListener("mouseleave", () => setAngle(p, REST, true));
      }
      p.addEventListener("click", e => {
        if (e.target.closest("a")) return;
        const turned = p.classList.toggle("is-turned");
        setAngle(p, turned ? TURNED : REST, true);
      });
      p.addEventListener("focus", () => { if (!touch) setAngle(p, TURNED, true); });
      p.addEventListener("blur", () => { if (!touch && !p.classList.contains("is-turned")) setAngle(p, REST, true); });
    });
  }

  /* Колёсико-стрелка (телефон): крутишь — панели поворачиваются */
  function bindDial() {
    const dial = document.getElementById("dial");
    if (!dial) return;
    const arrow = dial.querySelector(".dial__arrow");
    let dragging = false, startX = 0, startP = 0, moved = false;

    function apply(prog, animate) {
      dialProgress = Math.max(0, Math.min(1, prog));
      arrow.style.setProperty("--rot", (dialProgress * 360).toFixed(1) + "deg");
      dial.classList.toggle("is-dragging", !animate);
      const panels = [...document.querySelectorAll(".panel")];
      panels.forEach((p, i) => {
        // лёгкая «волна»: каждая следующая панель чуть отстаёт
        const local = Math.max(0, Math.min(1, dialProgress * (1 + 0.08 * (panels.length - 1)) - i * 0.08));
        const k = animate ? dialProgress : local;
        p.classList.toggle("is-turned", dialProgress > 0.5);
        setAngle(p, REST + (TURNED - REST) * k, animate);
      });
    }

    dial.addEventListener("pointerdown", e => {
      dragging = true; moved = false; startX = e.clientX; startP = dialProgress;
      dial.setPointerCapture(e.pointerId);
    });
    dial.addEventListener("pointermove", e => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      apply(startP + dx / (window.innerWidth * 0.45), false);
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      apply(moved ? (dialProgress > 0.5 ? 1 : 0) : (dialProgress > 0.5 ? 0 : 1), true);
    };
    dial.addEventListener("pointerup", end);
    dial.addEventListener("pointercancel", end);
    dial.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); apply(dialProgress > 0.5 ? 0 : 1, true); }
      if (e.key === "ArrowRight") apply(dialProgress + 0.25, true);
      if (e.key === "ArrowLeft") apply(dialProgress - 0.25, true);
    });
  }

  /* ---------- Шапка: светлая/тёмная в зависимости от блока ---------- */
  function bindHeader() {
    const header = document.querySelector(".header");
    const light = document.querySelectorAll("[data-header='dark']");
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(es => {
      es.forEach(e => {
        // шапка тёмная только пока под ней светлый блок услуг
        header.classList.toggle("on-light", e.isIntersecting);
      });
    }, { rootMargin: "-40px 0px -90% 0px" });
    light.forEach(el => io.observe(el));
  }


  /* ---------- Работы: рулетки с мастерами ---------- */
  const MASTER = `<svg class="master" viewBox="0 0 90 150" aria-hidden="true">
      <rect x="8" y="10" width="5" height="136" fill="#8B4513"/><rect x="36" y="10" width="5" height="136" fill="#8B4513"/>
      <rect x="8" y="34" width="33" height="4" fill="#8B4513"/><rect x="8" y="66" width="33" height="4" fill="#8B4513"/><rect x="8" y="98" width="33" height="4" fill="#8B4513"/><rect x="8" y="130" width="33" height="4" fill="#8B4513"/>
      <circle cx="58" cy="30" r="10" fill="#2b1a10"/>
      <path d="M46 46h26l4 52h-34z" fill="#CD853F"/>
      <rect x="50" y="98" width="7" height="46" fill="#2b1a10"/><rect x="63" y="98" width="7" height="46" fill="#2b1a10"/>
      <path d="M72 58l-14 4" stroke="#2b1a10" stroke-width="5" stroke-linecap="round"/>
    </svg>`;

  // сколько фото на одной рулетке — из админки («Внешний вид»)
  const WORK_SLOTS = () => (window.NXT_SETTINGS && window.NXT_SETTINGS.roller_cards) || 4;
  function renderWorks() {
    const wrap = document.getElementById("rollers");
    if (!wrap || !window.NXT_CASES) return;
    wrap.textContent = "";
    const cases = window.NXT_CASES;
    const per = WORK_SLOTS();
    for (let i = 0; i < cases.length; i += per) {
      const row = document.createElement("div");
      row.className = "roller";
      row.innerHTML = `
        <div class="roller__master">${MASTER}</div>
        <div class="roller__track">
          <div class="roller__tape"><span></span></div>
          <div class="roller__cards"></div>
        </div>`;
      const cards = row.querySelector(".roller__cards");
      cases.slice(i, i + per).forEach((c, k) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "wcard";
        b.style.setProperty("--k", k);
        b.innerHTML = `
          <span class="wcard__hook"></span>
          <span class="wcard__ph">${(c.work || c.after) ? `<img src="${c.work || c.after}" alt="">` : `<em>${t("works.soon")}</em>`}</span>
          <span class="wcard__t"></span>`;
        b.querySelector(".wcard__t").textContent = L(c.title);
        b.addEventListener("click", () => openCase(c));
        cards.appendChild(b);
      });
      wrap.appendChild(row);
    }
  }


  /* ---------- Блок «До и после»: пары фото ---------- */
  function renderBeforeAfter() {
    const g = document.getElementById("ba-grid");
    if (!g || !window.NXT_CASES) return;
    g.textContent = "";
    window.NXT_CASES.forEach(c => {
      const a = document.createElement("button");
      a.type = "button";
      a.className = "ba__pair";
      a.innerHTML = `
        <span class="ba__cell">${c.before ? `<img src="${c.before}" alt="">` : `<em>${t("works.soon")}</em>`}<i>${t("works.before")}</i></span>
        <span class="ba__cell">${c.after ? `<img src="${c.after}" alt="">` : `<em>${t("works.soon")}</em>`}<i>${t("works.after")}</i></span>
        <span class="ba__t"></span>`;
      a.querySelector(".ba__t").textContent = L(c.title);
      a.style.setProperty("--i", String(g.children.length));
      a.addEventListener("click", () => openCase(c));
      g.appendChild(a);
    });
  }

  /* окно «до / после» */
  function openCase(c) {
    const lb = document.getElementById("lb");
    if (!lb) return;
    const cards = document.querySelectorAll("#lb .lb__ph");
    cards.forEach((el, n) => {
      const src = n ? c.after : c.before;
      el.innerHTML = src ? `<img src="${src}" alt="">` : `<em>${t("works.soon")}</em>`;
    });
    document.getElementById("lb-title").textContent = L(c.title);
    document.getElementById("lb-text").textContent = L(c.text);
    lb.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeCase() {
    const lb = document.getElementById("lb");
    if (lb) lb.hidden = true;
    document.body.style.overflow = "";
  }
  function bindLightbox() {
    const lb = document.getElementById("lb");
    if (!lb) return;
    document.getElementById("lb-x").addEventListener("click", closeCase);
    lb.addEventListener("click", e => { if (e.target === lb) closeCase(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") closeCase(); });
  }

  /* коробка «До и после»: крышка открывается, фото вылетают по очереди */
  function bindBox() {
    const sec = document.getElementById("before-after");
    if (!sec) return;
    const open = () => {
      placeFrom(); sec.classList.add("is-open");
      setTimeout(() => sec.classList.add("settled"), 3600);   // после выхода — обычная прокрутка сетки
    };
    // фото вылетают из центра коробки: считаем расстояние от коробки до сетки
    const placeFrom = () => {
      const box = sec.querySelector(".ba__box"), grid = document.getElementById("ba-grid");
      if (!box || !grid) return;
      const r = box.getBoundingClientRect(), g = grid.getBoundingClientRect();
      const d = (r.top + r.height / 2) - g.top;          // от центра коробки до начала сетки
      grid.style.setProperty("--from", d.toFixed(0) + "px");
    };
    window.addEventListener("resize", placeFrom);
    if (!("IntersectionObserver" in window)) return open();
    const io = new IntersectionObserver(es => {
      if (es[0].isIntersecting) { open(); io.disconnect(); }
    }, { threshold: 0.4 });
    io.observe(sec);
  }

  /* фура выезжает, когда блок работ появился на экране */
  function bindTruck() {
    const sec = document.getElementById("works");
    if (!sec || !("IntersectionObserver" in window)) { if (sec) sec.classList.add("is-run"); return; }
    const io = new IntersectionObserver(es => {
      if (es[0].isIntersecting) { sec.classList.add("is-run"); io.disconnect(); }
    }, { threshold: 0.45 });
    io.observe(sec);
  }


  /* ---------- Название уходит в угол блока услуг при скролле ---------- */
  function bindTitleMove() {
    const title = document.querySelector(".hero__title");
    const tag = document.querySelector(".hero__tag");
    const hdr = document.querySelector(".header");
    if (!title) return;
    const update = () => {
      const vh = window.innerHeight || 1;
      const p = Math.min(1, Math.max(0, window.scrollY / vh));
      // исходное положение (по центру экрана) и конечное — в углу блока услуг
      title.style.transform = "";
      const r = title.getBoundingClientRect();
      const hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 76;
      const pad = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--pad")) || 24;
      const k = p * p * (3 - 2 * p);             // плавный шаг
      const scale = 1 - 0.7 * k;
      const dx = (pad - r.left) * k;
      const dy = (hh * 0.22 - r.top) * k;
      title.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
      if (tag) tag.style.opacity = String(1 - k);
      if (hdr) hdr.classList.toggle("is-title-away", p >= 1);
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ---------- Прокрутка: любое движение колеса — сразу целый блок ---------- */
  function bindSnapWheel() {
    const sections = [...document.querySelectorAll(".snap")];
    let lock = false;
    window.addEventListener("wheel", e => {
      if (e.ctrlKey || Math.abs(e.deltaY) < 4) return;
      const y = window.scrollY, vh = window.innerHeight;
      const idx = sections.findIndex(s => Math.abs(s.offsetTop - y) < vh * 0.5);
      if (idx < 0) return;
      const next = sections[idx + (e.deltaY > 0 ? 1 : -1)];
      const cur = sections[idx];
      // внутри блока выше экрана — даём обычную прокрутку до его края
      if (cur.offsetHeight > vh + 4) {
        const atEnd = y + vh >= cur.offsetTop + cur.offsetHeight - 4;
        const atStart = y <= cur.offsetTop + 4;
        if ((e.deltaY > 0 && !atEnd) || (e.deltaY < 0 && !atStart)) return;
      }
      if (!next) return;
      e.preventDefault();
      if (lock) return;
      lock = true;
      window.scrollTo({ top: next.offsetTop, behavior: "smooth" });
      setTimeout(() => (lock = false), 900);
    }, { passive: false });
  }

  /* ---------- Интро: красный мрамор собирается из 6 осколков ---------- */
  // Осколки (в % экрана). Швы в index.html повторяют эти же линии.
  const SHARDS = [
    [[0, 0], [38, 0], [30, 52], [0, 45]],
    [[38, 0], [70, 0], [62, 40], [30, 52]],
    [[70, 0], [100, 0], [100, 55], [62, 40]],
    [[0, 45], [30, 52], [45, 100], [0, 100]],
    [[30, 52], [62, 40], [78, 100], [45, 100]],
    [[62, 40], [100, 55], [100, 100], [78, 100]],
  ];
  const ORDER = [4, 1, 3, 5, 0, 2];   // в каком порядке прилетают

  function runIntro() {
    const intro = document.getElementById("intro");
    const box = document.getElementById("shards");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.classList.add("is-loading");
    let done = false;

    function finish() {
      if (done) return; done = true;
      root.classList.add("bg-on");
      try { if (window.NXT_BG) window.NXT_BG.start(); } catch (e) {}
      if (!intro) { root.classList.remove("is-loading"); root.classList.add("is-loaded"); return; }
      intro.classList.add("is-out");
      root.classList.remove("is-loading");
      root.classList.add("is-loaded");
      window.scrollTo(0, 0);
      setTimeout(() => intro.remove(), 600);
    }
    if (!intro || !box || reduce || !box.animate) { setTimeout(finish, 200); return; }

    const shot = window.NXT_BG && window.NXT_BG.snapshot();
    if (shot) box.style.setProperty("--shot", `url("${shot}")`);
    else box.classList.add("no-shot");

    const vw = window.innerWidth, vh = window.innerHeight;
    SHARDS.forEach((poly, i) => {
      const el = document.createElement("div");
      el.className = "shard";
      el.style.clipPath = "polygon(" + poly.map(([x, y]) => `${x}% ${y}%`).join(",") + ")";
      box.appendChild(el);
      // откуда прилетает: от центра экрана наружу, по направлению к центру осколка
      const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
      const cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
      const dx = (cx - 50) / 50, dy = (cy - 50) / 50;
      const len = Math.hypot(dx, dy) || 1;
      const dist = 0.55 * Math.max(vw, vh);
      const fx = (dx / len) * dist, fy = (dy / len) * dist;
      const rot = (i % 2 ? 1 : -1) * (14 + i * 4);
      const k = ORDER.indexOf(i);
      el.style.transformOrigin = `${cx}% ${cy}%`;
      el.animate([
        { transform: `translate(${fx}px, ${fy}px) rotate(${rot}deg) scale(.86)`, opacity: 0, filter: "brightness(.6)" },
        { opacity: 1, offset: .35 },
        { transform: "none", opacity: 1, filter: "brightness(1)" },
      ], { duration: (window.NXT_CFG?.intro_ms?.shard) || 820, delay: 60 + k * ((window.NXT_CFG?.intro_ms?.step) || 85), easing: "cubic-bezier(.16, 1, .3, 1)", fill: "both" });
    });

    const T = (window.NXT_CFG && window.NXT_CFG.intro_ms) || {};
    const healAt = T.heal || 1180, doneAt = T.done || 1900;
    // все осколки на месте → трещины светятся и затягиваются (реставрация)
    setTimeout(() => intro.classList.add("is-healing"), healAt);
    // мрамор «оживает», появляется название
    setTimeout(finish, doneAt);
    intro.addEventListener("click", finish);
  }

  /* ---------- Переключение языка ---------- */
  function setLang(code) {
    lang = code;
    try { localStorage.setItem("nxt-lang", code); } catch (e) {}
    renderStatic();
    renderHero();
    renderServices();
    renderStatic();  // ссылки WhatsApp в новых панелях
  }
  document.querySelectorAll(".lang__btn").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));

  try {
    renderStatic();
    renderHero();
    renderServices();
    renderStatic();
  } catch (e) {}
  bindDial();
  bindHeader();
  bindSnapWheel();
  renderWorks();
  renderBeforeAfter();
  document.addEventListener("nxt-data", () => { renderStatic(); renderServices(); renderWorks(); renderBeforeAfter(); });
  bindLightbox();
  bindTruck();
  bindBox();
  bindTitleMove();
  try { runIntro(); }
  catch (e) {  // что бы ни случилось — показываем сайт
    root.classList.remove("is-loading"); root.classList.add("is-loaded", "bg-on");
    const i = document.getElementById("intro"); if (i) i.remove();
  }
})();

  /* ---------- форма заявки: отправка на серверную функцию ---------- */
  (function () {
    const form = document.getElementById("lead-form");
    if (!form) return;
    const T = {
      ru: { title: "Оставить заявку", name: "Имя", phone: "Телефон", message: "Коротко о работе", send: "Отправить", ok: "Спасибо! Мы свяжемся с вами.", err: "Не получилось отправить. Напишите нам в WhatsApp.", wait: "Отправляем…", s: ["Услуга", "Мрамор", "Камень и керамогранит", "Столярка и шпон", "Гипс и потолки", "Снаггинг и сдача", "Другое"] },
      en: { title: "Send a request", name: "Name", phone: "Phone", message: "A few words about the job", send: "Send", ok: "Thank you! We will contact you.", err: "Could not send. Please message us on WhatsApp.", wait: "Sending…", s: ["Service", "Marble", "Stone & porcelain", "Joinery & veneer", "Gypsum & ceilings", "Snagging & handover", "Other"] },
    };
    const lang = document.documentElement.lang === "ru" ? "ru" : "en";
    const L = T[lang];
    form.closest(".lead").querySelector("[data-lead=title]").textContent = L.title;
    form.name.placeholder = L.name; form.phone.placeholder = L.phone; form.message.placeholder = L.message;
    form.querySelector("[data-lead=send]").textContent = L.send;
    form.service.textContent = "";
    L.s.forEach(x => { const o = document.createElement("option"); o.textContent = x; form.service.appendChild(o); });
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const msg = document.getElementById("lead-msg");
      msg.textContent = L.wait;
      try {
        const r = await fetch("https://wcihwbgmrfdvwnjlvyal.supabase.co/functions/v1/lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: form.name.value, phone: form.phone.value, service: form.service.value, message: form.message.value, website: form.website.value, lang }),
        });
        if (!r.ok) throw new Error(String(r.status));
        form.reset();
        msg.textContent = L.ok;
      } catch (err) { msg.textContent = L.err; }
    });
  })();
