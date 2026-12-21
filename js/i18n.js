/* =========================================================
   NXT — настройки и все тексты (EN по умолчанию / RU)
   Версия: при каждом изменении сайта +0.0.1
   ========================================================= */
window.NXT = {
  version: "0.0.4",
  since: 2024,
  rating: "4.8",
  phone: "+971 55 820 8753",
  whatsapp: "971558208753",
  instagram: "nxt_company_uae",
};

window.NXT_TEXT = {
  en: {
    "nav.services": "Services",
    "nav.contact": "Contact",
    "brand.name": "NXT Fitout",
    "brand.sub": "Technical Services LLC",
    "tagline.1": "Every detail, finished to perfection.",
    "tagline.2": "Trusted across the UAE.",
    "stat.since": "Working since",
    "stat.services": "Core services",
    "stat.rating": "Google rating",
    "services.eyebrow": "What we do",
    "services.title": "Our services",
    "services.hint": "Hover a panel to turn it",
    "services.hintTouch": "Turn the dial — or tap a panel",
    "services.more": "Ask on WhatsApp",
    "dial.label": "Turn the panels",
    "footer.rights": "All rights reserved.",
  },
  ru: {
    "nav.services": "Услуги",
    "nav.contact": "Контакты",
    "brand.name": "NXT Fitout",
    "brand.sub": "Technical Services LLC",
    "tagline.1": "Каждая деталь — до совершенства.",
    "tagline.2": "Нам доверяют по всем Эмиратам.",
    "stat.since": "Работаем с",
    "stat.services": "Направлений",
    "stat.rating": "Рейтинг Google",
    "services.eyebrow": "Что мы делаем",
    "services.title": "Наши услуги",
    "services.hint": "Наведите на панель — она повернётся",
    "services.hintTouch": "Покрутите стрелку — или нажмите на панель",
    "services.more": "Спросить в WhatsApp",
    "dial.label": "Повернуть панели",
    "footer.rights": "Все права защищены.",
  },
};

/* Услуги: пока 6, новые добавляются сюда же.
   tone — цвет материала на лицевой стороне панели */
window.NXT_SERVICES = [
  {
    id: "fitout", tone: "fitout",
    title: { en: "Fit-out works", ru: "Фит-аут" },
    text: {
      en: "Turnkey interiors for villas, apartments and offices — from bare shell to handover.",
      ru: "Интерьеры под ключ для вилл, квартир и офисов — от голых стен до сдачи.",
    },
  },
  {
    id: "marble", tone: "marble",
    title: { en: "Marble restoration", ru: "Реставрация мрамора" },
    text: {
      en: "Cracks, chips and dull floors repaired, colour-matched and polished to a mirror gloss.",
      ru: "Трещины, сколы и тусклые полы — ремонт в цвет камня и полировка до зеркала.",
    },
  },
  {
    id: "stone", tone: "stone",
    title: { en: "Stone & porcelain", ru: "Камень и керамогранит" },
    text: {
      en: "Granite, quartzite, onyx and large-format slabs cleaned, repaired and polished.",
      ru: "Гранит, кварцит, оникс и крупноформат: очистка, ремонт и полировка.",
    },
  },
  {
    id: "joinery", tone: "wood",
    title: { en: "Joinery & veneer", ru: "Столярка и шпон" },
    text: {
      en: "Gaps closed, edges rebuilt and veneer restored so the grain looks untouched.",
      ru: "Закрываем зазоры, восстанавливаем кромки и шпон — текстура как новая.",
    },
  },
  {
    id: "ceilings", tone: "gypsum",
    title: { en: "Gypsum & ceilings", ru: "Гипс и потолки" },
    text: {
      en: "Partitions, false ceilings, bulkheads and cornices with clean, straight lines.",
      ru: "Перегородки, подвесные потолки, короба и карнизы — ровные чистые линии.",
    },
  },
  {
    id: "snagging", tone: "gold",
    title: { en: "Snagging & handover", ru: "Снаггинг и сдача" },
    text: {
      en: "Every defect found and fixed before handover — clean site, on schedule.",
      ru: "Находим и устраняем каждый дефект перед сдачей — чисто и в срок.",
    },
  },
];
