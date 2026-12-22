/* Страница из админки: политика, условия и т.д. */
(function () {
  "use strict";
  let lang = "en";
  try { if (localStorage.getItem("nxt-lang") === "ru") lang = "ru"; } catch (e) {}
  const slug = new URLSearchParams(location.search).get("slug") || "";
  function show() {
    const p = (window.NXT_PAGES || []).find(x => x.slug === slug && x.published);
    const title = document.getElementById("pg-title"), body = document.getElementById("pg-body");
    if (!p) { title.textContent = lang === "ru" ? "Страница не найдена" : "Page not found"; return; }
    title.textContent = lang === "ru" ? (p.title_ru || p.title_en) : (p.title_en || p.title_ru);
    document.title = title.textContent + " — NXT Fitout";
    body.textContent = "";
    (lang === "ru" ? p.body_ru : p.body_en || p.body_ru).split(/\n\n+/).forEach(par => {
      const el = document.createElement("p"); el.textContent = par; body.appendChild(el);
    });
  }
  document.addEventListener("nxt-data", show);
  if (window.NXT_READY) window.NXT_READY.then(show);
})();
