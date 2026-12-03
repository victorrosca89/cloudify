// notify.js — notificări reale de la site (Notification API + service worker).
// Funcționează cât timp Cloudify e deschis într-un tab (chiar în fundal). Fără tab deschis ar fi nevoie de push de pe server.
import * as ui from './ui.js';

const DISMISS_KEY = 'cfy-notif-dismissed';
const SW_URL = new URL('../sw.js', import.meta.url).href;
const ICON = new URL('../img/logo.png', import.meta.url).href;

export const supported = () => 'Notification' in window;
export const permission = () => (supported() ? Notification.permission : 'denied');

export async function registerWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try { return await navigator.serviceWorker.register(SW_URL); } catch { return null; }
}

export async function enable() {
  if (!supported()) { ui.toast('Browserul tău nu suportă notificări.', 'err'); return 'denied'; }
  const p = await Notification.requestPermission();
  if (p === 'granted') { await registerWorker(); ui.toast('Notificările sunt active.', 'ok'); }
  else if (p === 'denied') ui.toast('Notificările sunt blocate în browser. Le poți permite din setările site-ului.', 'err');
  return p;
}

// Afișează o notificare de sistem. `onOpen(link)` se apelează la click când folosim varianta fără service worker.
export async function show({ title, body, link = '', tag = 'cloudify' }, onOpen) {
  if (permission() !== 'granted') return false;
  const opts = { body, tag, icon: ICON, badge: ICON, data: { link }, renotify: true };
  try {
    const reg = ('serviceWorker' in navigator) ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) { await reg.showNotification(title, opts); return true; }
  } catch { /* trecem la varianta simplă */ }
  try {
    const n = new Notification(title, opts);
    n.onclick = () => { window.focus(); if (onOpen && link) onOpen(link); n.close(); };
    return true;
  } catch { return false; }
}

// Cerere blândă de permisiune, o singură dată (se poate refuza definitiv).
export function maybePrompt() {
  if (!supported() || permission() !== 'default') return;
  try { if (localStorage.getItem(DISMISS_KEY)) return; } catch { /* fără storage */ }
  if (document.querySelector('.notif-banner')) return;
  const box = ui.el('div', { class: 'notif-banner', attrs: { role: 'dialog', 'aria-label': 'Notificări', 'data-testid': 'notif-banner' } });
  box.appendChild(ui.el('div', { class: 'by', style: 'display:flex;gap:.6rem;align-items:flex-start' }, [
    ui.icon('bell', { size: 22 }),
    ui.el('div', {}, [ui.el('strong', { text: 'Activezi notificările?' }), ui.el('div', { class: 'muted', style: 'font-size:.9rem', text: 'Te anunțăm când primești un mesaj sau când îți e descărcat un fișier.' })]),
  ]));
  const row = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;margin-top:.7rem;justify-content:flex-end' });
  row.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => { try { localStorage.setItem(DISMISS_KEY, '1'); } catch {} box.remove(); } }, [document.createTextNode('Nu acum')]));
  row.appendChild(ui.el('button', { class: 'btn btn-primary btn-sm', type: 'button', attrs: { 'data-testid': 'notif-enable' }, onclick: async () => { box.remove(); await enable(); } }, [document.createTextNode('Activează')]));
  box.appendChild(row);
  document.body.appendChild(box);
}
