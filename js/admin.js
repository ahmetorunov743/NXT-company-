/* Админка NXT: вход по почте и паролю, работы, праздники, внешний вид */
(function () {
  "use strict";
  const DB = window.NXT_DB;
  const $ = s => document.querySelector(s);
  const KEY = "nxt-admin-token";
  let token = null;

  try { token = sessionStorage.getItem(KEY); } catch (e) {}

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
      const src = c.after_url || c.before_url;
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
      const before = f.before.files[0] ? await upload(f.before.files[0], folder, "before") : null;
      const after = f.after.files[0] ? await upload(f.after.files[0], folder, "after") : null;
      await api("/rest/v1/nxt_cases", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          cat: f.cat.value, title_ru: title, title_en: f.title_en.value.trim(),
          text_ru: f.text_ru.value.trim(), text_en: f.text_en.value.trim(),
          before_url: before, after_url: after,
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
    $("#h-snow").checked = h.snow;
  }
  $("#holiday-form").addEventListener("submit", async e => {
    e.preventDefault();
    await api("/rest/v1/nxt_holiday?id=eq.1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ active: $("#h-active").checked, name: $("#h-name").value, garland: $("#h-garland").checked, snow: $("#h-snow").checked }),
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
      }),
    });
    $("#settings-msg").textContent = "Сохранено. Сайт обновится при следующем открытии.";
  });

  /* ---------- старт ---------- */
  async function start() {
    if (!token) return show("login");
    try {
      const [adm] = await api("/rest/v1/nxt_admins?select=email");
      if (!adm) return show("denied");
    } catch (e) { return show("login"); }
    show("panel");
    loadWorks(); loadHoliday(); loadSettings();
  }
  start();
})();
