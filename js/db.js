/* =========================================================
   База данных NXT (Supabase): работы, праздники, фото.
   Публичный ключ безопасен для сайта: права задаются в базе (RLS).
   ========================================================= */
window.NXT_DB = {
  url: "https://wcihwbgmrfdvwnjlvyal.supabase.co",
  key: "sb_publishable_hmBCvAd_uxo9x_ltkmi-0w_ab178_rG",
};

(function () {
  "use strict";
  const DB = window.NXT_DB;
  const hdr = (token) => ({
    apikey: DB.key,
    Authorization: "Bearer " + (token || DB.key),
  });

  /* Загрузка работ с сайта; если база недоступна — остаются работы из cases.js */
  async function loadCases() {
    try {
      const r = await fetch(DB.url + "/rest/v1/nxt_cases?select=*&order=sort.asc,created_at.desc", { headers: hdr() });
      if (!r.ok) return;
      const rows = await r.json();
      // фото берём только из нашего хранилища: защита, если в базе окажется чужой адрес
      const ok = u => (u && u.startsWith(DB.url + "/storage/v1/object/public/cases/") && !/["'<>\s]/.test(u)) ? u : null;
      const ids = new Set(rows.map(x => x.id));
      window.NXT_CASES = rows.map(x => ({
        id: x.id,
        kind: window.NXT_KIND ? window.NXT_KIND(x) : x.kind,
        cat: x.cat,
        before: ok(x.before_url),
        after: ok(x.after_url),
        work: ok(x.work_photo_url),
        title: { en: x.title_en || x.title_ru || "", ru: x.title_ru || x.title_en || "" },
        text: { en: x.text_en || x.text_ru || "", ru: x.text_ru || x.text_en || "" },
      })).concat((window.NXT_SLOTS || []).filter(c => !ids.has(c.id)));   // незаменённые заглушки — в конце
    } catch (e) { /* остаёмся на заглушках из cases.js */ }
  }

  /* Праздничный режим */
  async function loadHoliday() {
    try {
      const r = await fetch(DB.url + "/rest/v1/nxt_holiday?id=eq.1&select=*", { headers: hdr() });
      if (!r.ok) return;
      const [h] = await r.json();
      if (!h || !h.active) return;
      document.documentElement.classList.add("holiday");
      // гирлянда включается из админки и сама выключается после 14 января 2027
      const until = new Date("2027-01-15T00:00:00");
      if (h.garland && new Date() < until) document.documentElement.classList.add("holiday--garland");
      if (h.snow && new Date() < until) document.documentElement.classList.add("holiday--snow");
    } catch (e) {}
  }

  /* Блоки из админки: шапка, главный экран, услуги */
  function applyBlocks(cfg) {
    const st = document.documentElement.style;
    const hd = cfg.header || {}, hr = cfg.hero || {}, sv = cfg.services || {};
    if (!window.NXT_TEXT) window.NXT_TEXT = { en: {}, ru: {} };
    // переводы, которые сделала админка (ключ → текст), подкладываем в словарь языка
    Object.entries(cfg.tr || {}).forEach(([lg, dict]) => {
      if (!window.NXT_TEXT[lg]) window.NXT_TEXT[lg] = {};
      Object.entries(dict || {}).forEach(([k, v]) => { if (v) window.NXT_TEXT[lg][k] = v; });
    });
    // настройки приходят из сети уже после загрузки страницы, поэтому DOMContentLoaded мог пройти
    const onReady = fn => { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); };
    if (hd.menu_services) { if (hd.menu_services.ru) window.NXT_TEXT.ru["nav.services"] = hd.menu_services.ru; if (hd.menu_services.en) window.NXT_TEXT.en["nav.services"] = hd.menu_services.en; }
    if (hd.menu_contact) { if (hd.menu_contact.ru) window.NXT_TEXT.ru["nav.contact"] = hd.menu_contact.ru; if (hd.menu_contact.en) window.NXT_TEXT.en["nav.contact"] = hd.menu_contact.en; }
    if (hd.logo) document.querySelectorAll(".header__logo img").forEach(i => (i.src = hd.logo));
    if (hr.size) st.setProperty("--hero-size", hr.size + "vw");
    if (hr.bar_w) st.setProperty("--bar-w", hr.bar_w + "%");
    if (hr.bar_h) st.setProperty("--bar-h", hr.bar_h + "px");
    if (hr.bar_color) st.setProperty("--bar-c", hr.bar_color);
    if (hr.bar_fade) st.setProperty("--bar-mask", "linear-gradient(90deg, #000 55%, transparent)");
    // главный блок: фон, цвета, строки текста
    if (hr.title_ru || hr.title_en) {
      window.NXT_TEXT.ru["brand.name"] = hr.title_ru || window.NXT_TEXT.ru["brand.name"];
      window.NXT_TEXT.en["brand.name"] = hr.title_en || window.NXT_TEXT.en["brand.name"];
    }
    if (hr.sub_ru || hr.sub_en) {
      window.NXT_TEXT.ru["brand.sub"] = hr.sub_ru || window.NXT_TEXT.ru["brand.sub"];
      window.NXT_TEXT.en["brand.sub"] = hr.sub_en || window.NXT_TEXT.en["brand.sub"];
    }
    [["hero.small", hr.small_ru, hr.small_en], ["services.title", sv.title_ru, sv.title_en]].forEach(([k, ru, en]) => {
      if (ru) window.NXT_TEXT.ru[k] = ru;
      if (en) window.NXT_TEXT.en[k] = en;
    });
    // языки: переключатель показывает только включённые и уже переведённые (ru, en)
    // фон блоков «Сделанные работы» и «До и после»: светлый по умолчанию, тёмный из админки
    const applyTheme = () => {
      const sec = cfg.sections || {};
      const w = document.querySelector("#works"), b = document.querySelector("#before-after");
      if (w) w.classList.toggle("theme-dark", sec.works === "dark");
      if (b) b.classList.toggle("theme-dark", sec.ba === "dark");
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", applyTheme); else applyTheme();
    // языки из админки: только одобренные; по умолчанию English
    const APPROVED = { ru: "RU", en: "EN", ar: "AR", hi: "HI", it: "IT", de: "DE", tr: "TR" };
    const enabled = (cfg.langs || ["ru", "en"]).filter(l => APPROVED[l]);
    window.NXT_LANGS = enabled;
    // подвал: контакты из админки (несколько телефонов, WhatsApp, Instagram, e-mail)
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const ft = cfg.footer;
    const renderFooter = () => {
      const nav = document.querySelector(".footer__contacts");
      if (!nav) return;
      const items = [];
      // если в админке WhatsApp / Instagram пусты — берём значения по умолчанию, кнопки не пропадают
      const wa = (ft.whatsapp && ft.whatsapp.length) ? ft.whatsapp : [String(window.NXT.whatsapp || "")];
      const ig = (ft.instagram && ft.instagram.length) ? ft.instagram : [String(window.NXT.instagram || "")];
      (ft.phones || []).forEach(p => items.push(`<a class="js-track" data-custom="1" data-kind="call" href="tel:+${esc(p.replace(/\D/g, ""))}">${esc(p)}</a>`));
      wa.filter(Boolean).forEach(n => items.push(`<a class="js-track" data-custom="1" data-kind="whatsapp" href="https://wa.me/${esc(n.replace(/\D/g, ""))}" target="_blank" rel="noopener">WhatsApp</a>`));
      ig.filter(Boolean).forEach(h => { const u = h.replace(/^@/, ""); items.push(`<a class="js-track" data-custom="1" data-kind="instagram" href="https://instagram.com/${encodeURIComponent(u)}" target="_blank" rel="noopener">Instagram</a>`); });
      (ft.emails || []).forEach(m => items.push(`<a class="js-track" data-custom="1" data-kind="email" href="mailto:${encodeURI(m)}">${esc(m)}</a>`));
      if (ft.gmail) items.push(`<a class="js-track" data-custom="1" data-kind="gmail" href="https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(ft.gmail)}" target="_blank" rel="noopener">Gmail</a>`);
      (ft.links || []).forEach(l => { if (/^https?:\/\//.test(l.url)) items.push(`<a class="js-track" data-custom="1" data-kind="link" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`); });
      if (items.length) nav.innerHTML = items.join("");
    };
    if (ft) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", renderFooter); else renderFooter(); }
    onReady(() => {
      const bar = document.querySelector(".lang");
      const en = document.querySelector('.lang__btn[data-lang="en"]');
      document.querySelectorAll(".lang__btn").forEach(b => { b.hidden = !enabled.includes(b.dataset.lang); });
      if (bar && en) enabled.filter(l => !document.querySelector('.lang__btn[data-lang="' + l + '"]')).forEach(l => {
        const b = en.cloneNode(true); b.dataset.lang = l; b.textContent = APPROVED[l]; b.hidden = false; b.setAttribute("aria-pressed", "false");
        bar.appendChild(b);
      });
    });
    if (hr.text_color) st.setProperty("--hero-text", hr.text_color);
    if (hr.bg_color) st.setProperty("--hero-bg", hr.bg_color);
    const heroBg = () => {
      const hero = document.querySelector(".hero");
      if (!hero) return;
      if (hr.text_color) hero.style.color = hr.text_color;
      if (hr.bg_type === "color" || (hr.bg_type && hr.bg_type !== "marble" && !hr.bg_url)) {
        document.documentElement.classList.add("hero-custom");
        hero.style.background = hr.bg_color || "#0b0305";
      } else if ((hr.bg_type === "image" || hr.bg_type === "video") && hr.bg_url && /^https:\/\/[^"'<> ]+$/.test(hr.bg_url)) {
        document.documentElement.classList.add("hero-custom");
        let el;
        if (hr.bg_type === "video") {
          el = document.createElement("video"); el.src = hr.bg_url; el.autoplay = true; el.muted = true; el.loop = true; el.playsInline = true;
        } else {
          el = document.createElement("img"); el.src = hr.bg_url; el.alt = "";
        }
        el.className = "hero__media";
        hero.insertBefore(el, hero.firstChild);
      }
    };
    onReady(heroBg);
  }

  /* Внешний вид из админки: размеры карточек, цвет, что показывать */
  async function loadSettings() {
    try {
      const r = await fetch(DB.url + "/rest/v1/nxt_settings?id=eq.1&select=*", { headers: hdr() });
      if (!r.ok) return;
      const [s] = await r.json();
      if (!s) return;
      window.NXT_SETTINGS = s;
      const cfg = s.data || {};
      window.NXT_CFG = cfg;
      applyBlocks(cfg);
      // версия, контакты, подвал — из админки
      const ver = cfg.version;
      if (ver) window.NXT.version = ver;
      if (cfg.phone) window.NXT.phone = cfg.phone;
      if (cfg.whatsapp) window.NXT.whatsapp = cfg.whatsapp;
      if (cfg.instagram) window.NXT.instagram = cfg.instagram;
      const root = document.documentElement.style;
      root.setProperty("--card-w", s.card_width + "px");
      root.setProperty("--card-gap", s.card_gap + "px");
      root.setProperty("--accent", s.accent);
      if (!s.show_before_after) document.documentElement.classList.add("no-ba");
      if (!s.show_gallery) document.documentElement.classList.add("no-gallery");
    } catch (e) { console.warn("settings", e && e.message); }
  }

  /* Страницы (политика, условия) из админки */
  async function loadPages() {
    try {
      const r = await fetch(DB.url + "/rest/v1/nxt_pages?select=*", { headers: hdr() });
      if (!r.ok) return;
      window.NXT_PAGES = await r.json();
    } catch (e) {}
  }

  window.NXT_READY = Promise.all([loadCases(), loadHoliday(), (window.NXT_SETTINGS_READY = loadSettings()), loadPages()]).then(() => {
    const off = (window.NXT_CFG && window.NXT_CFG.slots_off) || [];   // заглушки, удалённые в админке
    if (window.NXT_CASES) window.NXT_CASES = window.NXT_CASES.filter(c => !(c.slot && off.includes(c.id)));
    document.dispatchEvent(new Event("nxt-data"));
  });
  window.NXT_DB_HDR = hdr;
})();
