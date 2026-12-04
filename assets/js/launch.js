// launch.js — data lansării, ceas sincronizat cu serverul și tick pentru cronometre.
// Datele se pot schimba din <meta name="cloudify-launch-at"> / <meta name="cloudify-downloads-at"> (ISO, cu fus orar)
// sau, pe server, din LAUNCH_AT / DOWNLOADS_AT. Serverul rămâne sursa de adevăr (ora lui, nu a telefonului).
// Ora României în decembrie = UTC+2.

const meta = (n) => { const m = document.querySelector(`meta[name="${n}"]`); return (m && m.content && m.content.trim()) || ''; };
const parse = (s, d) => { const t = Date.parse(s); return Number.isFinite(t) ? t : Date.parse(d); };

export let LAUNCH_AT = parse(meta('cloudify-launch-at'), '2026-12-10T15:30:00+02:00');
export let DOWNLOADS_AT = parse(meta('cloudify-downloads-at'), '2026-12-11T15:30:00+02:00');
let offset = 0;           // ora serverului − ora dispozitivului (ms)

export const now = () => Date.now() + offset;
export const isLive = () => now() >= LAUNCH_AT;
export const downloadsOpen = () => now() >= DOWNLOADS_AT;

// Cere ora și datele de la server (o singură încercare scurtă; serverul poate fi în hibernare).
export async function syncClock(apiBase, ms = 3500) {
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), ms);
  try {
    const t0 = Date.now();
    const r = await fetch((apiBase || '') + '/api/launch', { signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) return false;
    const d = await r.json(); const t1 = Date.now();
    if (typeof d.now === 'number') offset = d.now - (t0 + (t1 - t0) / 2);
    if (typeof d.launch_at === 'number') LAUNCH_AT = d.launch_at;
    if (typeof d.downloads_at === 'number') DOWNLOADS_AT = d.downloads_at;
    return true;
  } catch { return false; } finally { clearTimeout(to); }
}

export function parts(target) {
  const ms = Math.max(0, target - now());
  const s = Math.floor(ms / 1000);
  return { ms, d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
export const pad = (n) => String(n).padStart(2, '0');
export const short = ({ d, h, m, s }) => `${d}z ${pad(h)}:${pad(m)}:${pad(s)}`;

const fmt = (t, o) => new Intl.DateTimeFormat('ro-RO', { timeZone: 'Europe/Bucharest', ...o }).format(t);
export const launchLabel = () => fmt(LAUNCH_AT, { day: 'numeric', month: 'long', year: 'numeric' }) + ', ora ' + fmt(LAUNCH_AT, { hour: '2-digit', minute: '2-digit', hour12: false });
export const downloadsLabel = () => fmt(DOWNLOADS_AT, { day: 'numeric', month: 'long', year: 'numeric' });
export const launchDay = () => fmt(LAUNCH_AT, { day: 'numeric', month: 'long' });
export const downloadsDay = () => fmt(DOWNLOADS_AT, { day: 'numeric', month: 'long' });
export const launchHour = () => fmt(LAUNCH_AT, { hour: '2-digit', minute: '2-digit', hour12: false });

// Un singur ceas pentru toată pagina. Cele două evenimente se declanșează automat, fără reîncărcare manuală.
const subs = new Set();
let timer = null, wasLive = null, wasOpen = null;
export function onTick(cb) {
  subs.add(cb);
  if (!timer) timer = setInterval(tick, 250);
  cb(snapshot());
  return () => { subs.delete(cb); if (!subs.size && timer) { clearInterval(timer); timer = null; } };
}
function snapshot() { return { live: isLive(), open: downloadsOpen(), launch: parts(LAUNCH_AT), downloads: parts(DOWNLOADS_AT) }; }
function tick() {
  const snap = snapshot();
  subs.forEach((cb) => { try { cb(snap); } catch { /* un abonat stricat nu oprește ceasul */ } });
  if (wasLive === false && snap.live) window.dispatchEvent(new CustomEvent('cloudify:live'));
  if (wasOpen === false && snap.open) window.dispatchEvent(new CustomEvent('cloudify:downloads-open'));
  wasLive = snap.live; wasOpen = snap.open;
}
wasLive = isLive(); wasOpen = downloadsOpen();
