// i18n.js — trei limbi: română (implicită), english, русский.
// Fiecare ecran își ține propriile traduceri: tr({ ro:'', en:'', ru:'' }).
// Limba se ține minte pe dispozitie (localStorage); la schimbare, pagina curentă se reînvârtește singură.
const KEY = 'cfy-lang';
const IDS = ['ro', 'en', 'ru'];

export const LANGS = [
  { id: 'ro', label: 'Română' },
  { id: 'en', label: 'English' },
  { id: 'ru', label: 'Русский' },
];

function detect() {
  try { const s = localStorage.getItem(KEY); if (s && IDS.includes(s)) return s; } catch { /* fără storage */ }
  const n = (navigator.language || 'ro').slice(0, 2).toLowerCase();
  return IDS.includes(n) ? n : 'ro';
}

let lang = detect();
export const getLang = () => lang;

const LOCALES = { ro: 'ro-RO', en: 'en-GB', ru: 'ru-RU' };
export const locale = () => LOCALES[lang] || 'ro-RO';

// tr({ ro:'Bună', en:'Hello', ru:'Привет' }) → textul în limba curentă (cu trecere pe română).
// Dacă valoarea e funcție, se apelează (pentru texte cu interpolare).
export function tr(dict, ...args) {
  if (!dict) return '';
  let v = dict[lang];
  if (v == null) v = dict.ro;
  if (v == null) return '';
  return typeof v === 'function' ? v(...args) : v;
}

export function setLang(l) {
  if (!IDS.includes(l) || l === lang) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* fără storage */ }
  document.documentElement.lang = l;
  window.dispatchEvent(new CustomEvent('cloudify:lang', { detail: l }));
}

export function onLang(cb) {
  const h = (e) => cb(e && e.detail);
  window.addEventListener('cloudify:lang', h);
  return () => window.removeEventListener('cloudify:lang', h);
}

document.documentElement.lang = lang;

// Data în fusul orar al României, formatată în limba curentă (folosită de cronometre).
export function fmtDate(ts, opts = {}) {
  try {
    return new Intl.DateTimeFormat(locale(), { timeZone: 'Europe/Bucharest', ...opts }).format(ts);
  } catch { return ''; }
}
export const dateLong = (ts) => fmtDate(ts, { day: 'numeric', month: 'long', year: 'numeric' });
export const dateShort = (ts) => fmtDate(ts, { day: 'numeric', month: 'long' });
export const timeHM = (ts) => fmtDate(ts, { hour: '2-digit', minute: '2-digit', hour12: false });
