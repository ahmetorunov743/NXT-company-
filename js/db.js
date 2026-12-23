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
      window.NXT_CASES = rows.map(x => ({
        id: x.id,
        cat: x.cat,
        before: ok(x.before_url),
        after: ok(x.after_url),
        work: ok(x.work_photo_url),
        title: { en: x.title_en || "", ru: x.title_ru || x.title_en || "" },
        text: { en: x.text_en || "", ru: x.text_ru || x.text_en || "" },
      }));
    } catch (e) { /* остаёмся на данных из cases.js */ }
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
    } catch (e) {}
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
    } catch (e) {}
  }

  /* Страницы (политика, условия) из админки */
  async function loadPages() {
    try {
      const r = await fetch(DB.url + "/rest/v1/nxt_pages?select=*", { headers: hdr() });
      if (!r.ok) return;
      window.NXT_PAGES = await r.json();
    } catch (e) {}
  }

  window.NXT_READY = Promise.all([loadCases(), loadHoliday(), loadSettings(), loadPages()]).then(() => {
    document.dispatchEvent(new Event("nxt-data"));
  });
  window.NXT_DB_HDR = hdr;
})();
