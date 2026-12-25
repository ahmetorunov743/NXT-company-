/* Галерея всех работ: поиск, фильтр по разделам, окно «до / после» */
(function () {
  "use strict";
  const C = window.NXT, TXT = window.NXT_TEXT;
  const real = () => (window.NXT_CASES || []).filter(c => !c.slot);   // без заглушек
  let CASES = real();
  let lang = "en";
  try { if (localStorage.getItem("nxt-lang") === "ru") lang = "ru"; } catch (e) {}
  const t = k => (TXT[lang] && TXT[lang][k]) || TXT.en[k] || k;
  const L = o => (o && (o[lang] || o.en)) || "";
  const CATS = {
    marble:  { en: "Marble", ru: "Мрамор" },
    parquet: { en: "Parquet", ru: "Паркет" },
    tile:    { en: "Tiles", ru: "Плитка" },
    fitout:  { en: "Fit-out", ru: "Фит-аут" },
  };
  const q = document.getElementById("q");
  const chips = document.getElementById("chips");
  const grid = document.getElementById("grid");
  let cat = "";

  function applyStatic() {
    document.documentElement.lang = lang;
    document.title = (lang === "ru" ? "Все работы" : "All works") + " — NXT Fitout";
    document.querySelectorAll("[data-t]").forEach(el => { el.textContent = t(el.dataset.t); });
    q.placeholder = lang === "ru" ? "Поиск: мрамор, паркет, фитаут…" : "Search: marble, parquet, fit-out…";
    document.querySelectorAll(".js-wa").forEach(a => (a.href = "https://wa.me/" + C.whatsapp));
  }

  function renderChips() {
    const all = [["", lang === "ru" ? "Все" : "All"]].concat(Object.keys(CATS).map(k => [k, CATS[k][lang]]));
    chips.textContent = "";
    all.forEach(([k, label]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gal__chip" + (k === cat ? " is-on" : "");
      b.textContent = label;
      b.addEventListener("click", () => { cat = k; renderChips(); render(); });
      chips.appendChild(b);
    });
  }

  function matches(c, needle) {
    if (cat && c.cat !== cat) return false;
    if (!needle) return true;
    const hay = [L(c.title), L(c.text), CATS[c.cat] ? CATS[c.cat][lang] : ""].join(" ").toLowerCase();
    return needle.split(/\s+/).every(w => hay.includes(w));
  }

  function render() {
    const needle = q.value.trim().toLowerCase();
    const list = CASES.filter(c => matches(c, needle));
    grid.textContent = "";
    list.forEach(c => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gal__card";
      b.innerHTML = `
        <span class="gal__ph">${c.work || c.after ? `<img src="${c.work || c.after}" alt="">` : `<em>${lang === "ru" ? "Фото скоро появится" : "Photo coming soon"}</em>`}</span>
        <span class="gal__cat"></span>
        <span class="gal__name"></span>`;
      b.querySelector(".gal__cat").textContent = CATS[c.cat] ? CATS[c.cat][lang] : c.cat;
      b.querySelector(".gal__name").textContent = L(c.title);
      b.addEventListener("click", () => open(c));
      grid.appendChild(b);
    });
    document.getElementById("count").textContent = (lang === "ru" ? "Найдено: " : "Found: ") + list.length;
    document.getElementById("empty").hidden = list.length > 0;
    document.getElementById("empty").textContent = lang === "ru" ? "Ничего не нашли. Попробуйте другое слово или напишите нам в WhatsApp." : "Nothing found. Try another word or message us on WhatsApp.";
  }

  function fill(el, src) { el.innerHTML = src ? `<img src="${src}" alt="">` : `<em>${lang === "ru" ? "Фото скоро появится" : "Photo coming soon"}</em>`; }
  function open(c) {
    fill(document.getElementById("lb-b"), c.before);
    fill(document.getElementById("lb-a"), c.work || c.after);
    document.getElementById("lb-title").textContent = L(c.title);
    document.getElementById("lb-text").textContent = L(c.text);
    document.getElementById("lb").hidden = false;
  }
  function close() { document.getElementById("lb").hidden = true; }
  document.getElementById("lb-x").addEventListener("click", close);
  document.getElementById("lb").addEventListener("click", e => { if (e.target.id === "lb") close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });

  q.addEventListener("input", render);
  applyStatic(); renderChips(); render();
  document.addEventListener("nxt-data", () => { CASES = real(); render(); });
})();
