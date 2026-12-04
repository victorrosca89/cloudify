// i18n.js — interfață disponibilă în limba română.
let lang = 'ro';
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
  // Selectorul multilingv a fost eliminat; limba interfeței rămâne româna.
  if (l === 'ro' || l === lang) return;
}

export function onLang(cb) {
  const h = (e) => cb(e && e.detail);
  window.addEventListener('cloudify:lang', h);
  return () => window.removeEventListener('cloudify:lang', h);
}

document.documentElement.lang = lang;

// Data în fusul orar UTC+2, formatată în limba română (folosită de cronometre).
export function fmtDate(ts, opts = {}) {
  try {
    return new Intl.DateTimeFormat(locale(), { timeZone: 'Etc/GMT-2', ...opts }).format(ts);
  } catch { return ''; }
}
export const dateLong = (ts) => fmtDate(ts, { day: 'numeric', month: 'long', year: 'numeric' });
export const dateShort = (ts) => fmtDate(ts, { day: 'numeric', month: 'long' });
export const timeHM = (ts) => fmtDate(ts, { hour: '2-digit', minute: '2-digit', hour12: false });
