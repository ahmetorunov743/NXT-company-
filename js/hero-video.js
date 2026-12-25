/* =========================================================
   NXT — новое видео: заставка (один раз за визит) и фон главного экрана.
   Вертикальный экран берёт файлы phone, горизонтальный — desktop.
   Старый вариант (осколки + живой мрамор) включается в админке:
   «Заставка и фон» → intro.mode = "classic".
   ========================================================= */
(function () {
  "use strict";
  const root = document.documentElement;
  const DIR = "assets/video/";
  const MODE_KEY = "nxt-intro-mode", SEEN_KEY = "nxt-intro-seen";
  const START_LIMIT = 2000;      // не заиграло (или зависло) за 2 с — показываем сайт
  const SETTINGS_WAIT = 500;     // первый визит: столько ждём выбор из админки
  const portrait = window.matchMedia("(orientation: portrait)");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const kind = () => (portrait.matches ? "phone" : "desktop");
  const read = (s, k) => { try { return window[s].getItem(k); } catch (e) { return null; } };
  const write = (s, k, v) => { try { window[s].setItem(k, v); } catch (e) {} };

  /* Режим: "video" | "classic", с хвостом "-off", если заставка выключена */
  const modeOf = cfg => {
    const i = (cfg && cfg.intro) || {};
    return (i.mode === "classic" ? "classic" : "video") + (i.enabled === false ? "-off" : "");
  };
  function pickMode() {
    const cached = read("localStorage", MODE_KEY);
    const fresh = (window.NXT_SETTINGS_READY || Promise.resolve()).then(() => {
      if (!window.NXT_CFG) return null;
      const m = modeOf(window.NXT_CFG);
      write("localStorage", MODE_KEY, m);
      return m;
    });
    if (cached) return Promise.resolve(cached);
    return Promise.race([fresh, new Promise(r => setTimeout(r, SETTINGS_WAIT))]).then(m => m || "video");
  }

  function makeVideo(name, loop) {
    const v = document.createElement("video");
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.loop = loop;
    v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    v.preload = "auto"; v.tabIndex = -1; v.setAttribute("aria-hidden", "true");
    v.disablePictureInPicture = true;
    v.src = DIR + name + "-" + kind() + ".mp4";
    return v;
  }

  /* ---------- Фон: стоит на первом кадре, пока не вызван start() ----------
     В ролике блик проходит в середине, а начало и конец почти неподвижны. Чтобы между повторами
     не было паузы, играют два одинаковых видео по очереди: за TAIL секунд до конца одного
     поверх него плавно проявляется второе, уже с секунды HEAD. Второе не готово — первое
     просто повторяется само (loop). */
  const HEAD = 0.8, TAIL = 2, FADE = 900;
  function setupLoop() {
    const hero = document.getElementById("top");
    const shade = hero.querySelector(".hero__shade");
    let started = false, visible = true, cur = null, next = null, fading = 0;
    const active = () => started && visible && !document.hidden;
    const run = v => { const p = v.play(); if (p) p.catch(() => {}); };
    const sync = () => {
      [cur, fading && next].forEach(v => { if (v) { if (active()) run(v); else v.pause(); } });
    };
    const add = () => {
      const v = makeVideo("nxt-loop", true);
      v.className = "hero__loop";
      // до первого кадра под видео лежит картинка мрамора — она совпадает с этим кадром
      v.addEventListener("loadeddata", () => v.classList.add("is-ready"));
      v.addEventListener("error", () => v.classList.remove("is-ready"));
      v.addEventListener("timeupdate", () => { if (v === cur && v.duration && v.currentTime >= v.duration - TAIL) swap(); });
      hero.insertBefore(v, shade);
      return v;
    };
    const addNext = () => {
      next = add();
      next.classList.add("is-hidden");
      next.addEventListener("loadedmetadata", e => { e.target.currentTime = HEAD; }, { once: true });
    };
    function swap() {
      if (fading || !next || next.readyState < 3 || next.seeking || !active()) return;
      const old = cur, fresh = next;
      hero.insertBefore(fresh, shade);           // новый повтор — поверх старого
      run(fresh);
      void fresh.offsetWidth;
      fresh.classList.remove("is-hidden");
      fading = setTimeout(() => {
        fading = 0; cur = fresh; next = old;
        old.pause(); old.classList.add("is-hidden"); old.currentTime = HEAD;
        sync();
      }, FADE);
    }
    cur = add();
    if ("IntersectionObserver" in window) new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; sync(); }).observe(hero);
    document.addEventListener("visibilitychange", sync);
    portrait.addEventListener("change", () => {      // экран повернули — файлы другой ориентации
      clearTimeout(fading); fading = 0;
      [cur, next].forEach(v => { if (v) { v.pause(); v.removeAttribute("src"); v.load(); v.remove(); } });
      next = null; cur = add();
      if (started) { addNext(); sync(); }
    });
    return { start() { if (started) return; started = true; sync(); addNext(); } };
  }

  /* ---------- Заставка ---------- */
  function playIntro(box, loop, reveal) {
    const v = makeVideo("nxt-intro", false);
    const skip = document.getElementById("intro-skip");
    v.className = "intro__video";
    // в файле phone последний кадр сдвинут на 2 px вправо относительно фона — возвращаем на место
    const align = () => {
      const scale = Math.max(innerWidth / 810, innerHeight / 1440);
      const spare = (810 * scale - innerWidth) / 2;            // сколько обрезано по бокам
      const on = v.src.includes("-phone") && spare >= 4;       // есть запас — сдвиг не откроет край
      v.style.left = on ? "-4px" : "";
      v.style.width = on ? "calc(100vw + 8px)" : "";
      v.style.transform = on ? `translateX(${(-2 * scale).toFixed(2)}px)` : "";
    };
    align(); addEventListener("resize", align);

    let done = false, begun = false, idle = 0, lastT = 0;
    const finish = () => {
      if (done) return; done = true;
      clearInterval(watch);
      removeEventListener("resize", align);
      document.removeEventListener("keydown", onKey);
      loop.start();
      reveal();
      box.classList.add("is-out");
      setTimeout(() => { v.pause(); v.removeAttribute("src"); v.load(); box.remove(); }, 350);
    };
    const onKey = e => { if (e.key === "Escape") finish(); };
    // одно правило на «не началось» и «зависло»: 2 с без движения — дальше сайт
    const watch = setInterval(() => {
      if (document.hidden) return;
      if (v.currentTime !== lastT) { lastT = v.currentTime; idle = 0; return; }
      if ((idle += 100) >= START_LIMIT) finish();
    }, 100);
    v.addEventListener("ended", finish);
    v.addEventListener("error", finish);
    v.addEventListener("playing", () => {
      if (begun) return; begun = true;
      write("sessionStorage", SEEN_KEY, "1");
      skip.hidden = false;
    });
    box.addEventListener("click", finish);
    document.addEventListener("keydown", onKey);
    box.insertBefore(v, box.firstChild);
    const p = v.play();
    if (p) p.catch(() => { if (!document.hidden) finish(); });
  }

  /* reveal — показать сайт (шапка и текст своей анимацией), classic — старый вариант */
  window.NXT_START_INTRO = function (reveal, classic) {
    const box = document.getElementById("intro");
    root.classList.add("is-loading", "js-intro");
    pickMode().then(mode => {
      const off = mode.endsWith("-off");
      if (mode.startsWith("classic")) { root.classList.remove("js-intro"); root.classList.add("mode-classic"); classic(off); return; }
      root.classList.add("mode-video");
      if (reduce) { box.remove(); reveal(); return; }        // только картинка, видео не грузим
      const loop = setupLoop();
      if (off || read("sessionStorage", SEEN_KEY)) { box.remove(); loop.start(); reveal(); return; }
      playIntro(box, loop, reveal);
    }).catch(() => { box.remove(); reveal(); });
  };
})();
