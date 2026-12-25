/* =========================================================
   ЗАГЛУШКИ для «Сделанных работ» (kind: work) и «До и после» (kind: ba).
   Видны на сайте и в админке, пока владелец их не заменит: «Изменить» в админке
   сохраняет в базу запись с тем же id, и она встаёт на место заглушки.
   Удалённые в админке заглушки перечислены в nxt_settings.data.slots_off.
   cat: marble | parquet | tile | fitout
   ========================================================= */
(function () {
  const TEXT = { en: "Photos and details are coming soon.", ru: "Фото и описание скоро появятся." };
  const slot = (kind, n, cat, en, ru) => ({
    id: "00000000-0000-4000-8000-" + (kind === "work" ? "1" : "2") + String(n).padStart(11, "0"),
    slot: true, kind, cat, before: null, after: null, work: null,
    title: { en, ru }, text: TEXT,
  });
  window.NXT_SLOTS = [
    slot("work", 1, "marble", "Marble floor", "Мраморный пол"),
    slot("work", 2, "fitout", "Villa interior", "Интерьер виллы"),
    slot("work", 3, "parquet", "Oak parquet", "Дубовый паркет"),
    slot("work", 4, "marble", "Marble countertop", "Мраморная столешница"),
    slot("work", 5, "tile", "Bathroom tiles", "Плитка в ванной"),
    slot("work", 6, "fitout", "Apartment fit-out", "Фит-аут квартиры"),
    slot("ba", 1, "marble", "Marble crack repair", "Ремонт трещины в мраморе"),
    slot("ba", 2, "marble", "Stone polishing", "Полировка камня"),
    slot("ba", 3, "parquet", "Parquet gap closing", "Закрытие щелей в паркете"),
    slot("ba", 4, "tile", "Tile levelling", "Выравнивание плитки"),
    slot("ba", 5, "tile", "Tile re-grouting", "Перешовка плитки"),
    slot("ba", 6, "parquet", "Herringbone repair", "Ремонт паркета «ёлочка»"),
  ];
  window.NXT_CASES = window.NXT_SLOTS.slice();
  /* К какому блоку относится запись базы (у старых записей kind пустой) */
  window.NXT_KIND = r => r.kind || (r.before_url ? "ba" : "work");
})();
