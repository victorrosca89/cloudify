// main.js — pornire, router pe hash, shell-ul aplicației.
import * as ui from './ui.js';
import * as notify from './notify.js';
import * as api from './api.js';
import * as auth from './auth.js';
import { forget, put } from './live.js';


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

const state = {
  user: null,
  uid: null,              // uid-ul Firebase pentru care am încărcat profilul
  intended: null,
  pendingCode: null,      // {share_id, auto?, fromLink?} în memorie (ShareID între pagini); PIN-ul niciodată în storage/URL
  suspended: false,       // cont blocat: vede doar pagina de suspendare
  msgUnread: 0,
  published: null,        // fișierele tocmai publicate (pagina #/published)
  share: null,            // {share_id, pin, info} — fișierul deschis (pagina #/share); doar în memorie
  searchQ: '',
  unread: 0,
  online: null,
};
const isAdminPage = document.documentElement.dataset.page === 'admin';
// Pe pagina de admin, linkurile către restul aplicației trebuie să ducă la index.html
const ROOT = isAdminPage ? '../' : './';          // pagina de admin e în /admin/ (fără .html în adresă)
const ADMIN_URL = isAdminPage ? './' : 'admin/';
const DOWNLOAD_URL = isAdminPage ? '../download.html' : 'download.html';
const H = (h) => (isAdminPage ? '../' + h : h);

/* ---------- context pentru views ---------- */
const ctx = {
  isAdminPage,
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
  signOut() { return auth.signOutUser().then(() => { forget(''); stopHeartbeat(); state.suspended = false; state.user = null; state.uid = null; state.intended = null; state.share = null; state.pendingCode = null; rebuildNav(); if (isAdminPage) route(); else go('#/'); }); },
};

/* ---------- link de partajare: .../shrid=123456789 ---------- */
// 404.html mută /shrid=CODE în #/code?shrid=CODE; acceptăm și ?shrid= și #shrid=.
function captureShareLink() {
  if (isAdminPage) return;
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
  main.appendChild(el('div', { class: 'boot-loading' }, [ui.spinner(28), el('div', { text: 'Se încarcă…' }), el('small', { text: 'Dacă serverul tocmai se trezește, poate dura puțin.' })]));
}

async function boot() {
  api.setUnauthorizedHandler(onUnauthorized);
  api.setSuspendedHandler(onSuspended);
  captureShareLink();
  buildShell();                                  // interfața se vede imediat, fără să aștepte rețeaua
  showBootLoading();
  // Config Firebase (public) ținut în cache: pornim instant, iar serverul (care poate fi în hibernare) nu mai blochează pagina.
  let cfg = null;
  try { cfg = JSON.parse(localStorage.getItem('cfy-fbcfg') || 'null'); } catch { cfg = null; }
  const cfgReq = api.getConfig().then(c => { try { localStorage.setItem('cfy-fbcfg', JSON.stringify(c)); } catch {} return c; }).catch(() => null);
  if (!cfg) cfg = await withTimeout(cfgReq, 12000) || null;
  try { await withTimeout(auth.initApp(cfg), 15000); } catch (e) { console.error(e); }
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
  idle(() => ['home', 'explore', 'myfiles', 'upload', 'messages', 'notifications', 'code'].forEach(v => import('./views/' + v + '.js').catch(() => {})));
}

async function loadUser() {
  state.suspended = false;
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
    if (e && e.status && e.status !== 401) ui.toast('Nu am putut încărca profilul.', 'err');
    return false;
  }
}

// Cont blocat: din platformă nu se mai vede nimic (nici meniu, nici subsol), doar ecranul BLOCAT + deconectare
function enterLock() {
  const app = document.getElementById('app'); if (!app || app.dataset.mode === 'lock') return;
  closeUserMenu(); toggleMobileNav(false);
  const mn = document.querySelector('.mobile-nav'); if (mn) mn.remove();
  clear(app); app.dataset.mode = 'lock';
}
function leaveLock() {
  const app = document.getElementById('app'); if (!app) return;
  if (app.dataset.mode === 'lock' || app.dataset.mode === 'fatal') { delete app.dataset.mode; buildShell(); }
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
  if (isAdminPage) route();
  else if (getHashName() !== 'connect') go('#/connect');
}

async function onAuthChange(fbUser) {
  const uid = fbUser ? fbUser.uid : null;
  if (uid === state.uid && (uid === null || state.user)) return;     // nimic nou
  state.uid = uid;
  if (!fbUser) { forget(''); stopHeartbeat(); state.user = null; state.suspended = false; rebuildNav(); route(); return; }
  if (!(await loadUser())) return;
  rebuildNav();
  startHeartbeat();
  setTimeout(() => { if (notify.permission() === 'granted') notify.registerWorker(); else notify.maybePrompt(); }, 4000);
  if (isAdminPage) { route(); return; }
  if (state.pendingCode) { go('#/code'); return; }
  if (state.intended) { const h = '#' + state.intended.replace(/^#/, ''); state.intended = null; go(h); return; }
  if (['', 'connect'].includes(getHashName())) go('#/home'); else route();
}

/* ---------- ping live + notificări ---------- */
// Conversația deschisă acum pe ecran (doar dacă tab-ul e vizibil): despre ea nu mai arătăm notificări
function openConversation() {
  if (isAdminPage || document.hidden) return null;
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

/* ---------- shell ---------- */
function buildShell() {
  const app = document.getElementById('app');
  clear(app);
  const nav = el('header', { class: 'nav' }, [
    el('div', { class: 'container' }, [
      ui.el('a', { class: 'brand', href: isAdminPage ? '../' : '#/', attrs: { 'aria-label': 'Cloudify — acasă', 'data-testid': 'nav-brand-logo' } }, [ui.brandLogo('nav')]),
      ui.el('button', { class: 'icon-btn menu-btn', attrs: { 'aria-label': 'Meniu' }, onclick: () => toggleMobileNav(true) }, [ui.icon('menu')]),
      ui.el('form', { class: 'nav-search', attrs: { role: 'search' }, onsubmit: (e) => { e.preventDefault(); const q = e.target.q.value.trim(); state.searchQ = q; const h = '#/explore' + (q ? '?q=' + encodeURIComponent(q) : ''); if (isAdminPage) location.href = '../' + h; else go(h); } }, [
        ui.icon('search'),
        ui.el('input', { attrs: { type: 'search', name: 'q', placeholder: 'Caută fișiere, @user…', 'aria-label': 'Caută' } }),
      ]),
      el('div', { class: 'nav-spacer' }),
      el('div', { id: 'nav-actions', class: 'nav-actions' }),
    ]),
  ]);
  const main = el('main', { id: 'view', attrs: { tabindex: '-1' } });
  const foot = el('footer', { class: 'foot' }, [
    el('div', { class: 'container' }, [
      ui.el('a', { class: 'foot-logo', href: isAdminPage ? '../' : '#/', attrs: { 'aria-label': 'Cloudify', 'data-testid': 'footer-logo' } }, [ui.brandLogo('foot')]),
      el('div', { class: 'foot-links' }, [
        ui.el('a', { href: isAdminPage ? '../#/despre' : '#/despre', text: 'Despre', attrs: { 'data-testid': 'footer-about-link' } }),
        ui.el('a', { href: isAdminPage ? '../#/code' : '#/code', text: 'Descarcă cu cod', attrs: { 'data-testid': 'footer-code-link' } }),
        ui.el('a', { href: DOWNLOAD_URL, text: 'Descărcări', attrs: { 'data-testid': 'footer-downloads-link' } }),
        el('span', { class: 'muted', text: '© ' + new Date().getFullYear() + ' Cloudify · creat de Roșca Victor' }),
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
  const ns = document.querySelector('.nav-search'); if (ns) ns.style.display = state.suspended ? 'none' : '';
  if (state.suspended) {            // cont blocat: nimic din aplicație, doar deconectare
    if (isAdminPage) actions.appendChild(themeToggle());
    actions.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => ctx.signOut() }, [ui.icon('logout', { size: 16 }), document.createTextNode('Deconectare')]));
    const mn = document.querySelector('.mobile-nav'); if (mn) mn.remove();
    return;
  }
  if (!u) {
    if (isAdminPage) actions.appendChild(themeToggle());
    if (!isAdminPage) actions.appendChild(ui.el('button', { class: 'btn btn-primary btn-sm', onclick: () => go('#/connect') }, [ui.icon('user', { size: 16 }), document.createTextNode('Conectează-te')]));
    rebuildMobileNav();
    return;
  }
  if (isAdminPage) actions.appendChild(themeToggle());
  // Câți sunt live acum
  actions.appendChild(ui.el('span', { class: 'live-pill', attrs: { id: 'live-pill', title: 'Utilizatori activi acum' } }, [ui.el('i'), document.createTextNode(state.online == null ? ' live' : ` ${state.online} live`)]));
  // Cod
  actions.appendChild(ui.el('button', { class: 'icon-btn hide-sm', attrs: { 'aria-label': 'Descarcă cu cod' }, title: 'Descarcă cu cod', onclick: () => openLink(H('#/code')) }, [ui.icon('hash')]));
  // Mesaje
  actions.appendChild(ui.el('button', { class: 'icon-btn', attrs: { id: 'msg-btn', 'aria-label': 'Mesaje', 'data-testid': 'msg-btn' }, title: 'Mesaje', onclick: () => openLink(H('#/messages')) }, [ui.icon('chat')]));
  setMsgUnread(state.msgUnread);
  // Clopoțel (pe pagina de admin deschide tab-ul de notificări din panou)
  const bell = ui.el('button', { class: 'icon-btn', attrs: { id: 'bell-btn', 'aria-label': 'Notificări' }, title: 'Notificări', onclick: () => { if (isAdminPage) { history.replaceState(null, '', location.pathname + '#notificari'); route(); } else go('#/notifications'); } }, [ui.icon('bell')]);
  actions.appendChild(bell);
  setUnread(state.unread);
  api.notifications().then(({ notifications: ns }) => setUnread(ns.filter(n => !n.read).length)).catch(() => {});
  // Admin: vizibil DOAR pentru cine are permisiunea (ceilalți nu văd niciun indiciu că există)
  if (ctx.can('view_all') && !isAdminPage) {
    actions.appendChild(ui.el('a', { class: 'icon-btn hide-sm', attrs: { href: ADMIN_URL, 'aria-label': 'Panou admin' }, title: 'Panou admin' }, [ui.icon('shield')]));
  }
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
    links.push(['Acasă', H('#/home')]);
    links.push(['Explorează', H('#/explore')]);
    links.push(['Descarcă cu cod', H('#/code')]);
    links.push(['Încarcă', H('#/upload')]);
    links.push(['Fișierele mele', H('#/myfiles')]);
    links.push(['Profilul meu', H('#/me')]);
    links.push(['Mesaje', H('#/messages')]);
    links.push(['Notificări', H('#/notifications')]);
    if (ctx.can('view_all')) links.push(['Admin', ADMIN_URL]);
    links.push(['Descărcări', DOWNLOAD_URL]);
    links.push(['Despre', H('#/despre')]);
    links.push(['Deconectează-te', null]);
  } else {
    links.push(['Conectează-te', H('#/connect')]);
    links.push(['Descarcă cu cod', H('#/code')]);
    links.push(['Descărcări', DOWNLOAD_URL]);
    links.push(['Despre', H('#/despre')]);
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

let userMenuEl = null;
function toggleUserMenu(anchor) {
  if (userMenuEl) { userMenuEl.remove(); userMenuEl = null; anchor.setAttribute('aria-expanded', 'false'); return; }
  const u = state.user;
  const menu = ui.el('div', { class: 'menu' });
  const item = (label, href, icon, danger) => {
    const a = ui.el('a', {}, [ui.icon(icon), ui.el('span', { text: label })]);
    if (danger) a.style.color = 'var(--orange)';
    if (href) a.setAttribute('href', href); else a.setAttribute('href', '#');
    a.addEventListener('click', (e) => {
      if (!href) { e.preventDefault(); if (danger) ctx.signOut(); }
      closeUserMenu();
    });
    menu.appendChild(a);
  };
  item('Profilul meu', H('#/me'), 'user', false);
  item('Fișierele mele', H('#/myfiles'), 'file', false);
  item('Mesaje', H('#/messages'), 'chat', false);
  item('Notificări', H('#/notifications'), 'bell', false);
  if (ctx.can('view_all') && !isAdminPage) item('Panou admin', ADMIN_URL, 'shield', false);
  menu.appendChild(ui.el('div', { class: 'sep' }));
  item('Deconectează-te', null, 'logout', true);
  document.body.appendChild(menu);
  const r = anchor.getBoundingClientRect();
  menu.style.top = (r.bottom + 6) + 'px';
  menu.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
  userMenuEl = menu;
  anchor.setAttribute('aria-expanded', 'true');
  setTimeout(() => document.addEventListener('click', closeUserMenuOnce, true), 0);
}
function closeUserMenuOnce(e) {
  if (userMenuEl && !userMenuEl.contains(e.target)) closeUserMenu();
}
function closeUserMenu() {
  if (userMenuEl) { userMenuEl.remove(); userMenuEl = null; }
  document.removeEventListener('click', closeUserMenuOnce, true);
  document.querySelectorAll('.nav-user').forEach(n => n.setAttribute('aria-expanded', 'false'));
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
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

const GATED = ['home', 'explore', 'code', 'share', 'published', 'messages', 'upload', 'myfiles', 'me', 'notifications', 'admin'];

async function route() {
  closeUserMenu();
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
  if (name === 'download' || name === 'downloads' || name === 'descarcari') { location.replace(DOWNLOAD_URL); return; }
  state.searchQ = query.q || state.searchQ;

  // pagină admin separată, cu poartă: nelogat -> conectare; logat fără drept -> pagină „inexistentă”
  if (isAdminPage) {
    if (!state.user) { await renderView(main, () => vConnect({ ...ctx, adminLogin: true })); return; }
    if (!ctx.can('view_all')) { await renderView(main, () => vNotFound(ctx)); return; }
    await renderView(main, () => vAdmin(ctx));
    return;
  }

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
