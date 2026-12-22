/* Админка NXT: вход по почте (ссылка), работы, фото, праздники */
(function () {
  "use strict";
  const DB = window.NXT_DB;
  const $ = s => document.querySelector(s);
  const KEY = "nxt-admin-token";
  let token = null;

  /* 1. Ссылка из письма приходит в адресе: #access_token=... */
  function takeTokenFromUrl() {
    const m = location.hash.match(/access_token=([^&]+)/);
    if (m) {
      token = decodeURIComponent(m[1]);
      try { sessionStorage.setItem(KEY, token); } catch (e) {}
      history.replaceState(null, "", location.pathname);
    } else {
      try { token = sessionStorage.getItem(KEY); } catch (e) {}
    }
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({ apikey: DB.key, Authorization: "Bearer " + token }, opts.headers || {});
    const r = await fetch(DB.url + path, Object.assign({}, opts, { headers }));
    if (r.status === 401 || r.status === 403) throw new Error("auth");
    if (!r.ok) throw new Error(await r.text());
    const txt = await r.text();
    return txt ? JSON.parse(txt) : null;
  }

  /* Проверка: ты админ? (читаем свою строку в nxt_admins) */
  async function isAdmin() {
    try {
      const rows = await api("/rest/v1/nxt_admins?select=email");
      return rows && rows.length > 0;
    } catch (e) { return false; }
  }

  function show(id) {
    ["login", "sent", "panel", "denied"].forEach(x => { const el = document.getElementById(x); if (el) el.hidden = x !== id; });
  }

  /* Вход по почте и паролю: пароль уходит только в Supabase, в код он не попадает */
  $("#login-form").addEventListener("submit", async e => {
    e.preventDefault();
    $("#login-err").textContent = "";
    const r = await fetch(DB.url + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: DB.key, "Content-Type": "application/json" },
      body: JSON.stringify({ email: $("#email").value.trim(), password: $("#password").value }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) {
      $("#password").value = "";
      $("#login-err").textContent = "Не вошли: " + (j.error_description || j.msg || "проверь почту и пароль");
      return;
    }
    token = j.access_token;
    try { sessionStorage.setItem(KEY, token); } catch (x) {}
    $("#password").value = "";
    start();
  });

  /* Работы */
  async function loadList() {
    const rows = await api("/rest/v1/nxt_cases?select=*&order=sort.asc,created_at.desc");
    const box = $("#list");
    box.textContent = "";
    rows.forEach(c => {
      const row = document.createElement("div");
      row.className = "row";
      row.innerHTML = `<div><b></b><small></small></div><button class="del" type="button">Удалить</button>`;
      row.querySelector("b").textContent = c.title_ru || c.title_en || "(без названия)";
      row.querySelector("small").textContent = c.cat;
      row.querySelector(".del").addEventListener("click", async () => {
        if (!confirm("Удалить работу?")) return;
        await api("/rest/v1/nxt_cases?id=eq." + c.id, { method: "DELETE" });
        loadList();
      });
      box.appendChild(row);
    });
  }

  async function upload(file, folder) {
    const name = folder + "/" + Date.now() + "-" + file.name.replace(/[^\w.\-]/g, "_");
    await api("/storage/v1/object/cases/" + name, {
      method: "POST",
      headers: { "Content-Type": file.type || "image/jpeg", "x-upsert": "true" },
      body: file,
    });
    return DB.url + "/storage/v1/object/public/cases/" + name;
  }

  $("#case-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target;
    $("#case-msg").textContent = "Сохраняю…";
    try {
      const folder = "c-" + Date.now();
      const before = f.before.files[0] ? await upload(f.before.files[0], folder) : null;
      const after = f.after.files[0] ? await upload(f.after.files[0], folder) : null;
      await api("/rest/v1/nxt_cases", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          cat: f.cat.value,
          title_ru: f.title_ru.value, title_en: f.title_en.value,
          text_ru: f.text_ru.value, text_en: f.text_en.value,
          before_url: before, after_url: after,
        }),
      });
      f.reset();
      $("#case-msg").textContent = "Работа добавлена.";
      loadList();
    } catch (err) { $("#case-msg").textContent = "Ошибка: " + err.message; }
  });

  /* Праздничный режим */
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
      body: JSON.stringify({
        active: $("#h-active").checked, name: $("#h-name").value,
        garland: $("#h-garland").checked, snow: $("#h-snow").checked,
      }),
    });
    $("#holiday-msg").textContent = "Сохранено. Сайт обновится при следующем открытии.";
  });

  $("#logout").addEventListener("click", () => { try { sessionStorage.removeItem(KEY); } catch (e) {} location.reload(); });

  async function start() {
    if (!token) return show("login");
    if (!(await isAdmin())) { return show("denied"); }
    show("panel");
    loadList();
    loadHoliday();
  }
  takeTokenFromUrl();
  start();
})();
