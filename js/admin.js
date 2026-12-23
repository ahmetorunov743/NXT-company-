/* Админка NXT: вход по почте и паролю, работы, праздники, внешний вид */
(function () {
  "use strict";
  const DB = window.NXT_DB;
  const $ = s => document.querySelector(s);
  const KEY = "nxt-admin-token";
  let token = null;

  try { token = sessionStorage.getItem(KEY); } catch (e) {}

  /* Ссылка из письма для сброса пароля: адрес содержит access_token и type=recovery */
  const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));
  const recovering = hashParams.get("type") === "recovery" && hashParams.get("access_token");
  if (recovering) {
    token = hashParams.get("access_token");
    history.replaceState(null, "", location.pathname);
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({ apikey: DB.key, Authorization: "Bearer " + token }, opts.headers || {});
    const r = await fetch(DB.url + path, Object.assign({}, opts, { headers }));
    if (r.status === 401 || r.status === 403) throw new Error("auth");
    if (!r.ok) throw new Error(await r.text());
    const txt = await r.text();
    return txt ? JSON.parse(txt) : null;
  }

  function show(id) {
    ["login", "denied", "panel"].forEach(x => { const el = document.getElementById(x); if (el) el.hidden = x !== id; });
  }

  /* ---------- значок глаза: показать / скрыть пароль ---------- */
  $("#eye").addEventListener("click", () => {
    const inp = $("#password"), btn = $("#eye");
    const show = inp.type === "password";
    inp.type = show ? "text" : "password";
    btn.classList.toggle("is-on", show);
    btn.setAttribute("aria-label", show ? "Скрыть пароль" : "Показать пароль");
    btn.title = show ? "Скрыть пароль" : "Показать пароль";
  });

  /* ---------- вход ---------- */
  $("#login-form").addEventListener("submit", async e => {
    e.preventDefault();
    $("#login-err").textContent = "";
    const r = await fetch(DB.url + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: DB.key, "Content-Type": "application/json" },
      body: JSON.stringify({ email: $("#email").value.trim(), password: $("#password").value }),
    });
    const j = await r.json().catch(() => ({}));
    $("#password").value = "";
    if (!r.ok || !j.access_token) { $("#login-err").textContent = "Не вошли: " + (j.error_description || j.msg || "проверь почту и пароль"); return; }
    token = j.access_token;
    try { sessionStorage.setItem(KEY, token); } catch (x) {}
    start();
  });
  /* Забыли пароль: письмо придёт со ссылкой обратно на эту страницу */
  $("#forgot").addEventListener("click", async () => {
    const email = $("#email").value.trim();
    if (!email) { $("#login-err").textContent = "Сначала введи почту."; return; }
    const back = encodeURIComponent(location.origin + location.pathname);
    const r = await fetch(DB.url + "/auth/v1/recover?redirect_to=" + back, {
      method: "POST",
      headers: { apikey: DB.key, "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    $("#login-err").textContent = r.ok ? "Письмо для сброса отправлено. Открой его с этого устройства." : "Не отправилось. Подожди несколько минут и попробуй снова.";
  });

  /* Задать новый пароль по ссылке из письма */
  $("#newpass-form").addEventListener("submit", async e => {
    e.preventDefault();
    if ($("#np1").value !== $("#np2").value) { $("#np-msg").textContent = "Пароли не совпадают."; return; }
    const r = await fetch(DB.url + "/auth/v1/user", {
      method: "PUT",
      headers: { apikey: DB.key, Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ password: $("#np1").value }),
    });
    $("#np1").value = ""; $("#np2").value = "";
    if (!r.ok) { $("#np-msg").textContent = "Не сохранилось. Запроси сброс пароля ещё раз."; return; }
    try { sessionStorage.setItem(KEY, token); } catch (x) {}
    $("#newpass").hidden = true;
    start();
  });

  $("#logout").addEventListener("click", () => { try { sessionStorage.removeItem(KEY); } catch (e) {} location.reload(); });

  /* ---------- меню слева ---------- */
  document.querySelectorAll(".nav").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".nav").forEach(x => x.classList.toggle("is-on", x === b));
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("is-on", t.id === "tab-" + b.dataset.tab));
  }));

  /* ---------- работы ---------- */
  async function loadWorks() {
    const rows = await api("/rest/v1/nxt_cases?select=*&order=sort.asc,created_at.desc");
    const box = $("#works-list");
    box.textContent = "";
    if (!rows.length) { box.innerHTML = '<div class="trow"><span></span><span class="sub">Работ пока нет. Нажми «+ Новая работа».</span><span></span><span></span></div>'; return; }
    rows.forEach(c => {
      const row = document.createElement("div");
      row.className = "trow";
      row.innerHTML = `<img alt=""><div><h3></h3><div class="sub"></div></div><span class="tag"></span><button class="btn" type="button">Удалить</button>`;
      const img = row.querySelector("img");
      const src = c.work_photo_url || c.after_url || c.before_url;
      if (src) img.src = src;
      row.querySelector("h3").textContent = c.title_ru || c.title_en || "(без названия)";
      row.querySelector(".sub").textContent = c.text_ru || c.text_en || "";
      row.querySelector(".tag").textContent = c.cat;
      row.querySelector(".btn").addEventListener("click", async () => {
        if (!confirm("Удалить работу?")) return;
        await api("/rest/v1/nxt_cases?id=eq." + c.id, { method: "DELETE" });
        loadWorks();
      });
      box.appendChild(row);
    });
  }

  /* окно «Новая работа» */
  $("#new-work").addEventListener("click", () => { $("#modal").hidden = false; });
  $("#close-modal").addEventListener("click", () => { $("#modal").hidden = true; });
  document.querySelectorAll(".lt").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".lt").forEach(x => x.classList.toggle("is-on", x === b));
    document.querySelectorAll(".lang-pane").forEach(p => p.classList.toggle("is-on", p.dataset.pane === b.dataset.lang));
  }));
  // превью фото сразу после выбора
  document.querySelectorAll(".drop input[type=file]").forEach(inp => inp.addEventListener("change", () => {
    const f = inp.files[0], img = inp.parentElement.querySelector("img");
    if (f) { img.src = URL.createObjectURL(f); img.hidden = false; }
  }));

  async function upload(file, folder, side) {
    const name = folder + "/" + side + "-" + Date.now() + "-" + file.name.replace(/[^\w.\-]/g, "_");
    await api("/storage/v1/object/cases/" + name, {
      method: "POST",
      headers: { "Content-Type": file.type || "image/jpeg", "x-upsert": "true" },
      body: file,
    });
    return DB.url + "/storage/v1/object/public/cases/" + name;
  }

  $("#work-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target;
    const title = f.title_ru.value.trim();
    if (!title) { $("#work-msg").textContent = "Напиши название на русском."; return; }
    $("#work-msg").textContent = "Публикую…";
    try {
      const folder = "c-" + Date.now();
      const work = f.work.files[0] ? await upload(f.work.files[0], folder, "work") : null;
      const before = f.before.files[0] ? await upload(f.before.files[0], folder, "before") : null;
      const after = f.after.files[0] ? await upload(f.after.files[0], folder, "after") : null;
      await api("/rest/v1/nxt_cases", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          cat: f.cat.value, title_ru: title, title_en: f.title_en.value.trim(),
          text_ru: f.text_ru.value.trim(), text_en: f.text_en.value.trim(),
          before_url: before, after_url: after, work_photo_url: work,
        }),
      });
      f.reset();
      document.querySelectorAll(".drop img").forEach(i => (i.hidden = true));
      $("#modal").hidden = true;
      $("#work-msg").textContent = "";
      loadWorks();
    } catch (err) { $("#work-msg").textContent = "Ошибка: " + err.message; }
  });

  /* ---------- праздники ---------- */
  async function loadHoliday() {
    const [h] = await api("/rest/v1/nxt_holiday?id=eq.1&select=*");
    $("#h-active").checked = h.active;
    $("#h-name").value = h.name;
    $("#h-garland").checked = h.garland;
  }
  $("#holiday-form").addEventListener("submit", async e => {
    e.preventDefault();
    await api("/rest/v1/nxt_holiday?id=eq.1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ active: $("#h-active").checked, name: $("#h-name").value, garland: $("#h-garland").checked }),
    });
    $("#holiday-msg").textContent = "Сохранено";
  });

  /* ---------- внешний вид (размеры карточек и т.д.) ---------- */
  const bindRange = (id) => {
    const el = $(id), out = $(id + "-out");
    const sync = () => (out.textContent = el.value);
    el.addEventListener("input", sync);
    return { el, sync };
  };
  const rw = bindRange("#s-width"), rg = bindRange("#s-gap"), rr = bindRange("#s-roller");
  async function loadSettings() {
    const [s] = await api("/rest/v1/nxt_settings?id=eq.1&select=*");
    rw.el.value = s.card_width; rg.el.value = s.card_gap; rr.el.value = s.roller_cards;
    rw.sync(); rg.sync(); rr.sync();
    $("#s-accent").value = s.accent;
    $("#s-ba").checked = s.show_before_after;
    $("#s-gallery").checked = s.show_gallery;
  }
  $("#settings-form").addEventListener("submit", async e => {
    e.preventDefault();
    await api("/rest/v1/nxt_settings?id=eq.1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({
        card_width: +rw.el.value, card_gap: +rg.el.value, roller_cards: +rr.el.value,
        accent: $("#s-accent").value, show_before_after: $("#s-ba").checked, show_gallery: $("#s-gallery").checked,
        data: Object.assign({}, cfg, { accent: $("#s-accent").value }),
      }),
    });
    $("#settings-msg").textContent = "Сохранено. Сайт обновится при следующем открытии.";
  });

  /* ---------- контакты и версия (хранятся в nxt_settings.data) ---------- */
  let cfg = {};
  async function loadCfg() {
    const [s] = await api("/rest/v1/nxt_settings?id=eq.1&select=data");
    cfg = s.data || {};
    $("#c-version").value = cfg.version || "";
    $("#c-phone").value = cfg.phone || "";
    $("#c-whatsapp").value = cfg.whatsapp || "";
    $("#c-instagram").value = cfg.instagram || "";
    const it = cfg.intro_ms || {};
    [["#i-shard", it.shard || 820], ["#i-step", it.step || 85], ["#i-heal", it.heal || 1180], ["#i-done", it.done || 1900]]
      .forEach(([id, v]) => { $(id).value = v; $(id + "-out").textContent = v; });
  }
  async function saveCfg(patch) {
    cfg = Object.assign({}, cfg, patch);
    await api("/rest/v1/nxt_settings?id=eq.1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ data: cfg }),
    });
  }
  $("#contacts-form").addEventListener("submit", async e => {
    e.preventDefault();
    await saveCfg({ version: $("#c-version").value.trim(), phone: $("#c-phone").value.trim(), whatsapp: $("#c-whatsapp").value.trim(), instagram: $("#c-instagram").value.trim() });
    $("#contacts-msg").textContent = "Сохранено";
  });
  ["#i-shard", "#i-step", "#i-heal", "#i-done"].forEach(id => $(id).addEventListener("input", () => ($(id + "-out").textContent = $(id).value)));
  $("#intro-form").addEventListener("submit", async e => {
    e.preventDefault();
    await saveCfg({ intro_ms: { shard: +$("#i-shard").value, step: +$("#i-step").value, heal: +$("#i-heal").value, done: +$("#i-done").value } });
    $("#intro-msg").textContent = "Сохранено. Сайт применит при следующем открытии.";
  });

  /* ---------- страницы ---------- */
  async function loadPages() {
    const rows = await api("/rest/v1/nxt_pages?select=*&order=slug.asc");
    const box = $("#pages-list");
    box.textContent = "";
    rows.forEach(p => {
      const row = document.createElement("div");
      row.className = "trow";
      row.innerHTML = `<span></span><div><h3></h3><div class="sub"></div></div><span class="tag"></span><button class="btn" type="button">Открыть</button>`;
      row.querySelector("h3").textContent = p.title_ru || p.slug;
      row.querySelector(".sub").textContent = "page.html?slug=" + p.slug;
      row.querySelector(".tag").textContent = p.published ? "опубликована" : "черновик";
      row.querySelector(".btn").addEventListener("click", () => fillPage(p));
      box.appendChild(row);
    });
  }
  function fillPage(p) {
    const f = $("#page-form");
    f.hidden = false;
    $("#p-slug").value = p.slug; $("#p-slug").readOnly = !!p.slug && p.slug !== "";
    $("#p-pub").checked = p.published;
    $("#p-title-ru").value = p.title_ru; $("#p-body-ru").value = p.body_ru;
    $("#p-title-en").value = p.title_en; $("#p-body-en").value = p.body_en;
    f.scrollIntoView({ behavior: "smooth" });
  }
  $("#new-page").addEventListener("click", () => fillPage({ slug: "", published: false, title_ru: "", title_en: "", body_ru: "", body_en: "" }));
  $("#page-cancel").addEventListener("click", () => ($("#page-form").hidden = true));
  $("#page-form").addEventListener("submit", async e => {
    e.preventDefault();
    const row = { slug: $("#p-slug").value.trim(), published: $("#p-pub").checked, title_ru: $("#p-title-ru").value, body_ru: $("#p-body-ru").value, title_en: $("#p-title-en").value, body_en: $("#p-body-en").value, updated_at: new Date().toISOString() };
    if (!/^[a-z0-9-]+$/.test(row.slug)) { $("#page-msg").textContent = "Адрес: только латиница, цифры и дефис"; return; }
    await api("/rest/v1/nxt_pages", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(row),
    });
    $("#page-msg").textContent = "Сохранено";
    loadPages();
  });

  /* ---------- статистика нажатий ---------- */
  async function loadStats() {
    const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const rows = await api("/rest/v1/nxt_events?select=kind,visitor,day&day=gte." + since);
    const names = { call: "Позвонить", whatsapp: "WhatsApp", instagram: "Instagram", email: "E-mail" };
    const box = $("#stats-table");
    box.textContent = "";
    Object.keys(names).forEach(k => {
      const mine = rows.filter(r => r.kind === k);
      const people = new Set(mine.map(r => r.visitor)).size;
      const row = document.createElement("div");
      row.className = "trow";
      row.style.gridTemplateColumns = "1fr auto auto";
      row.innerHTML = `<div><h3></h3></div><span class="tag"></span><span class="tag"></span>`;
      row.querySelector("h3").textContent = names[k];
      row.querySelectorAll(".tag")[0].textContent = people + " чел.";
      row.querySelectorAll(".tag")[1].textContent = mine.length + " за дни";
      box.appendChild(row);
    });
  }

  /* ---------- старт ---------- */
  async function start() {
    if (recovering && token) { document.querySelectorAll("section.center, #panel").forEach(s => (s.hidden = true)); $("#newpass").hidden = false; return; }
    if (!token) return show("login");
    try {
      const [adm] = await api("/rest/v1/nxt_admins?select=email");
      if (!adm) return show("denied");
    } catch (e) { return show("login"); }
    show("panel");
    loadWorks(); loadHoliday(); loadSettings(); loadCfg(); loadPages(); loadStats();
  }
  start();
})();
