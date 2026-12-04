// main.js — pornire, router pe hash, shell-ul aplicației.
import * as ui from './ui.js';
import * as notify from './notify.js';
import * as api from './api.js';
import * as auth from './auth.js';
import { forget, put } from './live.js';
import * as L from './launch.js';
import { tr, getLang, setLang, onLang, LANGS } from './i18n.js';
import { dateLong, dateShort, timeHM } from './i18n.js';

// View-urile se încarcă doar când e nevoie (pornire mai rapidă)
const lazy = (f) => (...a) => import('./views/' + f + '.js').then(m => m.render(...a));
const vPresentation = lazy('presentation');
const vConnect = lazy('connect');
const vHome = lazy('home');
const vExplore = lazy('explore');
const vCode = lazy('code');
const vShare = lazy('share');
const vUpload = lazy('upload');
const vMyFiles = lazy('myfiles');
const vProfile = lazy('profile');
const vMe = lazy('me');
const vNotifications = lazy('notifications');
const vNotFound = lazy('notfound');
const vAdmin = lazy('admin');
const vAbout = lazy('about');
const vPublished = lazy('published');
const vMessages = lazy('messages');
const vSuspended = lazy('suspended');
const vWaiting = lazy('waiting');
const vDownload = lazy('download');
const vGroups = lazy('groups');

/* ---------- textele shell-ului (ro / en / ru) ---------- */
const T = {
  searchPh: { ro: 'Caută fișiere, @user…', en: 'Search files, @user…', ru: 'Искать файлы, @user…' },
  dlApp: { ro: 'Descarcă aplicația', en: 'Get the app', ru: 'Скачать приложение' },
  codeDl: { ro: 'Cod', en: 'Code', ru: 'Код' },
  publish: { ro: 'Publică', en: 'Publish', ru: 'Опубликовать' },
  more: { ro: 'Mai multe', en: 'More', ru: 'Ещё' },
  groups: { ro: 'Grupuri', en: 'Groups', ru: 'Группы' },
  about: { ro: 'Despre', en: 'About', ru: 'О проекте' },
  adminPanel: { ro: 'Panou admin', en: 'Admin panel', ru: 'Админ-панель' },
  signin: { ro: 'Conectează-te', en: 'Sign in', ru: 'Войти' },
  adminAccess: { ro: 'Acces administratori', en: 'Admin access', ru: 'Доступ админам' },
  signout: { ro: 'Deconectare', en: 'Sign out', ru: 'Выйти' },
  myProfile: { ro: 'Profilul meu', en: 'My profile', ru: 'Мой профиль' },
  myFiles: { ro: 'Fișierele mele', en: 'My files', ru: 'Мои файлы' },
  myMsgs: { ro: 'Mesaje', en: 'Messages', ru: 'Сообщения' },
  myNotifs: { ro: 'Notificări', en: 'Notifications', ru: 'Уведомления' },
  explore: { ro: 'Explorează', en: 'Explore', ru: 'Обзор' },
  upload: { ro: 'Încarcă', en: 'Upload', ru: 'Загрузить' },
  codeWith: { ro: 'Descarcă cu cod', en: 'Download with code', ru: 'Скачать по коду' },
  home: { ro: 'Acasă', en: 'Home', ru: 'Главная' },
  createdBy: { ro: 'creat de Roșca Victor', en: 'created by Roșca Victor', ru: 'создан Виктором Рошкой' },
  launchStaff: { ro: 'Cloudify e live! Modul test s-a încheiat.', en: 'Cloudify is live! The test phase is over.', ru: 'Cloudify запущен! Тестовый режим окончен.' },
  launchGo: { ro: 'Cloudify e live! Se deschide aplicația…', en: 'Cloudify is live! Opening the app…', ru: 'Cloudify запущен! Открываем приложение…' },
  profileErr: { ro: 'Nu am putut încărca profilul.', en: 'Could not load your profile.', ru: 'Не удалось загрузить профиль.' },
};

const state = {
  user: null,
  uid: null,              // uid-ul Firebase pentru care am încărcat profilul
  intended: null,
  pendingCode: null,      // {share_id, auto?, fromLink?} în memorie (ShareID între pagini); PIN-ul niciodată în storage/URL
  suspended: false,       // cont blocat: vede doar pagina de suspendare
  prelaunchDenied: false, // conectat, dar nu e admin: până la lansare vede doar pagina de așteptare
  msgUnread: 0,
  published: null,        // fișierele tocmai publicate (pagina #/published)
  share: null,            // {share_id, pin, info} — fișierul deschis (pagina #/share); doar în memorie
  searchQ: '',
  unread: 0,
  online: null,
};
const isAdminPage = document.documentElement.dataset.page === 'admin';
// Pe pagina de admin, linkurile către restul aplicației trebuie să ducă la index.html
const isDownloadPage = document.documentElement.dataset.page === 'download';
const isSub = isAdminPage || isDownloadPage;       // pagini separate de index.html: linkurile spre aplicație au prefix
const PRE = isAdminPage ? '../' : (isDownloadPage ? './' : '');
const ROOT = isAdminPage ? '../' : './';          // pagina de admin e în /admin/ (fără .html în adresă)
const ADMIN_URL = isAdminPage ? './' : 'admin/';
const DOWNLOAD_URL = isAdminPage ? '../download.html' : 'download.html';
// Buton „Descarcă aplicația” (pe ecrane mici rămâne doar iconița; pe telefon e și în meniu)
const downloadNavBtn = () => ui.el('a', { class: 'btn btn-sm nav-dl', attrs: { href: DOWNLOAD_URL, 'data-testid': 'nav-download', 'aria-label': tr(T.dlApp), title: tr(T.dlApp) } }, [ui.icon('download', { size: 16 }), ui.el('span', { class: 'lbl', text: tr(T.dlApp) })]);
const H = (h) => PRE + h;
const isStaff = () => !!(state.user && ctx.can('view_all'));
// Până la lansare, aplicația e încuiată pentru oricine nu e admin (serverul aplică aceeași regulă)
const isLocked = () => !isAdminPage && !isDownloadPage && !L.isLive() && !isStaff();

/* ---------- context pentru views ---------- */
const ctx = {
  isAdminPage,
  isDownloadPage,
  downloadUrl: DOWNLOAD_URL,
  get prelaunchDenied() { return state.prelaunchDenied; },
  get user() { return state.user; },
  get permissions() { return (state.user && state.user.permissions) || []; },
  can(perm) { const p = this.permissions; return p.includes('*') || p.includes(perm); },
  navigate(hash) { go(hash); },
  openLink(link) { openLink(link); },
  setUnread(n) { setUnread(n); },
  getPendingCode() { return state.pendingCode; },
  setPendingCode(c) { state.pendingCode = c; },
  clearPendingCode() { state.pendingCode = null; },
  refreshMessagesBadge() { api.ping().then(r => { if (r && typeof r.messages_unread === 'number') setMsgUnread(r.messages_unread); }).catch(() => {}); },
  getPublished() { return state.published; },
  setPublished(x) { state.published = x; },
  clearPublished() { state.published = null; },
  getShare() { return state.share; },
  setShare(x) { state.share = x; },
  clearShare() { state.share = null; },
  getSearchQ() { return state.searchQ; },
  getOnline() { return state.online; },
  reloadUser() { return api.me().then(u => { state.user = u; rebuildNav(); return u; }); },
  signOut() { return auth.signOutUser().then(() => { forget(''); stopHeartbeat(); state.suspended = false; state.prelaunchDenied = false; state.user = null; state.uid = null; state.intended = null; state.share = null; state.pendingCode = null; rebuildNav(); if (isSub) route(); else go('#/'); }); },
};

/* ---------- link de partajare: .../shrid=123456789 ---------- */
// 404.html mută /shrid=CODE în #/code?shrid=CODE; acceptăm și ?shrid= și #shrid=.
function captureShareLink() {
  if (isSub) return;
  const m = (location.search + ' ' + location.hash).match(/shrid=(\d{9})/);
  if (!m) return;
  state.pendingCode = { share_id: m[1], fromLink: true, auto: true };
  history.replaceState(null, '', location.pathname + '#/code');   // scoatem codul din bara de adrese
}

/* ---------- pornire ---------- */
// Nicio așteptare de rețea nu mai poate lăsa pagina goală: interfața apare imediat, iar fiecare pas are limită de timp.
const withTimeout = (p, ms) => Promise.race([Promise.resolve(p), new Promise((r) => setTimeout(() => r(undefined), ms))]);
let booted = false;

// Ecran de eroare vizibil (stiluri inline, merge chiar dacă CSS-ul nu s-a încărcat)
function fatal(e) {
  console.error(e);
  const app = document.getElementById('app'); if (!app) return;
  app.dataset.mode = 'fatal';
  const dark = document.body.classList.contains('dark');
  app.innerHTML = '';
  const box = document.createElement('div');
  box.style.cssText = 'min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:1.5rem;text-align:center;font-family:system-ui,sans-serif;background:' + (dark ? '#111' : '#F3EEE3') + ';color:' + (dark ? '#F3EEE3' : '#111');
  box.innerHTML = '<div style="max-width:420px"><div style="font-size:1.6rem;font-weight:800;font-family:Georgia,serif;margin-bottom:.5rem">Ceva nu a mers</div><p style="opacity:.75;margin:0 0 1rem">Pagina nu s-a putut încărca (serverul poate fi în pornire). Încearcă din nou în câteva secunde.</p></div>';
  const b = document.createElement('button');
  b.textContent = 'Reîncarcă pagina';
  b.style.cssText = 'font:inherit;font-weight:800;padding:.7rem 1.2rem;border:2px solid currentColor;border-radius:4px;background:#D9541E;color:#111;cursor:pointer;box-shadow:3px 3px 0 currentColor';
  b.onclick = () => location.reload();
  box.firstChild.appendChild(b);
  app.appendChild(box);
}
window.addEventListener('error', (ev) => { if (!booted) fatal(ev.error || ev.message); });
window.addEventListener('unhandledrejection', (ev) => { if (!booted) fatal(ev.reason); });

function showBootLoading() {
  const main = document.getElementById('view'); if (!main) return;
  clear(main);
  main.appendChild(el('div', { class: 'boot-loading' }, [ui.spinner(28), el('div', { text: tr({ ro: 'Se încarcă…', en: 'Loading…', ru: 'Загрузка…' }) }), el('small', { text: tr({ ro: 'Dacă serverul tocmai se trezește, poate dura puțin.', en: 'If the server is just waking up, this may take a moment.', ru: 'Если сервер только просыпается, это может занять немного времени.' }) })]));
}

async function boot() {
  api.setUnauthorizedHandler(onUnauthorized);
  api.setSuspendedHandler(onSuspended);
  api.setPrelaunchHandler(() => { state.prelaunchDenied = true; });
  window.addEventListener('cloudify:live', onLaunch);
  onLang(() => { rebuildNav(); route(); });
  const clockReq = L.syncClock(api.API_BASE);
  captureShareLink();
  buildShell();                                  // interfața se vede imediat, fără să aștepte rețeaua
  showBootLoading();
  // Config Firebase (public) ținut în cache: pornim instant, iar serverul (care poate fi în hibernare) nu mai blochează pagina.
  let cfg = null;
  try { cfg = JSON.parse(localStorage.getItem('cfy-fbcfg') || 'null'); } catch { cfg = null; }
  const cfgReq = api.getConfig().then(c => { try { localStorage.setItem('cfy-fbcfg', JSON.stringify(c)); } catch {} return c; }).catch(() => null);
  if (!cfg) cfg = await withTimeout(cfgReq, 12000) || null;
  try { await withTimeout(auth.initApp(cfg), 15000); } catch (e) { console.error(e); }
  await clockReq;                                // ora serverului, ca să nu depindem de ceasul dispozitivului
  await auth.whenReady();                        // așteptăm restaurarea sesiunii ÎNAINTE să cerem ceva de la server
  const fbUser = auth.getCurrentUser();
  if (fbUser) { state.uid = fbUser.uid; await withTimeout(loadUser(), 50000); }
  rebuildNav();
  auth.onAuth(onAuthChange);
  window.addEventListener('hashchange', route);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'cloudify-open' && e.data.link) openLink(e.data.link); });
  if (state.user) startHeartbeat();
  await route();
  booted = true;
  // în pauză, descărcăm din timp ecranele folosite des: navigarea devine instantanee
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200));
  idle(() => ['home', 'explore', 'myfiles', 'upload', 'messages', 'notifications', 'code', 'groups'].forEach(v => import('./views/' + v + '.js').catch(() => {})));
}

async function loadUser() {
  state.suspended = false; state.prelaunchDenied = false;
  try {
    await api.session();
    // profilul și lista de fișiere pentru Acasă se cer în paralel (nu una după alta)
    const warm = api.listFiles(20).then(d => { put('files:20', d); api.warmCovers(d.files); }).catch(() => {});
    state.user = await api.me();
    warm.catch(() => {});
    return true;
  } catch (e) {
    state.user = null;
    if (e && e.message === 'SUSPENDED') { onSuspended(); return false; }
    if (e && e.message === 'PRELAUNCH') { state.prelaunchDenied = true; return false; }
    if (e && e.status && e.status !== 401) ui.toast(tr(T.profileErr), 'err');
    return false;
  }
}

// Cont blocat: din platformă nu se mai vede nimic (nici meniu, nici subsol), doar ecranul BLOCAT + deconectare
function enterLock() {
  const app = document.getElementById('app'); if (!app || app.dataset.mode === 'lock') return;
  closeAnyMenu(); toggleMobileNav(false);
  const mn = document.querySelector('.mobile-nav'); if (mn) mn.remove();
  const app2 = document.getElementById('app');
  clear(app2); app2.dataset.mode = 'lock';
}
function leaveLock() {
  const app = document.getElementById('app'); if (!app) return;
  if (app.dataset.mode === 'lock' || app.dataset.mode === 'fatal') { delete app.dataset.mode; buildShell(); }
}
// La ora lansării totul se schimbă singur. Adminii nu pierd ce lucrau; ceilalți primesc aplicația proaspătă.
function onLaunch() {
  if (isStaff() || isAdminPage || isDownloadPage) { rebuildNav(); ui.toast(tr(T.launchStaff), 'info', 7000); return; }
  ui.toast(tr(T.launchGo), 'info', 5000);
  setTimeout(() => location.reload(), 1600);
}
function onSuspended() {
  if (state.suspended) return;
  state.suspended = true; stopHeartbeat();
  rebuildNav(); route();
}

// expired = true doar când serverul a respins și un token proaspăt. Fără sesiune (false) NU te scoate din cont.
function onUnauthorized(expired) {
  if (!isAdminPage) state.intended = location.hash.slice(1) || null;
  state.user = null; state.uid = null;
  stopHeartbeat();
  if (expired) auth.signOutUser().catch(() => {});
  rebuildNav();
  if (isSub) route();
  else if (getHashName() !== 'connect') go('#/connect');
}

async function onAuthChange(fbUser) {
  const uid = fbUser ? fbUser.uid : null;
  if (uid === state.uid && (uid === null || state.user)) return;     // nimic nou
  state.uid = uid;
  if (!fbUser) { forget(''); stopHeartbeat(); state.user = null; state.suspended = false; rebuildNav(); route(); return; }
  if (!(await loadUser())) { if (state.prelaunchDenied) { rebuildNav(); go('#/'); } return; }
  rebuildNav();
  startHeartbeat();
  setTimeout(() => { if (notify.permission() === 'granted') notify.registerWorker(); else notify.maybePrompt(); }, 4000);
  if (isSub) { route(); return; }
  if (state.pendingCode) { go('#/code'); return; }
  if (state.intended) { const h = '#' + state.intended.replace(/^#/, ''); state.intended = null; go(h); return; }
  if (['', 'connect'].includes(getHashName())) go('#/home'); else route();
}

/* ---------- ping live + notificări ---------- */
// Conversația deschisă acum pe ecran (doar dacă tab-ul e vizibil): despre ea nu mai arătăm notificări
function openConversation() {
  if (isSub || document.hidden) return null;
  const { name, param } = parseHash();
  if (name !== 'messages' || !param) return null;
  try { return decodeURIComponent(param); } catch { return param; }
}
let hbTimer = null;
function startHeartbeat() {
  stopHeartbeat();
  const tick = async () => {
    if (!state.user || state.suspended) return;
    try {
      const r = await api.ping(openConversation());
      if (!r) return;
      setOnline(r.online);
      if (typeof r.messages_unread === 'number') setMsgUnread(r.messages_unread);
      if (typeof r.unread === 'number') {
        const cur = openConversation();
        const fromOpenChat = !!(cur && r.latest && r.latest.link === '#/messages/' + encodeURIComponent(cur));
        if (r.unread > state.unread && r.latest && !fromOpenChat) {
          // tab în fundal => notificare de sistem; tab activ => toast
          if (document.hidden && notify.permission() === 'granted') notify.show({ title: r.latest.title, body: r.latest.message, link: r.latest.link || '', tag: 'cfy-' + r.unread }, openLink);
          else ui.toast(r.latest.title + ' — ' + r.latest.message, 'info', 6500);
        }
        setUnread(r.unread);
      }
    } catch { /* următorul ping încearcă din nou */ }
  };
  tick();
  hbTimer = setInterval(tick, 20000);
  document.addEventListener('visibilitychange', onVisible);
}
function onVisible() { if (!document.hidden && state.user) { api.ping(openConversation()).then(r => { if (r) { setOnline(r.online); setUnread(r.unread || 0); } }).catch(() => {}); } }
function stopHeartbeat() { if (hbTimer) clearInterval(hbTimer); hbTimer = null; document.removeEventListener('visibilitychange', onVisible); }

function setMsgUnread(n) {
  state.msgUnread = Math.max(0, n | 0);
  const b = document.getElementById('msg-btn');
  if (!b) return;
  const old = b.querySelector('.dot'); if (old) old.remove();
  if (state.msgUnread) b.appendChild(ui.el('span', { class: 'dot', text: state.msgUnread > 99 ? '99+' : String(state.msgUnread) }));
  b.setAttribute('aria-label', state.msgUnread ? `Mesaje (${state.msgUnread} necitite)` : 'Mesaje');
}

function setUnread(n) {
  state.unread = Math.max(0, n | 0);
  const bell = document.getElementById('bell-btn');
  if (!bell) return;
  const old = bell.querySelector('.dot'); if (old) old.remove();
  if (state.unread) bell.appendChild(ui.el('span', { class: 'dot', text: state.unread > 99 ? '99+' : String(state.unread) }));
  bell.setAttribute('aria-label', state.unread ? `Notificări (${state.unread} necitite)` : 'Notificări');
}
function setOnline(n) {
  state.online = n;
  const pill = document.getElementById('live-pill');
  if (pill) pill.lastChild.textContent = ` ${n} live`;
  window.dispatchEvent(new CustomEvent('cloudify:online', { detail: n }));
}

// Panoul admin: temă luminoasă sau întunecată (se ține minte pe acest dispozitiv)
function themeToggle() {
  const b = ui.el('button', { class: 'icon-btn theme-toggle', type: 'button', attrs: { 'aria-label': 'Schimbă tema (luminos / întunecat)', 'data-testid': 'theme-toggle' }, title: 'Luminos / întunecat' }, []);
  const sun = ui.icon('sun'); sun.classList.add('ic-sun'); const moon = ui.icon('moon'); moon.classList.add('ic-moon');
  b.append(sun, moon);
  b.addEventListener('click', () => {
    const dark = document.body.classList.toggle('dark');
    try { localStorage.setItem('cfy-admin-theme', dark ? 'dark' : 'light'); } catch { /* fără storage */ }
    const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = dark ? '#111111' : '#F3EEE3';
  });
  return b;
}

function openLink(link) {
  if (!link) return;
  if (link.startsWith('./')) link = link.slice(2);
  // linkurile din notificări pot veni și în forma veche (admin.html#x / index.html#/x)
  if (/^(\.\.\/)?admin(\.html|\/)?(#|$)/.test(link) || link.startsWith('admin.html')) {
    const h = link.includes('#') ? '#' + link.split('#')[1] : '';
    if (isAdminPage) { history.replaceState(null, '', location.pathname + h); route(); } else location.href = ADMIN_URL + h;
  } else if (link.startsWith('index.html') || link.startsWith('../')) {
    const h = link.includes('#') ? '#' + link.split('#').slice(1).join('#') : '#/';
    if (isAdminPage) location.href = '../' + h; else go(h);
  } else if (link.startsWith('#')) {
    if (isAdminPage) location.href = '../' + link; else go(link);
  }
}

/* ---------- meniuri (dropdown) ---------- */
let openMenuEl = null;
function closeAnyMenu() {
  const was = !!openMenuEl;
  if (openMenuEl) { openMenuEl.remove(); openMenuEl = null; }
  document.removeEventListener('click', closeMenuOnce, true);
  document.querySelectorAll('.nav-user, .lang-pill').forEach(n => n.setAttribute('aria-expanded', 'false'));
  return was;
}
function closeMenuOnce(e) { if (openMenuEl && !openMenuEl.contains(e.target)) closeAnyMenu(); }
function closeUserMenu() { closeAnyMenu(); }
function openMenuAt(anchor, items) {
  closeAnyMenu();
  const menu = ui.el('div', { class: 'menu menu-pop' });
  items.forEach((it) => {
    if (it.sep) { menu.appendChild(ui.el('div', { class: 'sep' })); return; }
    const a = ui.el(it.href ? 'a' : 'button', { class: it.danger ? 'danger' : '' }, [ui.icon(it.icon || 'chevron'), ui.el('span', { text: it.label }), it.on ? ui.icon('check') : null]);
    if (it.href) a.setAttribute('href', it.href);
    else a.setAttribute('type', 'button');
    a.addEventListener('click', (e) => {
      e.preventDefault();
      closeAnyMenu();
      if (it.onClick) it.onClick();
      else if (it.href && it.href.startsWith('#')) go(it.href);
      else if (it.href) location.href = it.href;
    });
    menu.appendChild(a);
  });
  document.body.appendChild(menu);
  const r = anchor.getBoundingClientRect();
  menu.style.top = (r.bottom + 8) + 'px';
  menu.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
  openMenuEl = menu;
  anchor.setAttribute && anchor.setAttribute('aria-expanded', 'true');
  setTimeout(() => document.addEventListener('click', closeMenuOnce, true), 0);
}
// comutatorul de limbă (RO / EN / RU)
function langPill() {
  const b = ui.el('button', { class: 'lang-pill', type: 'button', attrs: { 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': 'Language / Limba / Язык', 'data-testid': 'lang-switch', title: 'Română · English · Русский' } }, [
    ui.icon('globe', { size: 16 }),
    ui.el('span', { class: 'lbl', text: getLang().toUpperCase() }),
    ui.icon('chevron', { class: 'chev' }),
  ]);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (closeAnyMenu()) return;
    openMenuAt(b, LANGS.map(l => ({ label: l.label, icon: 'globe', on: l.id === getLang(), onClick: () => setLang(l.id) })));
  });
  return b;
}
// meniul de acțiuni din cluster (caret): tot ce nu încapă ca butoane
function actionCluster() {
  const cl = ui.el('div', { class: 'nav-cluster', attrs: { 'data-testid': 'nav-cluster', role: 'group', 'aria-label': tr(T.more) } });
  cl.appendChild(ui.el('a', { class: 'btn btn-sm seg seg-primary', attrs: { href: H('#/upload'), 'data-testid': 'nav-publish', title: tr(T.publish) } }, [ui.icon('upload', { size: 16 }), ui.el('span', { class: 'lbl', text: tr(T.publish) })]));
  cl.appendChild(ui.el('a', { class: 'btn btn-sm seg', attrs: { href: H('#/code'), 'data-testid': 'nav-code', title: tr(T.codeWith) } }, [ui.icon('hash', { size: 16 }), ui.el('span', { class: 'lbl', text: tr(T.codeDl) })]));
  const caretBtn = ui.el('button', { class: 'btn btn-sm seg seg-caret', type: 'button', attrs: { 'aria-label': tr(T.more), 'aria-haspopup': 'true', 'aria-expanded': 'false', 'data-testid': 'nav-more', title: tr(T.more) }, onclick: (e) => { e.stopPropagation(); if (closeAnyMenu()) return; openActionMenu(caretBtn); } }, [ui.icon('chevron', { size: 16 })]);
  cl.appendChild(caretBtn);
  return cl;
}
function openActionMenu(anchor) {
  const items = [
    { label: tr(T.dlApp), icon: 'download', href: DOWNLOAD_URL },
    { label: tr(T.about), icon: 'info', href: H('#/despre') },
  ];
  if (ctx.can('view_all') && !isAdminPage) items.push({ sep: true }, { label: tr(T.adminPanel), icon: 'shield', href: ADMIN_URL });
  openMenuAt(anchor, items);
}

/* ---------- shell ---------- */
function buildShell() {
  const app = document.getElementById('app');
  clear(app);
  const nav = el('header', { class: 'nav' }, [
    el('div', { class: 'container' }, [
      ui.el('a', { class: 'brand', href: isSub ? PRE : '#/', attrs: { 'aria-label': 'Cloudify — acasă', 'data-testid': 'nav-brand-logo' } }, [ui.brandLogo('nav')]),
      ui.el('button', { class: 'icon-btn menu-btn', attrs: { 'aria-label': 'Meniu' }, onclick: () => toggleMobileNav(true) }, [ui.icon('menu')]),
      ui.el('form', { class: 'nav-search', attrs: { role: 'search' }, onsubmit: (e) => { e.preventDefault(); const q = e.target.q.value.trim(); state.searchQ = q; const h = '#/explore' + (q ? '?q=' + encodeURIComponent(q) : ''); if (isSub) location.href = PRE + h; else go(h); } }, [
        ui.icon('search'),
        ui.el('input', { attrs: { type: 'search', name: 'q', placeholder: tr(T.searchPh), 'aria-label': tr(T.searchPh) } }),
      ]),
      el('div', { class: 'nav-spacer' }),
      el('div', { id: 'nav-actions', class: 'nav-actions' }),
    ]),
  ]);
  const main = el('main', { id: 'view', attrs: { tabindex: '-1' } });
  const foot = el('footer', { class: 'foot' }, [
    el('div', { class: 'container' }, [
      ui.el('a', { class: 'foot-logo', href: isSub ? PRE : '#/', attrs: { 'aria-label': 'Cloudify', 'data-testid': 'footer-logo' } }, [ui.brandLogo('foot')]),
      el('div', { class: 'foot-links' }, [
        ui.el('a', { href: PRE + '#/despre', text: tr(T.about), attrs: { 'data-testid': 'footer-about-link' } }),
        ui.el('a', { href: PRE + '#/code', text: tr(T.codeWith), attrs: { 'data-testid': 'footer-code-link' } }),
        ui.el('a', { href: DOWNLOAD_URL, text: tr(T.dlApp), attrs: { 'data-testid': 'footer-downloads-link' } }),
        el('span', { class: 'muted', text: '© ' + new Date().getFullYear() + ' Cloudify · ' + tr(T.createdBy) }),
      ]),
    ]),
  ]);
  app.append(nav, main, foot);
  rebuildNav();
}

function rebuildNav() {
  const actions = document.getElementById('nav-actions');
  if (!actions) return;
  clear(actions);
  const u = state.user;
  const ns = document.querySelector('.nav-search'); if (ns) ns.style.display = (state.suspended || isLocked()) ? 'none' : '';
  if (state.suspended) {            // cont blocat: nimic din aplicație, doar deconectare
    if (isAdminPage) actions.appendChild(themeToggle());
    actions.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => ctx.signOut() }, [ui.icon('logout', { size: 16 }), document.createTextNode(tr(T.signout))]));
    const mn = document.querySelector('.mobile-nav'); if (mn) mn.remove();
    return;
  }
  actions.appendChild(langPill());
  if (!u) {
    if (isAdminPage) actions.appendChild(themeToggle());
    actions.appendChild(downloadNavBtn());
    if (state.prelaunchDenied) actions.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', attrs: { 'data-testid': 'nav-signout' }, onclick: () => ctx.signOut() }, [ui.icon('logout', { size: 16 }), document.createTextNode(tr(T.signout))]));
    else if (!isAdminPage) actions.appendChild(ui.el('button', { class: 'btn btn-primary btn-sm', attrs: { 'data-testid': 'nav-login' }, onclick: () => go('#/connect') }, [ui.icon(isLocked() ? 'shield' : 'user', { size: 16 }), document.createTextNode(isLocked() ? tr(T.adminAccess) : tr(T.signin))]));
    rebuildMobileNav();
    return;
  }
  if (isAdminPage) actions.appendChild(themeToggle());
  // cluster combinat: Publică + Cod + meniu (Descarcă aplicația / Despre / Panou admin)
  actions.appendChild(actionCluster());
  // Mesaje
  actions.appendChild(ui.el('button', { class: 'icon-btn', attrs: { id: 'msg-btn', 'aria-label': tr(T.myMsgs), 'data-testid': 'msg-btn' }, title: tr(T.myMsgs), onclick: () => openLink(H('#/messages')) }, [ui.icon('chat')]));
  setMsgUnread(state.msgUnread);
  // Clopoțel (pe pagina de admin deschide tab-ul de notificări din panou)
  const bell = ui.el('button', { class: 'icon-btn', attrs: { id: 'bell-btn', 'aria-label': tr(T.myNotifs) }, title: tr(T.myNotifs), onclick: () => { if (isAdminPage) { history.replaceState(null, '', location.pathname + '#notificari'); route(); } else go('#/notifications'); } }, [ui.icon('bell')]);
  actions.appendChild(bell);
  setUnread(state.unread);
  api.notifications().then(({ notifications: ns }) => setUnread(ns.filter(n => !n.read).length)).catch(() => {});
  // Câți sunt live acum
  actions.appendChild(ui.el('span', { class: 'live-pill', attrs: { id: 'live-pill', title: 'Utilizatori activi acum' } }, [ui.el('i'), document.createTextNode(state.online == null ? ' live' : ` ${state.online} live`)]));
  // User menu
  const userBtn = ui.el('button', { class: 'nav-user', attrs: { 'aria-haspopup': 'true', 'aria-expanded': 'false' } }, [
    ui.icon('user', { class: 'nav-user-ico' }),
    ui.el('span', { class: 'uname', text: '@' + u.username }),
    ui.badgesFor(u.badges || []),
    ui.icon('chevron', { class: 'chev' }),
  ]);
  userBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleUserMenu(userBtn); });
  actions.appendChild(userBtn);
  rebuildMobileNav();
}

function rebuildMobileNav() {
  let m = document.querySelector('.mobile-nav');
  if (m) m.remove();
  const u = state.user;
  const links = [];
  if (u) {
    links.push([tr(T.home), H('#/home')]);
    links.push([tr(T.explore), H('#/explore')]);
    links.push([tr(T.codeWith), H('#/code')]);
    links.push([tr(T.publish), H('#/upload')]);
    links.push([tr(T.myFiles), H('#/myfiles')]);
    links.push([tr(T.myProfile), H('#/me')]);
    links.push([tr(T.myMsgs), H('#/messages')]);
    links.push([tr(T.myNotifs), H('#/notifications')]);
    if (ctx.can('view_all')) links.push([tr(T.adminPanel), ADMIN_URL]);
    links.push([tr(T.dlApp), DOWNLOAD_URL]);
    links.push([tr(T.about), H('#/despre')]);
    links.push([tr(T.signout), null]);
  } else if (isLocked()) {
    links.push([state.prelaunchDenied ? tr(T.signout) : tr(T.adminAccess), state.prelaunchDenied ? null : H('#/connect')]);
    links.push([tr(T.dlApp), DOWNLOAD_URL]);
  } else {
    links.push([tr(T.signin), H('#/connect')]);
    links.push([tr(T.codeWith), H('#/code')]);
    links.push([tr(T.dlApp), DOWNLOAD_URL]);
    links.push([tr(T.about), H('#/despre')]);
  }
  m = ui.el('nav', { class: 'mobile-nav', attrs: { 'aria-label': 'Meniu principal' } });
  const close = ui.el('button', { class: 'icon-btn', attrs: { 'aria-label': 'Închide meniul' }, onclick: () => toggleMobileNav(false) }, [ui.icon('close')]);
  m.appendChild(close);
  links.forEach(([label, href]) => {
    const a = ui.el('a', { text: label });
    if (href === null) { a.setAttribute('href', '#'); a.addEventListener('click', (e) => { e.preventDefault(); toggleMobileNav(false); ctx.signOut(); }); }
    else { a.setAttribute('href', href); a.addEventListener('click', () => toggleMobileNav(false)); }
    m.appendChild(a);
  });
  // limbile, în sertar
  const langRow = ui.el('div', { class: 'mobile-lang' }, [ui.icon('globe', { size: 16 })]);
  LANGS.forEach(l => {
    const b = ui.el('button', { class: 'chip' + (l.id === getLang() ? ' on' : ''), type: 'button', text: l.label, attrs: { 'data-testid': 'mobile-lang-' + l.id } });
    b.addEventListener('click', () => { setLang(l.id); rebuildMobileNav(); });
    langRow.appendChild(b);
  });
  m.appendChild(langRow);
  document.body.appendChild(m);
}
function toggleMobileNav(open) {
  const m = document.querySelector('.mobile-nav'); if (!m) return;
  m.classList.toggle('open', open);
  if (open) document.addEventListener('click', closeMobileOnOut, true); else document.removeEventListener('click', closeMobileOnOut, true);
}
function closeMobileOnOut(e) {
  const m = document.querySelector('.mobile-nav'); const btn = document.querySelector('.menu-btn');
  if (m && !m.contains(e.target) && !(btn && btn.contains(e.target))) toggleMobileNav(false);
}

function toggleUserMenu(anchor) {
  if (closeAnyMenu()) return;
  const items = [
    { label: tr(T.myProfile), icon: 'user', href: H('#/me') },
    { label: tr(T.myFiles), icon: 'file', href: H('#/myfiles') },
    { label: tr(T.myMsgs), icon: 'chat', href: H('#/messages') },
    { label: tr(T.myNotifs), icon: 'bell', href: H('#/notifications') },
  ];
  if (ctx.can('view_all') && !isAdminPage) items.push({ sep: true }, { label: tr(T.adminPanel), icon: 'shield', href: ADMIN_URL });
  items.push({ sep: true }, { label: tr(T.signout), icon: 'logout', danger: true, onClick: () => ctx.signOut() });
  openMenuAt(anchor, items);
  anchor.setAttribute('aria-expanded', 'true');
}

/* ---------- router ---------- */
function parseHash() {
  let h = location.hash.replace(/^#\/?/, '');
  let query = '';
  const qi = h.indexOf('?');
  if (qi >= 0) { query = h.slice(qi + 1); h = h.slice(0, qi); }
  const seg = h.split('/').filter(Boolean);
  return { name: seg[0] || '', param: seg.slice(1).join('/'), query: Object.fromEntries(new URLSearchParams(query)) };
}
function getHashName() { return parseHash().name; }
function go(hash) { if (isDownloadPage) { location.href = './' + hash; return; } if (location.hash === hash) route(); else location.hash = hash; }

const GATED = ['home', 'explore', 'code', 'share', 'published', 'messages', 'upload', 'myfiles', 'me', 'notifications', 'admin', 'grupuri', 'groups', 'grup'];

async function route() {
  closeAnyMenu();
  if (state.suspended) {                         // ecran complet, fără shell
    enterLock();
    const app = document.getElementById('app'); if (!app) return;
    clear(app);
    try { app.appendChild(await vSuspended(ctx)); } catch (e) { fatal(e); }
    return;
  }
  leaveLock();
  const main = document.getElementById('view');
  if (!main) return;
  const { name, param, query } = parseHash();
  if (isDownloadPage) { await renderView(main, () => vDownload(ctx)); return; }
  if (name === 'download' || name === 'downloads' || name === 'descarcari') { location.replace(DOWNLOAD_URL); return; }
  state.searchQ = query.q || state.searchQ;

  // pagină admin separată, cu poartă: nelogat -> conectare; logat fără drept -> pagină „inexistentă”
  if (isAdminPage) {
    if (!state.user) { await renderView(main, () => vConnect({ ...ctx, adminLogin: true })); return; }
    if (!ctx.can('view_all')) { await renderView(main, () => vNotFound(ctx)); return; }
    await renderView(main, () => vAdmin(ctx));
    return;
  }

  // până la lansare: oricine nu e admin vede doar pagina de așteptare (și poate ajunge la conectare)
  if (isLocked() && name !== 'connect') { await renderView(main, () => vWaiting(ctx)); return; }

  // gating
  if (GATED.includes(name) && !state.user) {
    state.intended = '#' + (name ? (name + (param ? '/' + param : '')) : '');
    if (name !== 'connect') { go('#/connect'); return; }
  }

  let viewFn;
  switch (name) {
    case '': viewFn = () => state.user ? vHome(ctx) : vPresentation(ctx); break;
    case 'home': viewFn = () => vHome(ctx); break;
    case 'connect': viewFn = () => state.user ? vHome(ctx) : vConnect(ctx); break;
    case 'explore': viewFn = () => vExplore({ ...ctx, query }); break;
    case 'code': viewFn = () => vCode({ ...ctx, param }); break;
    case 'share': viewFn = () => vShare(ctx); break;
    case 'published': viewFn = () => vPublished(ctx); break;
    case 'messages':
      if (param && state.user) api.ping(openConversation()).then(r => { if (r) { setUnread(r.unread || 0); if (typeof r.messages_unread === 'number') setMsgUnread(r.messages_unread); } }).catch(() => {});
      viewFn = () => vMessages({ ...ctx, param }); break;
    case 'upload': viewFn = () => vUpload(ctx); break;
    case 'myfiles': viewFn = () => vMyFiles(ctx); break;
    case 'u': viewFn = () => vProfile({ ...ctx, username: param }); break;
    case 'me': viewFn = () => vMe(ctx); break;
    case 'notifications': viewFn = () => vNotifications(ctx); break;
    case 'despre': viewFn = () => vAbout(ctx); break;
    case 'grupuri': case 'groups': case 'grup': viewFn = () => vMessages({ ...ctx, param: '', initialTab: 'groups', groupParam: param }); break;
    default: viewFn = () => vNotFound(ctx);
  }
  await renderView(main, viewFn);
}

async function renderView(main, viewFn) {
  clear(main);
  const wrap = el('div', { class: 'view' });
  main.appendChild(wrap);
  try {
    const node = await viewFn();
    if (node) { wrap.appendChild(node); ui.cascadeIn(wrap); ui.attachTips(wrap); }
  } catch (e) {
    wrap.appendChild(ui.el('div', { class: 'empty' }, [ui.el('div', { class: 'big', text: 'Ceva nu a mers.' }), ui.el('p', { text: (e && e.message) || 'Încearcă din nou.' })]));
    console.error(e);
  }
  main.focus({ preventScroll: true });
}

/* mici aliasuri locale */
const { el, clear } = ui;

boot().catch(fatal);
