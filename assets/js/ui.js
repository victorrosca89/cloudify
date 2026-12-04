// ui.js — toast, modal, drawer, badge-uri, iconițe SVG, formatori, helpers.
// Niciun innerHTML cu date de la utilizatori. innerHTML se folosește DOAR pentru SVG static de încredere.

/* ---------- helpers DOM ---------- */
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;        // DOAR svg static de încredere
    else if (k === 'attrs') for (const [a, b] of Object.entries(v)) { if (b == null || b === false) continue; node.setAttribute(a, b); }
    else if (k === 'data') for (const [a, b] of Object.entries(v)) node.dataset[a] = b;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) {
    if (c == null || c === false) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}
export const frag = (kids) => { const f = document.createDocumentFragment(); for (const k of [].concat(kids)) k && f.append(k.nodeType ? k : document.createTextNode(String(k))); return f; };
export const clear = (node) => { while (node && node.firstChild) node.removeChild(node.firstChild); return node; };
export function debounce(fn, ms = 350) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

/* ---------- iconițe SVG (stroke, 24x24) ---------- */
const P = (d) => `<path d="${d}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const ICONS = {
  sun: `<circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="2" fill="none"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  moon: `<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>`,
  chat: `<path d="M4 5h16v11H9l-5 4V5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>`,
  image: `<rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="9" cy="10" r="1.6" fill="currentColor"/><path d="M4 18l5-5 4 4 3-3 4 4" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>`,
  cloud: `<path d="M7 18a5 5 0 0 1 0-10 6 6 0 0 1 11.5 1.8A4.5 4.5 0 0 1 18 18H7Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>`,
  file: `<path d="M6 3h8l4 4v14H6V3Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/><path d="M14 3v4h4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  upload: P("M12 16V4m0 0L7 9m5-5 5 5") + `<path d="M4 17v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  download: P("M12 4v12m0 0 5-5m-5 5-5-5") + `<path d="M4 17v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  hash: P("M9 4 7 20M17 4l-2 16M4 9h16M3 15h16"),
  search: P("M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.3-4.3"),
  bell: P("M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6ZM10 20a2 2 0 0 0 4 0"),
  shield: `<path d="M12 3l8 3v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/>`,
  check: P("M4 12.5 9 17l11-11"),
  lock: `<rect x="5" y="11" width="14" height="9" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2" fill="none"/>`,
  copy: `<rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><path d="M5 15V5a2 2 0 0 1 2-2h10" stroke="currentColor" stroke-width="2" fill="none"/>`,
  user: P("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20c0-3.5 3.6-6 8-6s8 2.5 8 6"),
  menu: P("M4 7h16M4 12h16M4 17h16"),
  close: P("M6 6l12 12M18 6 6 18"),
  chevron: P("M6 9l6 6 6-6"),
  plus: P("M12 5v14M5 12h14"),
  trash: P("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"),
  edit: P("M4 20h4L18 10l-4-4L4 16v4ZM14 6l4 4"),
  refresh: P("M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"),
  logout: P("M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M9 12h11M16 8l4 4-4 4"),
  arrow: P("M5 12h14M13 6l6 6-6 6"),
  calendar: `<rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><path d="M3 9h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  filter: P("M3 5h18l-7 8v6l-4 2v-8L3 5Z"),
  eye: P("M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z") + P("M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"),
  send: P("M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z"),
  ban: P("M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM4.5 4.5l15 15"),
  clock: `<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2" fill="none"/><path d="M12 7v5l3 2" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  spinner: `<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2" fill="none" stroke-opacity=".25"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="0.8s" repeatCount="indefinite"/></path>`,
  info: P("M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01"),
  alert: P("M12 3 2 20h20L12 3ZM12 9v5M12 17h.01"),
  link: P("M9 15a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1M15 9a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1"),
  inbox: P("M3 13h5l2 3h4l2-3h5M3 13l3-9h12l3 9v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6Z"),
  key: `<circle cx="8" cy="15" r="4" stroke="currentColor" stroke-width="2" fill="none"/><path d="M11 12l9-9m-4 4 2 2" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  list: P("M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"),
  settings: P("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z") + `<path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1l-.4-2.4H9.5l-.4 2.4a7 7 0 0 0-1.7 1l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.4 2.4h4l.4-2.4a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5c.06-.33.1-.66.1-1Z" stroke="currentColor" stroke-width="2" fill="none"/>`,
  star: P("M12 3l2.9 6 6.1.9-4.4 4.3 1 6.1L12 17.8 6.4 20.3l1-6.1L3 9.9 9.1 9 12 3Z"),
  at: `<circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="2" fill="none"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  users: P("M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5M17 4a4 4 0 0 1 0 7.5M22 21c0-2.6-1.8-4.5-4.5-5.2"),
  phone: `<rect x="7" y="2.5" width="10" height="19" rx="2.2" stroke="currentColor" stroke-width="2" fill="none"/>` + P("M11 18.5h2"),
  monitor: `<rect x="3" y="4" width="18" height="12" rx="2" stroke="currentColor" stroke-width="2" fill="none"/>` + P("M8 20h8M12 16v4"),
  globe: `<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2" fill="none"/>` + P("M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3Z"),
};
export function icon(name, opts = {}) {
  const body = ICONS[name] || '';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (opts.class) svg.setAttribute('class', opts.class);
  if (opts.size) { svg.setAttribute('width', opts.size); svg.setAttribute('height', opts.size); }
  svg.innerHTML = body;  // svg static de încredere
  return svg;
}
// icon ca string html (pentru a o insera în svg-uri mai mari, ex. sticker)
export const iconHtml = (name) => ICONS[name] || '';

/* ---------- logo Cloudify (imaginea originală) ---------- */
export function brandLogo(variant = 'nav') {
  return el('img', { class: 'brand-logo brand-logo-' + variant, attrs: { src: new URL('../img/logo-web.png', import.meta.url).href, alt: 'Cloudify', width: '640', height: '422', decoding: 'async' } });
}
function escapeXml(s) { return String(s).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])); }

/* ---------- badge-uri ---------- */
export function badgeAdmin() {
  const b = el('span', { class: 'badge badge-admin', attrs: { role: 'img', 'aria-label': 'Admin' }, title: 'Administrator' });
  b.appendChild(icon('shield', { size: 11 }));
  b.appendChild(document.createTextNode('ADMIN'));
  return b;
}
function rosettePath(cx, cy, R, r, n) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const am = ((i + 0.5) / n) * Math.PI * 2;
    const p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r];
    const pc = [cx + Math.cos(am) * R, cy + Math.sin(am) * R];
    if (i === 0) d += `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}`;
    d += `Q${pc[0].toFixed(1)} ${pc[1].toFixed(1)} ${p0[0].toFixed(1)} ${p0[1].toFixed(1)}`;
  }
  return d + 'Z';
}
export function badgeVerified() {
  const wrap = el('span', { class: 'badge badge-verified', attrs: { role: 'img', 'aria-label': 'Verificat' }, title: 'Utilizator verificat' });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('class', 'rosette');
  svg.innerHTML = `<path class="petal" d="${rosettePath(10, 10, 9.6, 7.4, 12)}"/><path class="check" d="M6.5 10.2l2.4 2.4 4.6-4.8"/>`;
  wrap.appendChild(svg);
  return wrap;
}
// Primește lista badges (["admin","verified"]) și returnează un container.
export function badgesFor(badges = []) {
  const row = el('span', { class: 'badge-row' });
  if (badges.includes('admin')) row.appendChild(badgeAdmin());
  if (badges.includes('verified')) row.appendChild(badgeVerified());
  return row;
}
// nume de utilizator + badge-uri, ca în navbar/carduri
export function userChip(username, badges = [], { withAt = true } = {}) {
  const span = el('span', { class: 'by' });
  if (username) {
    span.appendChild(document.createTextNode(withAt ? '@' : ''));
    const u = el('span', { class: 'uname-inline', text: username });
    span.appendChild(u);
    span.appendChild(badgesFor(badges));
  } else {
    span.appendChild(document.createTextNode('Anonim'));
  }
  return span;
}

/* ---------- tooltips ---------- */
let tipEl = null;
export function attachTips(root = document) {
  root.querySelectorAll('.badge[aria-label], [data-tip]').forEach(n => {
    if (n.dataset.tipBound) return;
    n.dataset.tipBound = '1';
    const show = (e) => {
      const txt = n.getAttribute('aria-label') || n.dataset.tip;
      if (!txt) return;
      tipEl = el('div', { class: 'tip', text: txt });
      document.body.appendChild(tipEl);
      const r = n.getBoundingClientRect();
      tipEl.style.left = Math.min(window.innerWidth - 250, r.left) + 'px';
      tipEl.style.top = (r.bottom + 6) + 'px';
    };
    const hide = () => { if (tipEl) { tipEl.remove(); tipEl = null; } };
    n.addEventListener('mouseenter', show);
    n.addEventListener('mouseleave', hide);
    n.addEventListener('focus', show);
    n.addEventListener('blur', hide);
  });
}

/* ---------- toast ---------- */
let toastWrap = null;
export function toast(msg, type = 'info', ms = 3600) {
  if (!toastWrap) {
    toastWrap = el('div', { class: 'toast-wrap', attrs: { role: 'region', 'aria-live': 'polite', 'aria-label': 'Notificări' } });
    document.body.appendChild(toastWrap);
  }
  const iconName = type === 'err' ? 'alert' : type === 'ok' ? 'check' : 'info';
  const t = el('div', { class: 'toast' + (type === 'err' ? ' err' : '') }, [
    el('span', { class: 't-ico' }, [icon(iconName, { size: 18 })]),
    el('div', { class: 't-body', text: msg }),
  ]);
  toastWrap.appendChild(t);
  const kill = () => { t.classList.add('leaving'); setTimeout(() => t.remove(), 250); };
  t.addEventListener('click', kill);
  setTimeout(kill, ms);
}

/* ---------- modal ---------- */
let modalStack = [];
export function openModal({ title = '', body, actions = [], onClose } = {}) {
  const back = el('div', { class: 'modal-back', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': title } });
  const modal = el('div', { class: 'modal' });
  const head = el('div', { class: 'modal-head' }, [el('h3', { text: title }), (() => { const x = el('button', { class: 'icon-btn', attrs: { 'aria-label': 'Închide' }, onclick: () => close() }, [icon('close')]); return x; })()]);
  const bodyEl = el('div', { class: 'modal-body' });
  if (typeof body === 'string') bodyEl.textContent = body; else if (body) bodyEl.appendChild(body);
  modal.appendChild(head); modal.appendChild(bodyEl);
  if (actions.length) {
    const foot = el('div', { class: 'modal-foot' });
    actions.forEach(a => foot.appendChild(a.nodeType ? a : el('button', { class: 'btn ' + (a.kind || ''), text: a.label, onclick: () => { if (a.onClick) a.onClick({ close }); else close(); } })));   // fără onClick = „Renunță/Închide”
    modal.appendChild(foot);
  }
  back.appendChild(modal);
  document.body.appendChild(back);
  modalStack.push(back);
  const onKey = (e) => { if (e.key === 'Escape' && modalStack[modalStack.length - 1] === back) close(); };
  const close = () => {
    document.removeEventListener('keydown', onKey);
    back.remove(); modalStack = modalStack.filter(b => b !== back); if (onClose) onClose();
  };
  back.addEventListener('click', e => { if (e.target === back) close(); });
  document.addEventListener('keydown', onKey);
  // focus primul element focabil
  setTimeout(() => { const f = modal.querySelector('input,textarea,button'); f && f.focus(); }, 30);
  return { close, body: bodyEl, modal };
}
export function closeModal() { const top = modalStack.pop(); if (top) top.remove(); }

/* ---------- drawer dreapta ---------- */
export function openDrawer({ title = '', body }) {
  const back = el('div', { class: 'drawer-back' });
  const drawer = el('aside', { class: 'drawer', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': title } });
  const head = el('div', { class: 'drawer-head' }, [el('h3', { text: title }), el('button', { class: 'icon-btn', attrs: { 'aria-label': 'Închide' }, onclick: () => close() }, [icon('close')])]);
  const bodyEl = el('div', { class: 'drawer-body' });
  if (typeof body === 'string') bodyEl.textContent = body; else if (body) bodyEl.appendChild(body);
  drawer.appendChild(head); drawer.appendChild(bodyEl);
  back.appendChild(drawer);
  document.body.appendChild(back);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const close = () => { document.removeEventListener('keydown', onKey); back.remove(); };
  back.addEventListener('click', e => { if (e.target === back) close(); });
  document.addEventListener('keydown', onKey);
  return { close, body: bodyEl };
}

/* ---------- confirm ---------- */
export function confirmDialog({ title = 'Sigur?', message = '', confirmLabel = 'Confirmă', danger = true } = {}) {
  return new Promise(resolve => {
    const m = openModal({
      title,
      body: el('p', { text: message }),
      actions: [
        { label: 'Renunță', kind: 'btn-ghost', onClick: ({ close }) => { close(); resolve(false); } },
        { label: confirmLabel, kind: danger ? 'btn-danger' : 'btn-primary', onClick: ({ close }) => { close(); resolve(true); } },
      ],
    });
    m.modal; // noop ref
  });
}

/* ---------- formatori ---------- */
export function formatSize(bytes) {
  if (bytes == null) return '—';
  const b = Number(bytes); if (!isFinite(b)) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0, n = b;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1).replace(/\.0$/, '')) + ' ' + u[i];
}
export function relativeTime(iso) {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(d)) return '';
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'acum câteva secunde';
  if (s < 3600) return `acum ${Math.floor(s / 60)} min`;
  if (s < 86400) return `acum ${Math.floor(s / 3600)} h`;
  if (s < 2592000) return `acum ${Math.floor(s / 86400)} zile`;
  return d.toLocaleDateString('ro-RO');
}
export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(d)) return '';
  return d.toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' });
}
export function dateOnly(iso) {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(d)) return '';
  return d.toLocaleDateString('ro-RO', { dateStyle: 'medium' });
}
export function timeUntil(iso) {
  if (!iso) return '';
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'expirat';
  const h = Math.floor(ms / 3600000);
  if (h < 1) return `${Math.floor(ms / 60000)} min`;
  if (h < 72) return `${h} h`;
  return `${Math.floor(h / 24)} zile`;
}

/* ---------- skeleton ---------- */
export function skeletonsGrid(count = 6) {
  const g = el('div', { class: 'file-grid' });
  for (let i = 0; i < count; i++) g.appendChild(el('div', { class: 'skel skel-card' }));
  return g;
}
export function skeletonLines(n = 3) {
  const w = el('div', {});
  for (let i = 0; i < n; i++) w.appendChild(el('div', { class: 'skel skel-line', style: `width:${[100, 80, 60][i % 3]}%` }));
  return w;
}
export function tableSkeleton(cols = 5, rows = 5) {
  const w = el('div', { class: 'table-wrap' });
  const t = el('table', { class: 'tbl' });
  const thead = el('thead'); const trh = el('tr');
  for (let c = 0; c < cols; c++) trh.appendChild(el('th', { text: ' ' }));
  thead.appendChild(trh); t.appendChild(thead);
  const tb = el('tbody');
  for (let r = 0; r < rows; r++) { const tr = el('tr'); for (let c = 0; c < cols; c++) tr.appendChild(el('td', {}, [el('div', { class: 'skel skel-line' })])); tb.appendChild(tr); }
  t.appendChild(tb); w.appendChild(t); return w;
}

/* ---------- count-up ---------- */
export function countUp(node, target, ms = 900) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { node.textContent = String(target); return; }
  const start = performance.now();
  const from = 0;
  const step = (now) => {
    const p = Math.min(1, (now - start) / ms);
    const eased = 1 - Math.pow(1 - p, 3);
    node.textContent = String(Math.round(from + (target - from) * eased));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- copiere ---------- */
export async function copyText(text, label = 'Copiat') {
  try {
    await navigator.clipboard.writeText(text);
    toast(label, 'ok');
  } catch {
    // fallback
    const ta = el('textarea', { attrs: { 'aria-hidden': 'true' } });
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(label, 'ok'); } catch { toast('Nu am putut copia', 'err'); }
    ta.remove();
  }
}

/* ---------- cascade enter ---------- */
export function cascadeIn(node) {
  node.classList.add('cascade');
  requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('in')));
}

/* ---------- small ui parts ---------- */
export function onlineDot(on) { return el('span', { class: 'online-dot' + (on ? ' on' : ''), attrs: { 'aria-hidden': 'true' } }); }
export function chip(label, on = false, opts = {}) { return el('button', { class: 'chip' + (on ? ' on' : ''), type: 'button', text: label, ...opts }); }
export function spinner(size = 20) { const s = icon('spinner', { size }); s.classList.add('spin'); s.style.animation = 'spin 1s linear infinite'; return s; }

/* ---------- PIN: 6 căsuțe cu salt automat ---------- */
// Returnează { wrap, getValue, setValue, setError, focus }
export function pinBoxes(onFull) {
  const wrap = el('div', { class: 'pin-row' });
  const inputs = [];
  for (let i = 0; i < 6; i++) {
    const inp = el('input', {
      class: 'pin-box', attrs: { type: 'text', inputmode: 'numeric', maxlength: '1', 'aria-label': `Cifra ${i + 1} din PIN` },
    });
    inp.addEventListener('input', () => {
      inp.value = inp.value.replace(/\D/g, '').slice(0, 1);
      if (inp.value && i < 5) inputs[i + 1].focus();
      if (inputs.every(x => x.value)) onFull && onFull();
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !inp.value && i > 0) inputs[i - 1].focus();
      if (e.key === 'ArrowLeft' && i > 0) inputs[i - 1].focus();
      if (e.key === 'ArrowRight' && i < 5) inputs[i + 1].focus();
    });
    inp.addEventListener('paste', (e) => {
      e.preventDefault();
      const txt = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6 - i);
      txt.split('').forEach((ch, j) => { if (inputs[i + j]) inputs[i + j].value = ch; });
      const last = Math.min(5, i + txt.length - 1);
      if (inputs[last]) inputs[last].focus();
      if (inputs.every(x => x.value)) onFull && onFull();
    });
    inputs.push(inp); wrap.appendChild(inp);
  }
  return {
    wrap,
    getValue: () => inputs.map(i => i.value).join(''),
    setValue: (v) => { const d = String(v).replace(/\D/g, '').slice(0, 6); inputs.forEach((inp, i) => inp.value = d[i] || ''); },
    setError: (on) => { wrap.classList.toggle('shake', on); inputs.forEach(i => i.classList.toggle('err', on)); },
    focus: () => inputs[0].focus(),
    inputs,
  };
}

/* ---------- ShareID + PIN split din text lipit ---------- */
// "123456789 482913" sau "123456789:482913" sau "123456789-482913" sau "123456789/482913"
export function splitCodeText(txt) {
  const m = String(txt).match(/(\d{9})[\s:\-/]?(\d{6})?/);
  if (!m) return null;
  return { share_id: m[1], pin: m[2] || '' };
}
