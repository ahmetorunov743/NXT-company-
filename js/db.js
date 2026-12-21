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
      window.NXT_CASES = rows.map(x => ({
        id: x.id,
        cat: x.cat,
        before: x.before_url || null,
        after: x.after_url || null,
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
      if (h.garland) document.documentElement.classList.add("holiday--garland");
      if (h.snow) document.documentElement.classList.add("holiday--snow");
    } catch (e) {}
  }

  window.NXT_READY = Promise.all([loadCases(), loadHoliday()]).then(() => {
    document.dispatchEvent(new Event("nxt-data"));
  });
  window.NXT_DB_HDR = hdr;
})();
