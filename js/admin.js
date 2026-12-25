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

  /* ---------- меню: кнопка в левом верхнем углу открывает боковое меню ---------- */
  const setMenu = open => {
    $("#side").classList.toggle("is-open", open);
    $("#scrim").hidden = !open;
    $("#burger").setAttribute("aria-expanded", String(open));
  };
  $("#burger").addEventListener("click", () => setMenu(!$("#side").classList.contains("is-open")));
  $("#scrim").addEventListener("click", () => setMenu(false));
  document.querySelectorAll(".nav").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".nav").forEach(x => x.classList.toggle("is-on", x === b));
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("is-on", t.id === "tab-" + b.dataset.tab));
    setMenu(false);
  }));

  /* ---------- сделанные работы и «до и после» (разные вкладки и формы) ---------- */
  const ALL_DATA = { rows: [] };
  async function loadWorks() {
    ALL_DATA.rows = await api("/rest/v1/nxt_cases?select=*&order=sort.asc,created_at.desc");
    renderList("#works-list", withSlots("work"), "work");
    renderList("#ba-list", withSlots("ba"), "ba");
  }
  /* записи базы и ещё не заменённые заглушки (js/cases.js) — в том же порядке, что на сайте */
  function withSlots(kind) {
    const rows = ALL_DATA.rows.filter(c => window.NXT_KIND(c) === kind);
    const ids = new Set(ALL_DATA.rows.map(c => c.id)), off = D.slots_off || [];
    const slots = window.NXT_SLOTS.filter(c => c.kind === kind && !ids.has(c.id) && !off.includes(c.id))
      .map(c => ({ id: c.id, slot: true, cat: c.cat, title_ru: c.title.ru, title_en: c.title.en, text_ru: c.text.ru, text_en: c.text.en }));
    return rows.concat(slots);
  }
  function renderList(sel, rows, kind) {
    const box = $(sel);
    box.textContent = "";
    if (!rows.length) { box.innerHTML = '<div class="trow"><span></span><span class="sub">Пока пусто.</span><span></span><span></span></div>'; return; }
    rows.forEach(c => {
      const row = document.createElement("div");
      row.className = "trow";
      row.innerHTML = `<img alt=""><div><h3></h3><div class="sub"></div></div><span class="tag"></span><div class="trow__act"><button class="btn btn-primary" type="button" data-act="edit">Изменить</button><button class="btn" type="button" data-act="del">Удалить</button></div>`;
      const src = c.work_photo_url || c.after_url || c.before_url;
      if (src) row.querySelector("img").src = src; else row.querySelector("img").replaceWith(Object.assign(document.createElement("span"), { className: "trow__no", textContent: "Нет фото" }));
      row.querySelector("h3").textContent = c.title_ru || c.title_en || "(без названия)";
      row.querySelector(".sub").textContent = c.text_ru || c.text_en || "";
      row.querySelector(".tag").textContent = c.slot ? "заглушка" : c.cat;
      row.querySelector("[data-act=edit]").addEventListener("click", () => openForm(kind, c));
      row.querySelector("[data-act=del]").addEventListener("click", async () => {
        const wasSlot = !c.slot && window.NXT_SLOTS.some(x => x.id === c.id);
        if (!confirm(c.slot ? "Убрать заглушку с сайта?" : wasSlot ? "Удалить? На это место вернётся заглушка." : "Удалить?")) return;
        if (c.slot) await saveData({ slots_off: (D.slots_off || []).concat(c.id) });
        else await api("/rest/v1/nxt_cases?id=eq." + c.id, { method: "DELETE" });
        loadWorks();
      });
      box.appendChild(row);
    });
  }

  /* окна */
  const openModal = id => { document.getElementById(id).hidden = false; };
  const closeModal = id => { document.getElementById(id).hidden = true; };
  /* одна форма и для новой записи, и для правки (rec — строка базы или заглушка) */
  const editing = { work: null, ba: null };
  function openForm(kind, rec) {
    const f = $(kind === "ba" ? "#ba-form" : "#work-form");
    f.reset();
    editing[kind] = rec || null;
    const c = rec || {};
    if (c.cat && ![...f.cat.options].some(o => o.value === c.cat)) f.cat.add(new Option(c.cat, c.cat));
    if (c.cat) f.cat.value = c.cat;
    ["title_ru", "title_en", "text_ru", "text_en"].forEach(k => { f[k].value = c[k] || ""; });
    const pics = kind === "ba" ? { before: c.before_url, after: c.after_url } : { work: c.work_photo_url || c.after_url };
    Object.entries(pics).forEach(([k, url]) => {
      const img = f[k].parentElement.querySelector("img");
      if (url) img.src = url; else img.removeAttribute("src");
      img.hidden = !url;
    });
    f.querySelector("[type=submit]").textContent = rec ? "Сохранить" : "Опубликовать";
    f.querySelector(".msg").textContent = "";
    openModal("modal-" + kind);
  }
  $("#new-work").addEventListener("click", () => openForm("work"));
  $("#new-ba").addEventListener("click", () => openForm("ba"));
  document.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => closeModal(b.dataset.close)));
  document.querySelectorAll(".lt").forEach(b => b.addEventListener("click", () => {
    const g = b.dataset.group;
    document.querySelectorAll(`.lt[data-group="${g}"]`).forEach(x => x.classList.toggle("is-on", x === b));
    document.querySelectorAll(`.lang-pane[data-group="${g}"]`).forEach(p => p.classList.toggle("is-on", p.dataset.pane === b.dataset.lang));
  }));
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
  async function saveCase(f, kind, extra) {
    const rec = editing[kind], isRow = rec && !rec.slot;
    const body = Object.assign({
      kind, cat: f.cat.value, title_ru: f.title_ru.value.trim(), title_en: f.title_en.value.trim(),
      text_ru: f.text_ru.value.trim(), text_en: f.text_en.value.trim(),
    }, extra);
    if (rec && rec.slot) body.id = rec.id;   // запись встаёт на место заглушки
    await api("/rest/v1/nxt_cases" + (isRow ? "?id=eq." + rec.id : ""), {
      method: isRow ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(body),
    });
  }

  /* сделанная работа: у новой фото обязательно; при правке можно менять только текст */
  $("#work-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, msg = $("#work-msg");
    if (!f.title_ru.value.trim()) { msg.textContent = "Напиши название на русском."; return; }
    if (!editing.work && !f.work.files[0]) { msg.textContent = "Нужна фотография работы."; return; }
    msg.textContent = "Публикую…";
    try {
      const file = f.work.files[0];
      await saveCase(f, "work", file ? { work_photo_url: await upload(file, "w-" + Date.now(), "work") } : {});
      f.reset(); document.querySelectorAll("#modal-work .drop img").forEach(i => (i.hidden = true));
      msg.textContent = ""; closeModal("modal-work"); loadWorks();
    } catch (err) { msg.textContent = "Ошибка: " + err.message; }
  });

  /* до и после: у новой пары обе фотографии обязательны; при правке — только те, что меняешь */
  $("#ba-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, msg = $("#ba-msg");
    if (!f.title_ru.value.trim()) { msg.textContent = "Напиши название на русском."; return; }
    if (!editing.ba && (!f.before.files[0] || !f.after.files[0])) { msg.textContent = "Без фото «До» или «После» не сохраняется. Выбери обе."; return; }
    msg.textContent = "Публикую…";
    try {
      const folder = "b-" + Date.now();
      const urls = {};
      if (f.before.files[0]) urls.before_url = await upload(f.before.files[0], folder, "before");
      if (f.after.files[0]) urls.after_url = await upload(f.after.files[0], folder, "after");
      await saveCase(f, "ba", urls);
      f.reset(); document.querySelectorAll("#modal-ba .drop img").forEach(i => (i.hidden = true));
      msg.textContent = ""; closeModal("modal-ba"); loadWorks();
    } catch (err) { msg.textContent = "Ошибка: " + err.message; }
  });

  /* ---------- праздники ---------- */
  async function loadHoliday() {
    const [h] = (await api("/rest/v1/nxt_holiday?id=eq.1&select=*")) || [];
    if (!h) return;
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

  /* ---------- статистика нажатий: числа и график по дням ---------- */
  async function loadStats() {
    const days = +($("#st-period") ? $("#st-period").value : 30) || 30;
    const since = new Date(Date.now() - (days - 1) * 864e5).toISOString().slice(0, 10);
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
      row.querySelectorAll(".tag")[1].textContent = mine.length + " нажатий";
      box.appendChild(row);
    });
    // график: по дням, звонки и все нажатия
    const series = [];
    for (let i = days - 1; i >= 0; i--) series.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
    const callBy = Object.fromEntries(series.map(d => [d, 0]));
    const allBy = Object.fromEntries(series.map(d => [d, 0]));
    rows.forEach(r => { if (r.day in allBy) { allBy[r.day]++; if (r.kind === "call") callBy[r.day]++; } });
    const max = Math.max(1, ...series.map(d => allBy[d]));
    const W = 720, H = 180, pad = 24, bw = (W - pad * 2) / series.length;
    let svg = `<svg viewBox="0 0 ${W} ${H + 30}" width="100%" role="img" aria-label="Нажатия по дням">`;
    series.forEach((d, i) => {
      const x = pad + i * bw;
      const hAll = (allBy[d] / max) * H, hCall = (callBy[d] / max) * H;
      svg += `<rect x="${x + 2}" y="${H - hAll}" width="${bw - 4}" height="${hAll}" fill="#3a2d22"/>`;
      svg += `<rect x="${x + 2}" y="${H - hCall}" width="${bw - 4}" height="${hCall}" fill="#CD853F"/>`;
    });
    [0, Math.floor((series.length - 1) / 2), series.length - 1].forEach(i => { svg += `<text x="${pad + i * bw}" y="${H + 20}" font-size="11" fill="#8b949e">${series[i].slice(5)}</text>`; });
    svg += `</svg>`;
    let chart = document.getElementById("stats-chart");
    if (!chart) { chart = document.createElement("div"); chart.id = "stats-chart"; chart.className = "box"; box.parentElement.insertBefore(chart, box.nextSibling); }
    chart.innerHTML = `<div class="msg">Золотым — «Позвонить», тёмным — все нажатия. Максимум в день: ${max}.</div>` + svg;
  }

  /* ---------- автоперевод с русского на включённые языки (через функцию translate) ---------- */
  const DEEPL_CODE = { en: "EN-US", ar: "AR", hi: "HI", it: "IT", de: "DE", tr: "TR" };
  async function translateInto(tr, key, ruText) {
    const targets = (D.langs || []).filter(l => DEEPL_CODE[l]).map(l => DEEPL_CODE[l]);
    if (!ruText || !targets.length) return;
    const res = await api("/functions/v1/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: ruText, targets }) });
    const out = (res && res.result) || {};
    Object.entries(DEEPL_CODE).forEach(([lg, code]) => {
      if (out[code]) { tr[lg] = Object.assign({}, tr[lg] || {}, { [key]: out[code] }); }
    });
  }
  function copyTr() { return JSON.parse(JSON.stringify(D.tr || {})); }

  /* ---------- подвал: контакты ---------- */
  function splitList(v) { return v.split(",").map(s => s.trim()).filter(Boolean); }
  function loadFooter() {
    const f = D.footer || {};
    $("#ft-phones").value = (f.phones || []).join(", ");
    $("#ft-wa").value = (f.whatsapp || []).join(", ");
    $("#ft-ig").value = (f.instagram || []).join(", ");
    $("#ft-mail").value = (f.emails || []).join(", ");
    $("#ft-gmail").value = f.gmail || "";
    $("#ft-links").value = (f.links || []).map(l => l.label + " | " + l.url).join("\n");
  }
  $("#f-footer").addEventListener("submit", async e => {
    e.preventDefault();
    const links = $("#ft-links").value.split("\n").map(l => l.split("|")).filter(p => p.length === 2 && p[0].trim() && /^https?:\/\//.test(p[1].trim())).map(p => ({ label: p[0].trim(), url: p[1].trim() }));
    await saveData({ footer: { phones: splitList($("#ft-phones").value), whatsapp: splitList($("#ft-wa").value).map(s => s.replace(/\D/g, "")), instagram: splitList($("#ft-ig").value), emails: splitList($("#ft-mail").value), gmail: $("#ft-gmail").value.trim(), links } });
    $("#ft-msg").textContent = "Сохранено";
  });
  $("#st-period").addEventListener("change", () => loadStats());

  /* ---------- заставка и фон разделов ---------- */
  function loadIntroForm() {
    const i = D.intro || {}, sec = D.sections || {};
    $("#intro-on").checked = i.enabled !== false;
    $("#intro-mode").value = i.mode === "classic" ? "classic" : "video";
    $("#th-works").value = sec.works || "light";
    $("#th-ba").value = sec.ba || "light";
    $("#intro-now").textContent = i.video_url ? "Сейчас: своё видео заставки" : "Сейчас: стандартное видео сайта";
  }
  $("#f-intro").addEventListener("submit", async e => {
    e.preventDefault();
    const intro = Object.assign({}, D.intro || {}, { enabled: $("#intro-on").checked, mode: $("#intro-mode").value });
    const f = $("#intro-file").files[0];
    if (f) {
      if (!/^video\/(webm|mp4)$/.test(f.type)) { $("#intro-msg").textContent = "Нужен файл webm или mp4"; return; }
      intro.video_url = await upload(f, "site", "intro");
    }
    await saveData({ intro, sections: { works: $("#th-works").value, ba: $("#th-ba").value } });
    // чтобы в этом браузере выбор был виден сразу, а не со второго захода (см. js/hero-video.js)
    try { localStorage.setItem("nxt-intro-mode", intro.mode + (intro.enabled ? "" : "-off")); } catch (e) {}
    $("#intro-file").value = "";
    $("#intro-msg").textContent = "Сохранено";
    loadIntroForm();
  });
  $("#intro-clear").addEventListener("click", async () => {
    await saveData({ intro: Object.assign({}, D.intro || {}, { video_url: "" }) });
    $("#intro-msg").textContent = "Видео убрано";
    loadIntroForm();
  });

  /* ---------- блоки сайта: шапка, главный экран, услуги (хранятся в nxt_settings.data) ---------- */
  let D = {};
  async function loadData() {
    const [s] = await api("/rest/v1/nxt_settings?id=eq.1&select=data");
    D = (s && s.data) || {};
    const hd = D.header || {}, hr = D.hero || {}, sv = D.services || {};
    if (hd.logo) { const im = $("#hd-logo-prev"); im.src = hd.logo; im.hidden = false; } $("#hd-color").value = hd.logo_color || "#f6efe4";
    $("#hd-con-ru").value = (hd.menu_contact || {}).ru || ""; $("#hd-con-en").value = (hd.menu_contact || {}).en || "";
    const set = (id, v, dflt) => { $(id).value = v ?? dflt; const o = $(id + "-out"); if (o) o.textContent = $(id).value; };
    set("#hr-size", hr.size, 7.5); set("#hr-bar-w", hr.bar_w, 28); set("#hr-bar-h", hr.bar_h, 1); $("#hr-bar-c").value = hr.bar_color || "#f2c14e";
    $("#hr-bar-fade").checked = !!hr.bar_fade; $("#hr-small-ru").value = hr.small_ru || ""; $("#hr-small-en").value = hr.small_en || "";
    $("#hr-bg-type").value = hr.bg_type || "marble"; $("#hr-bg-color").value = hr.bg_color || "#0b0305"; $("#hr-text-color").value = hr.text_color || "#f6efe4";
    $("#hr-title-ru").value = hr.title_ru || ""; $("#hr-title-en").value = hr.title_en || "";
    $("#hr-sub-ru").value = hr.sub_ru || ""; $("#hr-sub-en").value = hr.sub_en || "";
    const im = D.intro_ms || {};
    $("#an-shard").value = im.shard ? (im.shard / 1000) : ""; $("#an-step").value = im.step != null ? (im.step / 1000) : "";
    $("#an-heal").value = im.heal ? (im.heal / 1000) : ""; $("#an-done").value = im.done ? (im.done / 1000) : "";
    $("#an-letter").value = im.letter ? (im.letter / 1000) : 0.05; $("#an-ramp").value = im.ramp ? (im.ramp / 1000) : 3.2;
    $("#an-common").checked = !!im.common;
    const syncCommon = () => { const c = $("#an-common").checked; $("#an-one-wrap").hidden = !c; $("#an-each").hidden = c; };
    $("#an-common").addEventListener("change", syncCommon); syncCommon();
    $("#an-all").value = im.common_value ? im.common_value / 1000 : 1.2; $("#an-all-out").textContent = (+$("#an-all").value).toFixed(1) + " с";
    $("#an-all").addEventListener("input", () => ($("#an-all-out").textContent = (+$("#an-all").value).toFixed(1) + " с"));
    ["#an-shard","#an-step","#an-heal","#an-done","#an-letter","#an-ramp"].forEach(id => { const el = $(id); if (!el.value) el.value = el.max && el.max > 0 ? 0 : 0; const o = $(id + "-out"); if (o) o.textContent = (+el.value).toFixed(1) + " с"; el.addEventListener("input", () => (o.textContent = (+el.value).toFixed(1) + " с")); });
    $("#sv-title-ru").value = sv.title_ru || ""; $("#sv-title-en").value = sv.title_en || "";
    ["#hr-size", "#hr-bar-w", "#hr-bar-h"].forEach(id => $(id).addEventListener("input", () => ($(id + "-out").textContent = $(id).value)));
  }
  async function saveData(patch) {
    D = Object.assign({}, D, patch);
    await api("/rest/v1/nxt_settings?id=eq.1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ data: D }),
    });
  }
  $("#hd-logo-file").addEventListener("change", e => {
    const f = e.target.files[0], im = $("#hd-logo-prev");
    if (f) { im.src = URL.createObjectURL(f); im.hidden = false; }
  });
  $("#f-header").addEventListener("submit", async e => {
    e.preventDefault();
    const file = $("#hd-logo-file").files[0];
    const logo = file ? await upload(file, "header", "logo") : ((D.header && D.header.logo) || "");
    await saveData({ header: { logo, logo_color: $("#hd-color").value,
      menu_contact: { ru: $("#hd-con-ru").value.trim(), en: $("#hd-con-en").value.trim() } } });
    $("#f-header-msg").textContent = "Сохранено";
  });
  $("#f-hero").addEventListener("submit", async e => {
    e.preventDefault();
    const msg = $("#f-hero-msg");
    msg.textContent = "Сохраняю…";
    try {
      let bg_url = (D.hero && D.hero.bg_url) || "";
      const file = $("#hr-bg-file").files[0];
      if (file) bg_url = await upload(file, "hero", "bg");
      const ms = v => { const x = parseFloat(v); return x > 0 ? Math.round(x * 1000) : undefined; };
      const intro = Object.assign({}, D.intro_ms || {});
      const common = $("#an-common").checked;
      intro.common = common;
      intro.common_value = ms($("#an-all").value);
      [["shard", "#an-shard"], ["step", "#an-step"], ["heal", "#an-heal"], ["done", "#an-done"], ["letter", "#an-letter"], ["ramp", "#an-ramp"]]
        .forEach(([k, id]) => {
          // общая галочка: все анимации одной длительности (кроме шага между осколками и буквами)
          const v = common && !["step", "letter"].includes(k) ? intro.common_value : ms($(id).value);
          if (v !== undefined) intro[k] = v; else delete intro[k];
        });
      const tr = copyTr();
      await translateInto(tr, "brand.name", $("#hr-title-ru").value.trim());
      await translateInto(tr, "brand.sub", $("#hr-sub-ru").value.trim());
      await translateInto(tr, "hero.small", $("#hr-small-ru").value.trim());
      await saveData({
        tr,
        hero: Object.assign({}, D.hero || {}, {
          size: +$("#hr-size").value, bar_w: +$("#hr-bar-w").value, bar_h: +$("#hr-bar-h").value,
          bar_color: $("#hr-bar-c").value, bar_fade: $("#hr-bar-fade").checked,
          small_ru: $("#hr-small-ru").value.trim(), small_en: $("#hr-small-en").value.trim(),
          bg_type: $("#hr-bg-type").value, bg_url, bg_color: $("#hr-bg-color").value, text_color: $("#hr-text-color").value,
          title_ru: $("#hr-title-ru").value.trim(), title_en: $("#hr-title-en").value.trim(),
          sub_ru: $("#hr-sub-ru").value.trim(), sub_en: $("#hr-sub-en").value.trim(),
        }),
        intro_ms: intro,
      });
      $("#hr-bg-file").value = "";
      msg.textContent = "Сохранено. Обнови сайт, чтобы увидеть.";
    } catch (err) { msg.textContent = "Ошибка: " + err.message; }
  });
  $("#f-services").addEventListener("submit", async e => {
    e.preventDefault();
    const tr = copyTr();
    await translateInto(tr, "services.title", $("#sv-title-ru").value.trim());
    await saveData({ tr, services: Object.assign({}, D.services || {}, { title_ru: $("#sv-title-ru").value.trim(), title_en: $("#sv-title-en").value.trim() }) });
    $("#f-services-msg").textContent = "Сохранено";
  });

  /* ---------- услуги: картинка, текст, ссылка для каждой ---------- */
  function renderServiceEditors() {
    const box = $("#sv-list");
    box.textContent = "";
    const items = (D.services && D.services.items) || {};
    (window.NXT_SERVICES || []).forEach(s => {
      const it = items[s.id] || {};
      const f = document.createElement("form");
      f.className = "box svbox";
      f.innerHTML = `
        <h3></h3>
        <label>Название, RU<input name="title_ru"></label>
        <label>Название, EN<input name="title_en"></label>
        <label>Текст, RU<textarea name="text_ru" rows="2"></textarea></label>
        <label>Текст, EN<textarea name="text_en" rows="2"></textarea></label>
        <label>Цвет фона за текстом<input name="bg" type="color"></label>
        <label>Ссылка при нажатии: номер tel:+971…, раздел #works или #before-after, либо свой сайт https://… (пусто — WhatsApp)<input name="link" placeholder="#works"></label>
        <label class="drop"><span>Картинка (пусто — текущая)</span><input name="image" type="file" accept="image/*"><img alt="" hidden></label>
        <div class="row-end"><span class="msg"></span><button class="btn btn-primary" type="submit">Сохранить услугу</button></div>`;
      f.querySelector("h3").textContent = s.title.ru + " / " + s.title.en;
      f.title_ru.value = it.title_ru || s.title.ru; f.title_en.value = it.title_en || s.title.en;
      f.text_ru.value = it.text_ru || s.text.ru; f.text_en.value = it.text_en || s.text.en;
      f.link.value = it.link || ""; f.bg.value = it.bg || "#1b1a18";
      if (it.image) { const img = f.querySelector(".drop img"); img.src = it.image; img.hidden = false; }
      f.querySelector(".drop input").addEventListener("change", e => {
        const file = e.target.files[0], img = f.querySelector(".drop img");
        if (file) { img.src = URL.createObjectURL(file); img.hidden = false; }
      });
      f.addEventListener("submit", async e => {
        e.preventDefault();
        const msg = f.querySelector(".msg");
        msg.textContent = "Сохраняю…";
        try {
          let image = it.image || "";
          const file = f.image.files[0];
          if (file) image = await upload(file, "svc-" + s.id, "img");
          const all = Object.assign({}, (D.services && D.services.items) || {});
          all[s.id] = { title_ru: f.title_ru.value.trim(), title_en: f.title_en.value.trim(), text_ru: f.text_ru.value.trim(), text_en: f.text_en.value.trim(), link: f.link.value.trim(), bg: f.bg.value, image };
          await saveData({ services: Object.assign({}, D.services || {}, { items: all }) });
          msg.textContent = "Сохранено";
          renderServiceEditors();
        } catch (err) { msg.textContent = "Ошибка: " + err.message; }
      });
      box.appendChild(f);
    });
  }

  /* ---------- языки сайта ---------- */
  function loadLangs() {
    const on = (D.langs || ["ru", "en"]);
    document.querySelectorAll("[data-lang-on]").forEach(cb => (cb.checked = on.includes(cb.dataset.langOn)));
  }
  $("#f-langs").addEventListener("submit", async e => {
    e.preventDefault();
    const list = [...document.querySelectorAll("[data-lang-on]:checked")].map(cb => cb.dataset.langOn);
    if (!list.length) { $("#f-langs-msg").textContent = "Нужен хотя бы один язык"; return; }
    await saveData({ langs: list });
    $("#f-langs-msg").textContent = "Сохранено";
  });

  /* ---------- старт ---------- */
  async function start() {
    if (recovering && token) { document.querySelectorAll("section.center, #panel").forEach(s => (s.hidden = true)); $("#newpass").hidden = false; return; }
    if (!token) return show("login");
    try {
      const [adm] = await api("/rest/v1/nxt_admins?select=email");
      if (!adm) return show("denied");
    } catch (e) { return show("login"); }
    show("panel");
    loadHoliday(); loadStats(); loadData().then(() => { loadWorks(); renderServiceEditors(); loadLangs(); loadFooter(); loadIntroForm(); });
  }
  start();
})();
