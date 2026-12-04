// admin.js — panou admin (temă inversă). Tab-uri: prezentare, utilizatori, verificări, fișiere, notificări, istoric, blocări, admini.
import * as ui from '../ui.js';
import * as api from '../api.js';
import { render as renderNotifications } from './notifications.js';

// Pe pagina de admin, profilurile se deschid în aplicația principală
const profileHref = (username) => '../#/u/' + encodeURIComponent(username);
let timers = [];                                   // intervale de reîmprospătare, oprite la schimbarea tab-ului
const stopTimers = () => { timers.forEach(clearInterval); timers = []; };
const every = (ms, fn) => { timers.push(setInterval(() => { if (!document.hidden) fn(); }, ms)); };

const EVENT_TITLES = {
  signup: 's-a înscris', upload: 'a încărcat', download: 'a descărcat', file_edit: 'a editat',
  file_delete: 'a șters', file_inexistent: 'a devenit inexistent', pin_regenerate: 'PIN regenerat',
  pin_set: 'PIN setat', pin_viewed: 'PIN vizualizat', block: 'blocare', unblock: 'deblocare',
  user_verified: 'utilizator verificat', user_unverified: 'verificare retrasă',
  admin_granted: 'admin adăugat', admin_revoked: 'admin scos',
  verification_request: 'cerere de verificare', verification_approved: 'verificare aprobată',
  verification_ignored: 'verificare ignorată', verification_rejected: 'verificare refuzată',
  integrity_error: 'eroare de integritate', page_edit: 'a modificat pagina de Descărcări', page_asset_add: 'a adăugat o imagine în pagina de Descărcări', page_asset_delete: 'a șters o imagine din pagina de Descărcări',
};
const EVENT_TYPES = Object.keys(EVENT_TITLES);

export async function render(ctx) {
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container' });

  // gard de acces: doar cine are view_all (serverul validează oricum)
  if (ctx.user && !ctx.can('view_all')) {
    c.appendChild(ui.el('div', { class: 'empty' }, [
      ui.el('div', { class: 'big', text: 'Fără acces.' }),
      ui.el('p', { text: 'Nu ai permisiunea să vezi panoul admin.' }),
      ui.el('a', { class: 'btn', attrs: { href: '../' } }, [ui.icon('cloud', { size: 18 }), document.createTextNode('Înapoi acasă')]),
    ]));
    root.appendChild(c);
    return root;
  }

  c.appendChild(ui.el('h1', { text: 'Panou admin', style: 'margin-bottom:.25rem' }));
  c.appendChild(ui.el('p', { class: 'muted', text: 'Tot ce se întâmplă pe Cloudify, într-un singur loc.', style: 'margin-bottom:1.25rem' }));

  const tabs = ui.el('div', { class: 'tabs' });
  const sections = [
    ['overview', 'Prezentare'],
    ['users', 'Utilizatori'],
    ['verificari', 'Verificări'],
    ['files', 'Fișiere'],
    ['notificari', 'Notificări'],
    ['history', 'Istoric'],
    ['blocks', 'Blocări'],
    ['appeals', 'Cereri'],
  ];
  if (ctx.can('manage_pages')) sections.push(['downloads-page', 'Pagină de Descărcări']);
  if (ctx.can('*')) sections.push(['admins', 'Admini']);
  const content = ui.el('div', { id: 'admin-content' });
  const fromHash = location.hash.replace(/^#\/?/, '');
  let current = sections.some(([id]) => id === fromHash) ? fromHash : 'overview';

  sections.forEach(([id, label]) => {
    const t = ui.el('button', { class: 'tab' + (id === current ? ' active' : ''), type: 'button', text: label, attrs: { 'data-tab': id }, onclick: () => {
      current = id;
      tabs.querySelectorAll('.tab').forEach(x => x.classList.remove('active')); t.classList.add('active');
      window.history.replaceState(null, '', location.pathname + '#' + id);   // fără hashchange => fără re-randare completă
      load();
    } });
    tabs.appendChild(t);
  });
  c.appendChild(tabs);
  c.appendChild(content);
  root.appendChild(c);
  // insigna cu numărul de cereri de verificare în așteptare
  api.adminVerifications('pending').then(({ requests }) => {
    if (!requests.length) return;
    const tab = tabs.querySelector('[data-tab="verificari"]');
    if (tab) tab.appendChild(ui.el('span', { class: 'dot-count', text: String(requests.length) }));
  }).catch(() => {});

  let loadSeq = 0;                                  // ignoră răspunsurile întârziate când schimbi tab-ul repede
  async function load() {
    const my = ++loadSeq;
    stopTimers();
    clear(content);
    const wrap = ui.el('div', { class: 'view' });
    content.appendChild(wrap);
    // Indicator imediat: cât timp serverul răspunde (poate fi în hibernare), pagina nu mai rămâne goală
    const hint = ui.el('small', { class: 'muted', text: '' });
    const loader = ui.el('div', { class: 'admin-loading', attrs: { role: 'status' } }, [ui.spinner(24), ui.el('span', { text: 'Se încarcă datele…' }), hint]);
    wrap.appendChild(loader);
    const slow = setTimeout(() => { hint.textContent = 'Serverul se trezește, mai durează puțin…'; }, 6000);
    try {
      let node;
      if (current === 'overview') node = await overview(ctx);
      else if (current === 'users') node = await users(ctx);
      else if (current === 'verificari') node = await verifications(ctx);
      else if (current === 'notificari') node = await renderNotifications({ ...ctx, embedded: true });
      else if (current === 'files') node = await files(ctx);
      else if (current === 'history') node = await historyTab(ctx);
      else if (current === 'blocks') node = await blocks(ctx);
      else if (current === 'appeals') node = await appealsTab(ctx);
      else if (current === 'downloads-page') node = await downloadsPage(ctx);
      else if (current === 'admins') node = await admins(ctx);
      if (my !== loadSeq) return;
      clearTimeout(slow); loader.remove();
      if (node) { wrap.appendChild(node); ui.cascadeIn(wrap); ui.attachTips(wrap); }
    } catch (e) {
      if (my !== loadSeq) return;
      clearTimeout(slow); loader.remove();
      wrap.appendChild(ui.el('div', { class: 'empty' }, [ui.el('div', { class: 'big', text: 'Ceva nu a mers.' }), ui.el('p', { text: (e && e.message) || 'Încearcă din nou.' }),
        ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => load() }, [ui.icon('refresh', { size: 16 }), document.createTextNode('Reîncearcă')])]));
    } finally { clearTimeout(slow); }
  }
  load();
  return root;
}
function clear(n) { while (n && n.firstChild) n.removeChild(n.firstChild); }

/* ---------- 1. Prezentare ---------- */
async function overview(ctx) {
  const wrap = ui.el('div', {});
  wrap.appendChild(ui.skeletonLines(2));
  const [usersRes, filesRes, verRes] = await Promise.all([
    api.adminUsers(false).catch(() => ({ users: [], total: 0, online_count: 0 })),
    api.adminFiles().catch(() => ({ files: [] })),
    api.adminVerifications('pending').catch(() => ({ requests: [] })),
  ]);
  clear(wrap);
  const downloads = filesRes.files.reduce((s, f) => s + (f.download_count || 0), 0);
  const grid = ui.el('div', { class: 'grid cols-4', style: 'margin-bottom:1.5rem' });
  const live = statCard('Live acum', usersRes.online_count ?? usersRes.users.filter(u => u.online).length, true);
  const total = statCard('Utilizatori', usersRes.total ?? usersRes.users.length);
  grid.append(live.card, total.card, statCard('Fișiere', filesRes.files.length).card, statCard('Descărcări', downloads).card);
  wrap.appendChild(grid);

  const cols = ui.el('div', { class: 'grid cols-2', style: 'align-items:start' });
  const onlineCard = ui.el('div', { class: 'card' });
  onlineCard.appendChild(ui.el('h3', { text: 'Cine e live', style: 'margin-bottom:.6rem' }));
  const onlineList = ui.el('div', { class: 'stack' });
  onlineCard.appendChild(onlineList);
  cols.appendChild(onlineCard);

  const pendCard = ui.el('div', { class: 'card' });
  pendCard.appendChild(ui.el('h3', { text: 'Verificări în așteptare', style: 'margin-bottom:.6rem' }));
  if (!verRes.requests.length) pendCard.appendChild(ui.el('p', { class: 'muted', text: 'Nicio cerere nouă.' }));
  verRes.requests.slice(0, 5).forEach(r => pendCard.appendChild(ui.el('div', { class: 'by', style: 'padding:.3rem 0;border-bottom:1px solid var(--ink-line)' }, [
    ui.el('a', { text: '@' + r.username, attrs: { href: profileHref(r.username) } }), document.createTextNode(' · ' + ui.relativeTime(r.created_at)),
  ])));
  if (verRes.requests.length) pendCard.appendChild(ui.el('button', { class: 'btn btn-sm btn-primary', style: 'margin-top:.6rem', onclick: () => document.querySelector('[data-tab="verificari"]').click() }, [document.createTextNode('Deschide cererile')]));
  cols.appendChild(pendCard);
  wrap.appendChild(cols);

  const paintOnline = (users) => {
    clear(onlineList);
    const on = users.filter(u => u.online);
    if (!on.length) { onlineList.appendChild(ui.el('p', { class: 'muted', text: 'Nimeni nu e live chiar acum.' })); return; }
    on.forEach(u => {
      const line = ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem;align-items:center' });
      line.appendChild(ui.onlineDot(true));
      line.appendChild(ui.el('a', { text: '@' + u.username, attrs: { href: profileHref(u.username) } }));
      line.appendChild(ui.badgesFor(badgesForUser(u)));
      onlineList.appendChild(line);
    });
    ui.attachTips(onlineList);
  };
  paintOnline(usersRes.users);

  // reîmprospătare automată la 30s: numărul de utilizatori live și lista lor
  every(30000, async () => {
    try {
      const r = await api.adminUsers(false);
      live.set(r.online_count ?? r.users.filter(u => u.online).length);
      total.set(r.total ?? r.users.length);
      paintOnline(r.users);
    } catch { /* următoarea încercare */ }
  });
  return wrap;
}
function statCard(label, value, pulse = false) {
  const card = ui.el('div', { class: 'card center' });
  const head = ui.el('div', { class: 'muted', style: 'font-size:.85rem;text-transform:uppercase;letter-spacing:.03em' });
  if (pulse) head.appendChild(ui.onlineDot(true));
  head.appendChild(document.createTextNode(label));
  card.appendChild(head);
  const num = ui.el('div', { class: 'stat-big', text: '0' });
  card.appendChild(num);
  ui.countUp(num, value);
  return { card, set: (v) => { num.textContent = String(v); } };
}

/* ---------- 2. Utilizatori ---------- */
async function users(ctx) {
  const wrap = ui.el('div', {});
  let onlineOnly = false, query = '', all = [], meta = { total: 0, online_count: 0 };
  const bar = ui.el('div', { class: 'by', style: 'display:flex;gap:.6rem;align-items:center;margin-bottom:1rem;flex-wrap:wrap' });
  const search = ui.el('input', { class: 'input', attrs: { type: 'search', placeholder: 'Caută după @username, email, #ID…', 'aria-label': 'Caută utilizatori' }, style: 'max-width:320px' });
  const onlyChip = ui.el('button', { class: 'chip', type: 'button', text: 'Doar online', onclick: () => { onlineOnly = !onlineOnly; onlyChip.classList.toggle('on', onlineOnly); paint(); } });
  const counter = ui.el('span', { class: 'muted' });
  bar.append(search, onlyChip, counter);
  wrap.appendChild(bar);
  const out = ui.el('div');
  wrap.appendChild(out);

  const matches = (u) => {
    if (onlineOnly && !u.online) return false;
    const q = query.trim().toLowerCase().replace(/^@/, '');
    if (!q) return true;
    return [u.username, u.email, u.public_id, u.first_name, u.last_name].some(v => v && String(v).toLowerCase().includes(q));
  };
  function paint() {
    clear(out);
    const list = all.filter(matches);
    counter.textContent = `${list.length} afișați · ${meta.online_count} live · ${meta.total} în total`;
    if (!list.length) { out.appendChild(ui.el('div', { class: 'empty', text: all.length ? 'Niciun utilizator pentru filtrul ales.' : 'Niciun utilizator încă.' })); return; }
    const tbl = ui.el('div', { class: 'table-wrap' });
    const t = ui.el('table', { class: 'tbl' });
    const cols = ['#ID', 'Username', 'Email', 'Nume', 'Rol', 'Badge-uri', 'IP', 'Acțiuni'];
    t.appendChild(ui.el('thead', {}, [ui.el('tr', {}, cols.map(c => ui.el('th', { text: c })))]));
    const tb = ui.el('tbody');
    list.forEach(u => tb.appendChild(userRow(u, ctx, reload)));
    t.appendChild(tb); tbl.appendChild(t); out.appendChild(tbl);
    ui.attachTips(out);
  }
  async function reload(showSkeleton = false) {
    if (showSkeleton) { clear(out); out.appendChild(ui.tableSkeleton(7, 5)); }
    try {
      const r = await api.adminUsers(false);
      all = r.users; meta = { total: r.total ?? r.users.length, online_count: r.online_count ?? r.users.filter(u => u.online).length };
      paint();
    } catch (e) { clear(out); out.appendChild(ui.el('div', { class: 'empty', text: (e && e.message) || 'Nu am putut încărca utilizatorii.' })); }
  }
  search.addEventListener('input', ui.debounce(() => { query = search.value; paint(); }, 150));
  await reload(true);
  every(30000, () => reload(false));
  return wrap;
}
function userRow(u, ctx, reload) {
  const tr = ui.el('tr');
  tr.appendChild(ui.el('td', { class: 'mono', text: u.public_id }));
  const un = ui.el('td');
  const line = ui.el('div', { class: 'by', style: 'display:flex;gap:.3rem;align-items:center' });
  line.appendChild(ui.onlineDot(u.online));
  line.appendChild(ui.el('a', { text: '@' + u.username, attrs: { href: profileHref(u.username) } }));
  un.appendChild(line); tr.appendChild(un);
  tr.appendChild(ui.el('td', { text: u.email }));
  tr.appendChild(ui.el('td', { text: [u.first_name, u.last_name].filter(Boolean).join(' ') || '—' }));
  tr.appendChild(ui.el('td', { text: roleLabel(u.role) }));
  tr.appendChild(ui.el('td', {}, [ui.badgesFor(badgesForUser(u))]));
  // IP (expandabil)
  const ipCell = ui.el('td');
  const lastIp = u.last_ip || '—';
  ipCell.appendChild(ui.el('div', { text: lastIp, class: lastIp === 'ascuns' ? 'muted' : 'mono' }));
  if (u.ips && u.ips.length > 1) {
    const exp = ui.el('button', { class: 'link-btn', text: u.ips.length + ' IP-uri', style: 'font-size:.82rem' });
    let open = false;
    const list = ui.el('div', { class: 'mono muted', style: 'font-size:.8rem;display:none' });
    u.ips.forEach(ip => list.appendChild(ui.el('div', { text: ip })));
    exp.addEventListener('click', () => { open = !open; list.style.display = open ? 'block' : 'none'; exp.textContent = open ? 'ascunde' : u.ips.length + ' IP-uri'; });
    ipCell.appendChild(exp); ipCell.appendChild(list);
  }
  tr.appendChild(ipCell);
  // acțiuni
  const ac = ui.el('td', {});
  const actRow = ui.el('div', { class: 'by', style: 'display:flex;gap:.35rem;flex-wrap:wrap' });
  const isAdminUser = u.role === 'admin' || u.role === 'super_admin';
  const isSelf = ctx.user && u.username === ctx.user.username;
  const ipHidden = lastIp === 'ascuns';
  if (ctx.can('block') && !isAdminUser && !isSelf) {
    if (!ipHidden && u.last_ip) actRow.appendChild(ui.el('button', { class: 'btn btn-sm', onclick: () => addBlockFor('ip', u.last_ip, reload) }, [ui.icon('ban', { size: 14 }), document.createTextNode('IP')]));
    actRow.appendChild(ui.el('button', { class: 'btn btn-sm', onclick: () => addBlockFor('email', u.email, reload) }, [ui.icon('ban', { size: 14 }), document.createTextNode('Email')]));
  }
  if (ctx.can('*') && !isAdminUser) {
    if (u.verified) actRow.appendChild(ui.el('button', { class: 'btn btn-sm btn-danger', onclick: () => verifyU(u, false, reload) }, [ui.icon('close', { size: 14 }), document.createTextNode('Retrage')]));
    else actRow.appendChild(ui.el('button', { class: 'btn btn-sm btn-primary', onclick: () => verifyU(u, true, reload) }, [ui.icon('check', { size: 14 }), document.createTextNode('Verifică')]));
  }
  if (!actRow.childNodes.length) ac.appendChild(ui.el('span', { class: 'muted', text: '—' })); else ac.appendChild(actRow);
  tr.appendChild(ac);
  return tr;
}
function badgesForUser(u) { const b = []; if (u.role === 'admin' || u.role === 'super_admin') b.push('admin'); if (u.role === 'admin' || u.role === 'super_admin' || u.verified) b.push('verified'); return b; }
function roleLabel(r) { return ({ super_admin: 'Admin Suprem', admin: 'Admin', user: 'Utilizator' })[r] || r; }
// PDF-ul „DE CE AM FOST BLOCAT?” (design Cloudify, cu logo și semnătură), generat de server
async function downloadBlockPdf(r) {
  if (!r || !r.id) return;
  try { api.saveBlob(await api.adminBlockPdf(r.id), 'de-ce-am-fost-blocat' + (r.username ? '-' + r.username : '') + '.pdf'); }
  catch (e) { ui.toast((e && e.message) || 'Nu am putut genera PDF-ul.', 'err'); }
}

// Cereri de analiză trimise de conturile blocate (cele cu telefon = verificare rapidă apar primele)
async function appealsTab(ctx) {
  const wrap = ui.el('div', { class: 'stack' });
  const { appeals } = await api.adminAppeals();
  wrap.appendChild(ui.el('h2', { text: 'Cereri de analiză', style: 'margin-bottom:.2rem' }));
  wrap.appendChild(ui.el('p', { class: 'muted', text: 'Trimise de utilizatorii suspendați. Cererile cu număr de telefon cer verificare mai rapidă.' }));
  if (!appeals.length) { wrap.appendChild(ui.el('div', { class: 'empty', text: 'Nicio cerere.' })); return wrap; }
  appeals.forEach(a => {
    const card = ui.el('div', { class: 'card', attrs: { 'data-testid': 'appeal-card' } });
    const top = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center;flex-wrap:wrap' }, [
      ui.el('a', { text: '@' + a.username, attrs: { href: '../#/u/' + encodeURIComponent(a.username) } }),
      ui.el('span', { class: 'mono muted', text: a.public_id || '' }),
      a.fast ? ui.el('span', { class: 'chip on', text: 'Verificare rapidă' }) : null,
      ui.el('span', { class: 'chip', text: a.status === 'resolved' ? 'Rezolvată' : 'Deschisă' }),
      ui.el('span', { class: 'muted', style: 'margin-left:auto', text: ui.relativeTime(a.ts) }),
    ].filter(Boolean));
    card.appendChild(top);
    const dl = ui.el('dl', { class: 'spec-list', style: 'margin-top:.6rem' });
    const row = (k, v) => { if (!v) return; dl.appendChild(ui.el('dt', { text: k })); dl.appendChild(ui.el('dd', { text: v })); };
    row('Email', a.email); row('Telefon', a.phone); row('IP', a.ip); row('Mesaj', a.message); row('Notă', a.note);
    card.appendChild(dl);
    if (a.status !== 'resolved') {
      card.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', style: 'margin-top:.7rem', onclick: async () => {
        try { await api.adminResolveAppeal(a.id, ''); ui.toast('Cerere marcată ca rezolvată.', 'ok'); wrap.replaceWith(await appealsTab(ctx)); }
        catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
      } }, [document.createTextNode('Marchează rezolvată')]));
    }
    wrap.appendChild(card);
  });
  return wrap;
}

async function addBlockFor(kind, value, reload) {
  if (!value) return;
  const ok = await ui.confirmDialog({ title: 'Blochez ' + kind + '?', message: value, confirmLabel: 'Blochează', danger: true });
  if (!ok) return;
  try { const r = await api.addBlock({ kind, value, reason: 'din panou admin' }); ui.toast('Blocat.', 'ok'); await downloadBlockPdf(r); if (reload) reload(); }
  catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
}
async function verifyU(u, verified, reload) {
  try { await api.verifyUser(u.uid, verified); ui.toast(verified ? 'Verificat.' : 'Verificare retrasă.', 'ok'); if (reload) reload(); }
  catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
}

/* ---------- Verificări ---------- */
async function verifications(ctx) {
  const wrap = ui.el('div', {});
  const bar = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center;margin-bottom:1rem;flex-wrap:wrap' });
  const sel = ui.el('select', { class: 'select', style: 'max-width:220px' });
  [['pending', 'În așteptare'], ['approved', 'Aprobate'], ['rejected', 'Refuzate'], ['ignored', 'Ignorate'], ['', 'Toate']].forEach(([v, l]) => sel.appendChild(ui.el('option', { attrs: { value: v }, text: l })));
  bar.append(ui.el('span', { class: 'muted', text: 'Stare:' }), sel);
  wrap.appendChild(bar);
  const out = ui.el('div', { class: 'stack' });
  wrap.appendChild(out);
  async function load() {
    clear(out); out.appendChild(ui.skeletonLines(3));
    try {
      const { requests } = await api.adminVerifications(sel.value);
      clear(out);
      if (!requests.length) { out.appendChild(ui.el('div', { class: 'empty' }, [ui.el('div', { class: 'big', text: 'Nimic aici' }), ui.el('p', { text: 'Nu sunt cereri pentru filtrul ales.' })])); return; }
      requests.forEach(r => out.appendChild(requestCard(r, ctx, load)));
    } catch (e) { clear(out); out.appendChild(ui.el('div', { class: 'empty', text: (e && e.message) || 'Eroare.' })); }
  }
  sel.addEventListener('change', load);
  await load();
  every(30000, load);
  return wrap;
}
function requestCard(r, ctx, reload) {
  const card = ui.el('div', { class: 'card' });
  const top = ui.el('div', { class: 'by', style: 'display:flex;justify-content:space-between;gap:.5rem;flex-wrap:wrap;align-items:center' });
  top.appendChild(ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center' }, [
    ui.el('a', { text: '@' + r.username, attrs: { href: profileHref(r.username) }, style: 'font-weight:700' }),
    ui.el('span', { class: 'mono muted', text: r.public_id }),
    ui.el('span', { class: 'chip' + (r.status === 'approved' ? ' on' : ''), text: ({ pending: 'în așteptare', approved: 'aprobată', rejected: 'refuzată', ignored: 'ignorată' })[r.status] || r.status }),
  ]));
  const t = ui.el('span', { class: 'muted', style: 'font-size:.82rem', text: ui.relativeTime(r.created_at) + (r.attempt > 1 ? ` · încercarea #${r.attempt}` : '') });
  t.setAttribute('title', ui.formatDate(r.created_at));
  top.appendChild(t);
  card.appendChild(top);
  card.appendChild(ui.el('div', { class: 'mono', style: 'margin-top:.4rem', text: r.phone || '—' }));
  if (r.message) card.appendChild(ui.el('p', { class: 'desc', style: 'margin-top:.3rem', text: r.message }));
  if (r.status === 'pending' && ctx.can('handle_verification')) {
    const msg = ui.el('textarea', { class: 'textarea', attrs: { placeholder: 'Mesaj opțional pentru utilizator (apare la refuz)' }, style: 'margin-top:.6rem' });
    card.appendChild(msg);
    const btns = ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.5rem' });
    const mk = (action, label, kind, icon) => ui.el('button', { class: 'btn btn-sm ' + kind, onclick: async () => {
      try { await api.decideVerification(r.id, action, msg.value); ui.toast('Decizie trimisă.', 'ok'); reload(); }
      catch (er) { ui.toast((er && er.message) || 'Eroare.', 'err'); }
    } }, [ui.icon(icon, { size: 14 }), document.createTextNode(label)]);
    btns.append(mk('approve', 'Aprobă', 'btn-primary', 'check'), mk('ignore', 'Ignoră', '', 'info'), mk('reject', 'Refuză', 'btn-danger', 'close'));
    card.appendChild(btns);
  }
  return card;
}

/* ---------- 3. Fișiere ---------- */
async function files(ctx) {
  const wrap = ui.el('div', {});
  const out = ui.el('div');
  wrap.appendChild(out);
  async function load() {
    clear(out); out.appendChild(ui.tableSkeleton(7, 5));
    try {
      const { files: fs } = await api.adminFiles();
      clear(out);
      const tbl = ui.el('div', { class: 'table-wrap' });
      const t = ui.el('table', { class: 'tbl' });
      const cols = ['ShareID', 'Nume', 'Încărcător', 'PIN', 'Descărcări', 'Stare', 'Hash', 'Acțiuni'];
      t.appendChild(ui.el('thead', {}, [ui.el('tr', {}, cols.map(c => ui.el('th', { text: c })))]));
      const tb = ui.el('tbody');
      fs.forEach(f => tb.appendChild(fileRow(f, ctx, load)));
      t.appendChild(tb); tbl.appendChild(t); out.appendChild(tbl);
      ui.attachTips(out);
    } catch (e) { clear(out); out.appendChild(ui.el('div', { class: 'empty', text: (e && e.message) || 'Eroare.' })); }
  }
  await load();
  return wrap;
}
function fileRow(f, ctx, reload) {
  const tr = ui.el('tr');
  tr.appendChild(ui.el('td', { class: 'mono', text: f.share_id }));
  tr.appendChild(ui.el('td', { text: f.name }));
  const up = ui.el('td');
  if (f.anonymous) up.appendChild(ui.el('span', { class: 'tag-inexistent', text: 'ANONIM' }));
  else if (f.uploader_real && f.uploader_real.username) { const a = ui.el('a', { text: '@' + f.uploader_real.username, attrs: { href: profileHref(f.uploader_real.username) } }); up.appendChild(a); }
  else up.appendChild(ui.el('span', { class: 'muted', text: '—' }));
  tr.appendChild(up);
  const pinTd = ui.el('td');
  pinTd.appendChild(ui.el('span', { class: 'chip' + (f.has_pin ? ' on' : ''), text: f.has_pin ? 'da' : 'nu' }));
  if (ctx.can('view_pin')) pinTd.appendChild(ui.el('button', { class: 'link-btn', text: 'Arată', style: 'margin-left:.4rem;font-size:.82rem', onclick: () => showPin(f.share_id) }));
  tr.appendChild(pinTd);
  tr.appendChild(ui.el('td', { text: String(f.download_count || 0) }));
  const stTd = ui.el('td');
  if (f.status === 'inexistent') stTd.appendChild(ui.el('span', { class: 'tag-inexistent', text: 'Inexistent' }));
  else { stTd.appendChild(ui.el('span', { class: 'chip on', text: 'Activ' })); if (f.expires_at) stTd.appendChild(ui.el('div', { class: 'muted', style: 'font-size:.78rem', text: 'expiră în ' + ui.timeUntil(f.expires_at) })); }
  tr.appendChild(stTd);
  const hashTd = ui.el('td');
  if (f.sha256) { const h = ui.el('span', { class: 'mono muted', text: f.sha256.slice(0, 10) + '…' }); h.setAttribute('title', f.sha256); hashTd.appendChild(h); hashTd.appendChild(ui.el('button', { class: 'icon-btn btn-sm', attrs: { 'aria-label': 'Copiază hash' }, onclick: () => ui.copyText(f.sha256, 'Hash copiat') }, [ui.icon('copy', { size: 14 })])); }
  else hashTd.appendChild(ui.el('span', { class: 'muted', text: '—' }));
  tr.appendChild(hashTd);
  const ac = ui.el('td');
  const actRow = ui.el('div', { class: 'by', style: 'display:flex;gap:.35rem;flex-wrap:wrap' });
  actRow.appendChild(ui.el('button', { class: 'btn btn-sm', onclick: () => openFileDetail(f) }, [ui.icon('eye', { size: 14 }), document.createTextNode('Detalii')]));
  if (ctx.can('*') && f.status === 'active') {
    actRow.appendChild(ui.el('button', { class: 'btn btn-sm', onclick: () => regenPinAdmin(f.share_id, reload) }, [ui.icon('refresh', { size: 14 }), document.createTextNode('PIN')]));
    actRow.appendChild(ui.el('button', { class: 'btn btn-sm', onclick: () => setPinAdmin(f.share_id, reload) }, [ui.icon('key', { size: 14 }), document.createTextNode('Set')]));
    actRow.appendChild(ui.el('button', { class: 'btn btn-sm btn-danger', onclick: () => delAdmin(f, reload) }, [ui.icon('trash', { size: 14 }), document.createTextNode('Șterge')]));
  }
  ac.appendChild(actRow.childNodes.length ? actRow : ui.el('span', { class: 'muted', text: '—' }));
  tr.appendChild(ac);
  return tr;
}
async function openFileDetail(f) {
  const body = ui.el('div', { class: 'stack' });
  body.appendChild(ui.skeletonLines(3));
  const dr = ui.openDrawer({ title: f.name, body });
  try {
    const d = await api.adminFileDetail(f.share_id);
    clear(dr.body);
    dr.body.appendChild(kv('ShareID', d.share_id));
    const real = d.uploader_real || {};
    dr.body.appendChild(kv('Trimis de', (d.anonymous ? 'ANONIM — ' : '') + [real.username && '@' + real.username, real.public_id, real.email].filter(Boolean).join(' · ')));
    dr.body.appendChild(kv('Încărcat', ui.formatDate(d.created_at)));
    dr.body.appendChild(kv('Expiră', d.expires_at ? ui.formatDate(d.expires_at) : '—'));
    dr.body.appendChild(kv('Stare', d.status === 'active' ? 'activ' : 'inexistent' + (d.inexistent_reason ? ' (' + d.inexistent_reason + ')' : '')));
    dr.body.appendChild(kv('Descriere', d.description || '—'));
    dr.body.appendChild(kv('Comentariu', d.comment || '—'));
    if (d.notes) dr.body.appendChild(kv('Notițe', d.notes));
    dr.body.appendChild(ui.el('h3', { text: 'Cine a descărcat (' + (d.download_count || 0) + ')', style: 'margin:1rem 0 .4rem;font-size:1.15rem' }));
    if (!d.downloads.length) dr.body.appendChild(ui.el('p', { class: 'muted', text: 'Nimeni încă.' }));
    d.downloads.forEach(x => dr.body.appendChild(kv(ui.relativeTime(x.ts), '@' + (x.username || '?') + (x.public_id ? ' · ' + x.public_id : ''))));
  } catch (er) {
    clear(dr.body);
    dr.body.appendChild(ui.el('div', { class: 'empty', text: (er && er.message) || 'Eroare.' }));
  }
}
async function showPin(share_id) {
  try { const { pin } = await api.adminFilePin(share_id); ui.openModal({ title: 'PIN fișier', body: ui.el('div', { class: 'mono', style: 'font-size:1.6rem;text-align:center', text: pin || 'fără PIN' }), actions: [{ label: 'Copiază', kind: 'btn-primary', onClick: ({ close }) => { if (pin) ui.copyText(pin, 'PIN copiat'); close(); } }, { label: 'Închide', kind: 'btn-ghost' }] }); }
  catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
}
async function regenPinAdmin(share_id, reload) {
  const ok = await ui.confirmDialog({ title: 'Regenerează PIN?', confirmLabel: 'Regenerează', danger: true });
  if (!ok) return;
  try { await api.changePin(share_id, 'regenerate'); ui.toast('PIN regenerat.', 'ok'); if (reload) reload(); }
  catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
}
function setPinAdmin(share_id, reload) {
  const pin = ui.pinBoxes();
  ui.openModal({ title: 'Setează PIN', body: ui.el('div', { class: 'field' }, [ui.el('label', { text: 'PIN nou (6 cifre)' }), pin.wrap]), actions: [{ label: 'Renunță', kind: 'btn-ghost' }, { label: 'Setează', kind: 'btn-primary', onClick: async ({ close }) => { const v = pin.getValue(); if (!/^\d{6}$/.test(v)) { pin.setError(true); ui.toast('6 cifre.', 'err'); return; } try { await api.changePin(share_id, 'set', v); ui.toast('PIN setat.', 'ok'); close(); if (reload) reload(); } catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); } } }] });
}
async function delAdmin(f, reload) {
  const ok = await ui.confirmDialog({ title: 'Ștergi fișierul?', message: f.name, confirmLabel: 'Șterge', danger: true });
  if (!ok) return;
  try { await api.deleteFile(f.share_id); ui.toast('Șters.', 'ok'); if (reload) reload(); }
  catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
}

/* ---------- 4. Istoric ---------- */
async function historyTab(ctx) {
  const wrap = ui.el('div', {});
  const bar = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center;margin-bottom:1rem;flex-wrap:wrap' });
  const sel = ui.el('select', { class: 'select', style: 'max-width:220px' });
  sel.appendChild(ui.el('option', { attrs: { value: '' }, text: 'Toate evenimentele' }));
  EVENT_TYPES.forEach(t => sel.appendChild(ui.el('option', { attrs: { value: t }, text: EVENT_TITLES[t] })));
  bar.appendChild(ui.el('span', { class: 'muted', text: 'Tip:' })); bar.appendChild(sel);
  wrap.appendChild(bar);
  const out = ui.el('div');
  wrap.appendChild(out);
  async function load() {
    clear(out); out.appendChild(ui.tableSkeleton(4, 6));
    try {
      const { events } = await api.adminHistory(sel.value || '', 100);
      clear(out);
      const list = ui.el('div', { class: 'stack' });
      events.forEach(e => list.appendChild(eventRow(e)));
      out.appendChild(list);
    } catch (er) { clear(out); out.appendChild(ui.el('div', { class: 'empty', text: (er && er.message) || 'Eroare.' })); }
  }
  sel.addEventListener('change', load);
  load();
  return wrap;
}
function eventRow(e) {
  const r = ui.el('div', { class: 'card', attrs: { role: 'button', tabindex: '0' }, onclick: () => openEvent(e), style: 'cursor:pointer' });
  const top = ui.el('div', { class: 'by', style: 'display:flex;justify-content:space-between;gap:.5rem;align-items:center' });
  const left = ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem;align-items:center' });
  left.appendChild(typeIcon(e.type));
  const actor = e.actor && e.actor.username ? '@' + e.actor.username : 'sistem';
  left.appendChild(ui.el('strong', { text: actor }));
  left.appendChild(ui.el('span', { class: 'muted', text: EVENT_TITLES[e.type] || e.type }));
  if (e.file_name) left.appendChild(ui.el('span', { class: 'muted', text: '· ' + e.file_name }));
  top.appendChild(left);
  const t = ui.el('span', { class: 'muted', style: 'font-size:.82rem', text: ui.relativeTime(e.ts) });
  t.setAttribute('title', ui.formatDate(e.ts));
  top.appendChild(t);
  r.appendChild(top);
  return r;
}
function typeIcon(type) {
  const map = { signup: 'user', upload: 'upload', download: 'download', file_edit: 'edit', file_delete: 'trash', file_inexistent: 'alert', pin_regenerate: 'refresh', pin_set: 'key', pin_viewed: 'eye', block: 'ban', unblock: 'shield', user_verified: 'check', user_unverified: 'close', admin_granted: 'shield', admin_revoked: 'shield', verification_request: 'info', verification_approved: 'check', verification_ignored: 'info', verification_rejected: 'alert', integrity_error: 'alert' };
  return ui.icon(map[type] || 'list', { size: 16 });
}
async function openEvent(e) {
  const body = ui.el('div', { class: 'stack' });
  body.appendChild(ui.skeletonLines(3));
  const dr = ui.openDrawer({ title: EVENT_TITLES[e.type] || e.type, body });
  try {
    const d = await api.adminHistoryDetail(e.id);
    clear(dr.body);
    dr.body.appendChild(kv('Tip', EVENT_TITLES[d.type] || d.type));
    dr.body.appendChild(kv('Când', ui.formatDate(d.ts)));
    const actor = d.actor || {};
    const actorText = [actor.email, actor.public_id].filter(Boolean).join(' · ') || 'sistem';
    dr.body.appendChild(kv('Actor', actorText));
    if (d.file_name) dr.body.appendChild(kv('Fișier', d.file_name));
    if (d.ip != null) dr.body.appendChild(kv('IP', String(d.ip)));
    if (d.ua) dr.body.appendChild(kv('User-agent', d.ua));
    if (d.meta && Object.keys(d.meta).length) dr.body.appendChild(kv('Meta', JSON.stringify(d.meta)));
    if (d.type === 'verification_request' && d.verification) {
      dr.body.appendChild(ui.el('div', { class: 'punch-line', style: 'margin:.6rem 0' }));
      dr.body.appendChild(ui.el('h3', { text: 'Cerere de verificare', style: 'margin-bottom:.4rem' }));
      dr.body.appendChild(kv('Telefon', d.verification.phone || '—'));
      if (d.verification.message) dr.body.appendChild(kv('Mesaj', d.verification.message));
      if (d.verification.status === 'pending') {
        const msg = ui.el('textarea', { class: 'textarea', attrs: { placeholder: 'Mesaj opțional pentru utilizator' } });
        dr.body.appendChild(ui.el('div', { class: 'field' }, [ui.el('label', { text: 'Mesaj' }), msg]));
        const rid = d.meta && d.meta.request_id;
        const btns = ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem;flex-wrap:wrap' });
        const mk = (action, label, kind) => ui.el('button', { class: 'btn btn-sm ' + kind, onclick: async () => { try { await api.decideVerification(rid, action, msg.value); ui.toast('Decizie trimisă.', 'ok'); dr.close(); } catch (er) { ui.toast((er && er.message) || 'Eroare.', 'err'); } } }, [document.createTextNode(label)]);
        btns.append(mk('approve', 'Aprobă', 'btn-primary'), mk('ignore', 'Ignoră', 'btn'), mk('reject', 'Refuză', 'btn-danger'));
        dr.body.appendChild(btns);
      } else {
        dr.body.appendChild(kv('Stare', d.verification.status));
      }
    }
    ui.attachTips(dr.body);
  } catch (er) {
    clear(dr.body);
    dr.body.appendChild(ui.el('div', { class: 'empty', text: (er && er.message) || 'Eroare.' }));
  }
}
function kv(k, v) {
  const row = ui.el('div', { class: 'by', style: 'display:grid;grid-template-columns:110px 1fr;gap:.5rem;padding:.25rem 0;border-bottom:1px solid var(--ink-line)' });
  row.appendChild(ui.el('span', { class: 'muted', text: k }));
  const val = ui.el('span', { style: 'word-break:break-word' });
  if (k === 'IP' || k === 'User-agent' || k === 'Meta') val.classList.add('mono');
  val.textContent = v; // textContent — date de la server, dar sigure de afișat ca text
  row.appendChild(val);
  return row;
}

/* ---------- 5. Blocări ---------- */
async function blocks(ctx) {
  const wrap = ui.el('div', { class: 'blk' });

  // --- formular compact: tipul (email / IP) se recunoaște automat din valoare ---
  const form = ui.el('form', { class: 'card blk-form', attrs: { novalidate: 'true' } });
  form.appendChild(ui.el('h3', { text: 'Adaugă blocare' }));
  const fields = ui.el('div', { class: 'blk-fields' });
  const valI = ui.el('input', { class: 'input', attrs: { placeholder: 'email sau adresă IP', required: true, autocomplete: 'off', 'aria-label': 'Email sau IP' } });
  const reasonI = ui.el('input', { class: 'input', attrs: { placeholder: 'motiv (opțional)', maxlength: '200', 'aria-label': 'Motiv' } });
  const addBtn = ui.el('button', { class: 'btn btn-primary', type: 'submit' }, [ui.icon('ban', { size: 16 }), document.createTextNode('Blochează')]);
  fields.append(field('Email sau IP', valI), field('Motiv', reasonI), ui.el('div', { class: 'field blk-submit' }, [ui.el('label', { html: '&nbsp;' }), addBtn]));
  form.appendChild(fields);
  wrap.appendChild(form);

  // --- listă ---
  const card = ui.el('div', { class: 'card blk-list-card' });
  const title = ui.el('h3', { text: 'Blocări active' });
  const count = ui.el('span', { class: 'blk-count', text: '' });
  card.appendChild(ui.el('div', { class: 'blk-title' }, [title, count]));
  const listWrap = ui.el('div');
  card.appendChild(listWrap);
  wrap.appendChild(card);

  const kindOf = (v) => (v.includes('@') ? 'email' : 'ip');
  const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const validIp = (v) => /^(\d{1,3}\.){3}\d{1,3}$/.test(v) || (/^[0-9a-f:]+$/i.test(v) && v.includes(':'));

  async function load() {
    clear(listWrap); listWrap.appendChild(ui.skeletonLines(3));
    try {
      const { blocks: bs } = await api.adminBlocks();
      clear(listWrap);
      bs.sort((x, y) => String(y.created_at || '').localeCompare(String(x.created_at || '')));
      count.textContent = bs.length ? String(bs.length) : '';
      if (!bs.length) { listWrap.appendChild(ui.el('div', { class: 'empty', text: 'Nicio blocare activă.' })); return; }
      const list = ui.el('div', { class: 'blk-table', attrs: { role: 'table' } });
      list.appendChild(ui.el('div', { class: 'blk-row blk-head', attrs: { role: 'row' } }, [
        ui.el('div', { text: 'Email / IP', attrs: { role: 'columnheader' } }), ui.el('div', { text: 'Motiv', attrs: { role: 'columnheader' } }),
        ui.el('div', { text: 'Data', attrs: { role: 'columnheader' } }), ui.el('div', { text: 'Acțiuni', attrs: { role: 'columnheader' }, class: 'blk-actions-h' }),
      ]));
      bs.forEach(b => {
        const actions = ui.el('div', { class: 'blk-actions' });
        actions.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', attrs: { 'data-testid': 'block-pdf' }, onclick: () => downloadBlockPdf({ id: b.id, username: null }) }, [ui.icon('download', { size: 14 }), document.createTextNode('PDF')]));
        if (ctx.can('unblock')) actions.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', attrs: { 'aria-label': 'Deblochează ' + b.value }, onclick: () => unblock(b.id, b.value) }, [ui.icon('close', { size: 14 }), document.createTextNode('Deblochează')]));
        list.appendChild(ui.el('div', { class: 'blk-row', attrs: { role: 'row' } }, [
          ui.el('div', { class: 'blk-val mono', text: b.value, attrs: { role: 'cell', 'data-label': 'Email / IP' } }),
          ui.el('div', { class: 'blk-reason' + (b.reason ? '' : ' muted'), text: b.reason || '—', attrs: { role: 'cell', 'data-label': 'Motiv' } }),
          ui.el('div', { class: 'blk-date muted', text: b.created_at ? ui.formatDate(b.created_at) : '—', attrs: { role: 'cell', 'data-label': 'Data' } }),
          ui.el('div', { attrs: { role: 'cell' } }, [actions]),
        ]));
      });
      listWrap.appendChild(list);
    } catch (e) { clear(listWrap); listWrap.appendChild(ui.el('div', { class: 'empty', text: (e && e.message) || 'Eroare.' })); }
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const value = valI.value.trim().toLowerCase();
    const kind = kindOf(value);
    if (!value || (kind === 'email' ? !validEmail(value) : !validIp(value))) { ui.toast('Scrie un email valid sau o adresă IP validă.', 'err'); valI.focus(); return; }
    addBtn.disabled = true;
    try { const r = await api.addBlock({ kind, value, reason: reasonI.value.trim() }); ui.toast('Blocat. Descarc PDF-ul „De ce am fost blocat?”…', 'ok'); valI.value = ''; reasonI.value = ''; await downloadBlockPdf(r); load(); }
    catch (er) { ui.toast((er && er.message) || 'Eroare.', 'err'); }
    finally { addBtn.disabled = false; }
  });
  async function unblock(id, value) {
    const ok = await ui.confirmDialog({ title: 'Deblochez?', message: value, confirmLabel: 'Deblochează', danger: true });
    if (!ok) return;
    try { await api.removeBlock(id); ui.toast('Deblocat.', 'ok'); load(); }
    catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
  }
  load();
  return wrap;
}

/* ---------- Pagină de Descărcări: editor de cod HTML (se salvează în Firebase și apare exact așa pe pagina publică) ---------- */
async function downloadsPage(ctx) {
  const data = await api.adminPageGet();
  const MAX = data.max_bytes || 900000;
  const wrap = ui.el('div', { class: 'dlp' });
  let saved = data.html || '', dirty = false;

  const head = ui.el('div', { class: 'card dlp-head' });
  const info = ui.el('div', { class: 'dlp-info' });
  const title = ui.el('h3', { text: 'Pagina de Descărcări' });
  const stat = ui.el('p', { class: 'muted dlp-stat' });
  info.append(title, ui.el('p', { class: 'muted', text: 'Scrie aici o pagină HTML completă (cu CSS și JavaScript). Se salvează în Firebase și se deschide exact așa, cu tot designul și toate funcțiile, pe pagina publică de Descărcări. Dacă e goală, pagina rămâne albă.' }), stat);
  const actions = ui.el('div', { class: 'dlp-actions' });
  const saveBtn = ui.el('button', { class: 'btn btn-primary', type: 'button', attrs: { 'data-testid': 'dlp-save' } }, [ui.icon('check', { size: 16 }), document.createTextNode('Salvează')]);
  const openA = ui.el('a', { class: 'btn', attrs: { href: '../download.html', target: '_blank', rel: 'noopener' } }, [ui.icon('eye', { size: 16 }), document.createTextNode('Deschide pagina')]);
  const fileIn = ui.el('input', { attrs: { type: 'file', accept: '.html,.htm,text/html', hidden: 'true' } });
  const loadBtn = ui.el('button', { class: 'btn', type: 'button', onclick: () => fileIn.click() }, [ui.icon('upload', { size: 16 }), document.createTextNode('Încarcă .html')]);
  const imgBtn = ui.el('button', { class: 'btn', type: 'button', attrs: { 'data-testid': 'dlp-images' } }, [ui.icon('image', { size: 16 }), document.createTextNode('Imagini')]);
  const verBtn = ui.el('button', { class: 'btn', type: 'button' }, [ui.icon('clock', { size: 16 }), document.createTextNode('Versiuni')]);
  const clearBtn = ui.el('button', { class: 'btn', type: 'button' }, [ui.icon('trash', { size: 16 }), document.createTextNode('Golește')]);
  actions.append(saveBtn, imgBtn, openA, loadBtn, verBtn, clearBtn, fileIn);
  head.append(info, actions);
  wrap.appendChild(head);

  // comutator Cod / Previzualizare (pe ecrane mici)
  const seg = ui.el('div', { class: 'dlp-seg', attrs: { role: 'tablist' } });
  const segCode = ui.el('button', { class: 'tab active', type: 'button', text: 'Cod', attrs: { role: 'tab' } });
  const segPrev = ui.el('button', { class: 'tab', type: 'button', text: 'Previzualizare', attrs: { role: 'tab' } });
  seg.append(segCode, segPrev);
  wrap.appendChild(seg);

  const split = ui.el('div', { class: 'dlp-split show-code' });
  const codePane = ui.el('div', { class: 'dlp-pane dlp-code' });
  const gutter = ui.el('pre', { class: 'dlp-gutter', attrs: { 'aria-hidden': 'true' } });
  const ta = ui.el('textarea', { class: 'dlp-editor', attrs: { spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off', 'aria-label': 'Cod HTML', placeholder: '<!doctype html>\n<html>\n  <head><title>Descărcări</title></head>\n  <body>\n    <h1>Descarcă aplicația</h1>\n  </body>\n</html>', 'data-testid': 'dlp-editor' } });
  ta.value = saved;
  codePane.append(gutter, ta);
  const prevPane = ui.el('div', { class: 'dlp-pane dlp-prev' });
  const prevBar = ui.el('div', { class: 'dlp-prevbar' }, [ui.el('strong', { text: 'Previzualizare' }), ui.el('small', { class: 'muted', text: 'rulează izolat, ca pe pagina publică' })]);
  const reload = ui.el('button', { class: 'btn btn-sm', type: 'button' }, [ui.icon('refresh', { size: 14 }), document.createTextNode('Reîncarcă')]);
  prevBar.appendChild(reload);
  const frame = ui.el('iframe', { class: 'dlp-frame', attrs: { title: 'Previzualizare pagină de Descărcări', sandbox: 'allow-scripts allow-forms allow-popups allow-modals allow-downloads allow-presentation' } });
  prevPane.append(prevBar, frame);
  split.append(codePane, prevPane);
  wrap.appendChild(split);

  const bytes = (t) => new TextEncoder().encode(t).length;
  const paintGutter = () => { const n = ta.value.split('\n').length; let g = ''; for (let i = 1; i <= n; i++) g += i + '\n'; gutter.textContent = g; gutter.scrollTop = ta.scrollTop; };
  const paintStat = () => {
    const b = bytes(ta.value); dirty = ta.value !== saved;
    const when = data.updated_at ? 'Salvat ' + ui.formatDate(data.updated_at) + (data.updated_by ? ' de @' + data.updated_by : '') : 'Nesalvat încă';
    stat.textContent = (dirty ? '● Modificări nesalvate · ' : '') + when + ' · ' + Math.round(b / 1024) + ' KB din ' + Math.round(MAX / 1024) + ' KB';
    stat.classList.toggle('dlp-dirty', dirty); stat.classList.toggle('dlp-over', b > MAX);
  };
  const paintPrev = () => { frame.srcdoc = ta.value.trim() ? ta.value : '<!doctype html><body style="margin:0;background:#fff"></body>'; };
  let t = null;
  ta.addEventListener('input', () => { paintGutter(); paintStat(); clearTimeout(t); t = setTimeout(paintPrev, 700); });
  ta.addEventListener('scroll', () => { gutter.scrollTop = ta.scrollTop; });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {                          // Tab = indentare, nu mută focusul
      e.preventDefault(); const s0 = ta.selectionStart, e0 = ta.selectionEnd;
      ta.setRangeText('  ', s0, e0, 'end'); ta.dispatchEvent(new Event('input'));
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
  });
  reload.addEventListener('click', paintPrev);
  const setView = (v) => { split.classList.toggle('show-code', v === 'code'); split.classList.toggle('show-prev', v === 'prev'); segCode.classList.toggle('active', v === 'code'); segPrev.classList.toggle('active', v === 'prev'); if (v === 'prev') paintPrev(); };
  segCode.onclick = () => setView('code'); segPrev.onclick = () => setView('prev');

  async function save() {
    if (bytes(ta.value) > MAX) { ui.toast('Codul depășește limita de ' + Math.round(MAX / 1024) + ' KB.', 'err'); return; }
    saveBtn.disabled = true;
    try {
      const r = await api.adminPageSave(ta.value);
      saved = ta.value; data.updated_at = r.updated_at; data.updated_by = r.updated_by; paintStat();
      ui.toast('Salvat în Firebase. Pagina publică e actualizată.', 'ok');
    } catch (e) { ui.toast((e && e.message) || 'Nu am putut salva.', 'err'); }
    finally { saveBtn.disabled = false; }
  }
  saveBtn.addEventListener('click', save);
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0]; fileIn.value = ''; if (!f) return;
    if (f.size > MAX) { ui.toast('Fișierul e prea mare.', 'err'); return; }
    ta.value = await f.text(); ta.dispatchEvent(new Event('input')); paintPrev(); ui.toast('Cod încărcat în editor. Apasă „Salvează” ca să îl publici.', 'info');
  });
  clearBtn.addEventListener('click', async () => {
    if (!await ui.confirmDialog({ title: 'Golești pagina?', message: 'Editorul se golește; pagina publică devine albă după ce salvezi. Versiunea curentă rămâne în „Versiuni”.', confirmLabel: 'Golește', danger: true })) return;
    ta.value = ''; ta.dispatchEvent(new Event('input')); paintPrev();
  });
  verBtn.addEventListener('click', async () => {
    const body = ui.el('div', { class: 'dlp-vers' }, [ui.spinner(22)]);
    const m = ui.openModal({ title: 'Versiuni anterioare', body });
    try {
      const { versions } = await api.adminPageVersions(); clear(body);
      if (!versions.length) { body.appendChild(ui.el('p', { class: 'muted', text: 'Nicio versiune anterioară încă. Se păstrează ultimele 10 la fiecare salvare.' })); return; }
      versions.forEach(v => body.appendChild(ui.el('div', { class: 'dlp-ver' }, [
        ui.el('div', {}, [ui.el('strong', { text: v.ts ? ui.formatDate(v.ts) : 'Versiune' }), ui.el('small', { class: 'muted', text: (v.by ? ' · @' + v.by : '') + ' · ' + Math.round((v.size || 0) / 1024) + ' KB' })]),
        ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: async () => { try { const r = await api.adminPageVersion(v.id); ta.value = r.html; ta.dispatchEvent(new Event('input')); paintPrev(); m.close(); ui.toast('Versiune încărcată în editor. Apasă „Salvează” ca s-o publici.', 'info'); } catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); } } }, [ui.icon('refresh', { size: 14 }), document.createTextNode('Restaurează')]),
      ])));
    } catch (e) { clear(body); body.appendChild(ui.el('p', { class: 'muted', text: (e && e.message) || 'Eroare.' })); }
  });

  /* ---------- Imagini: se încarcă în Firebase și primesc un link public; se inserează în cod cu un click ---------- */
  const ASSET_MAX = 900000;
  const insertAtCursor = (text) => { const a = ta.selectionStart, b = ta.selectionEnd; ta.setRangeText(text, a, b, 'end'); ta.focus(); ta.dispatchEvent(new Event('input')); };
  const imgTag = (url, name) => '<img src="' + url + '" alt="' + String(name || '').replace(/\.[^.]+$/, '').replace(/["<>]/g, '') + '" style="max-width:100%;height:auto">';
  const fmtKb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

  // Pozele mari se micșorează automat în browser (max 1920 px, WebP/JPEG) ca să încapă; SVG/GIF/ICO se încarcă neschimbate.
  async function prepareImage(file) {
    const raw = /^image\/(svg\+xml|gif|x-icon|vnd\.microsoft\.icon)$/.test(file.type);
    if (raw || (file.size <= 600000 && /^image\/(png|jpeg|webp)$/.test(file.type))) {
      if (file.size > ASSET_MAX) throw new Error('„' + file.name + '” depășește ' + fmtKb(ASSET_MAX) + ' și nu poate fi micșorat automat (' + (file.type || 'format') + ').');
      return file;
    }
    if (!/^image\//.test(file.type)) throw new Error('„' + file.name + '” nu e o imagine.');
    const bmp = await createImageBitmap(file);
    let scale = Math.min(1, 1920 / Math.max(bmp.width, bmp.height)), q = .86;
    for (let i = 0; i < 8; i++) {
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * scale)); c.height = Math.max(1, Math.round(bmp.height * scale));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      let type = 'image/webp', blob = await new Promise(r => c.toBlob(r, type, q));
      if (!blob || blob.type !== 'image/webp') { type = 'image/jpeg'; blob = await new Promise(r => c.toBlob(r, type, q)); }
      if (blob && blob.size <= 850000) return new File([blob], file.name.replace(/\.[^.]+$/, '') + (type === 'image/webp' ? '.webp' : '.jpg'), { type });
      q = Math.max(.5, q - .1); scale *= .85;
    }
    throw new Error('Nu am reușit să micșorez „' + file.name + '” sub ' + fmtKb(ASSET_MAX) + '.');
  }
  async function uploadImages(files) {
    const out = [];
    for (const f of Array.from(files)) {
      try { const r = await api.adminAssetUpload(await prepareImage(f)); out.push(r); }
      catch (e) { ui.toast((e && e.message) || 'Nu am putut încărca imaginea.', 'err'); }
    }
    if (out.length) ui.toast(out.length === 1 ? 'Imagine încărcată.' : out.length + ' imagini încărcate.', 'ok');
    return out;
  }
  // Tragi sau lipești (Ctrl+V) o imagine direct în editor: se încarcă și apare codul <img> la cursor
  const imgFiles = (dt) => Array.from((dt && dt.files) || []).filter(f => /^image\//.test(f.type));
  ta.addEventListener('dragover', (e) => { if (imgFiles(e.dataTransfer).length || Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault(); });
  ta.addEventListener('drop', async (e) => { const fs = imgFiles(e.dataTransfer); if (!fs.length) return; e.preventDefault(); ui.toast('Se încarcă imaginea…', 'info'); const r = await uploadImages(fs); r.forEach(a => insertAtCursor(imgTag(api.assetUrl(a.url), a.name) + '\n')); });
  ta.addEventListener('paste', async (e) => { const fs = imgFiles(e.clipboardData); if (!fs.length) return; e.preventDefault(); const r = await uploadImages(fs); r.forEach(a => insertAtCursor(imgTag(api.assetUrl(a.url), a.name) + '\n')); });

  imgBtn.addEventListener('click', () => {
    const body = ui.el('div', { class: 'dlp-imgs' });
    const drop = ui.el('div', { class: 'dlp-drop', attrs: { tabindex: '0', role: 'button', 'aria-label': 'Alege imagini' } }, [ui.icon('image', { size: 28 }), ui.el('strong', { text: 'Trage imagini aici sau apasă ca să alegi' }), ui.el('small', { class: 'muted', text: 'PNG, JPEG, WebP, GIF, SVG, ICO · cele mari se micșorează automat · maxim ' + fmtKb(ASSET_MAX) + ' fiecare' })]);
    const pick = ui.el('input', { attrs: { type: 'file', accept: 'image/*', multiple: 'true', hidden: 'true' } });
    drop.addEventListener('click', () => pick.click());
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick.click(); } });
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', async (e) => { e.preventDefault(); drop.classList.remove('over'); await uploadImages(imgFiles(e.dataTransfer)); paint(); });
    pick.addEventListener('change', async () => { const fs = Array.from(pick.files); pick.value = ''; await uploadImages(fs); paint(); });
    const brandWrap = ui.el('div'); const tilesWrap = ui.el('div');
    body.append(drop, pick, brandWrap, tilesWrap);
    const m = ui.openModal({ title: 'Imagini pentru pagină', body });

    const copy = (t) => ui.copyText(t, 'Link copiat');
    const tile = (name, url, sizeTxt, extra) => {
      const full = api.assetUrl(url);
      const th = ui.el('div', { class: 'dlp-thumb' }, [ui.el('img', { attrs: { src: full, alt: name, loading: 'lazy' } })]);
      const row = ui.el('div', { class: 'dlp-tile-b' }, [ui.el('strong', { class: 'dlp-tn', text: name, attrs: { title: name } }), ui.el('small', { class: 'muted', text: sizeTxt })]);
      const btns = ui.el('div', { class: 'dlp-tbtn' }, [
        ui.el('button', { class: 'btn btn-sm btn-primary', type: 'button', onclick: () => { insertAtCursor(imgTag(full, name)); m.close(); ui.toast('Cod <img> inserat la cursor.', 'ok'); } }, [document.createTextNode('Inserează')]),
        ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => copy(full) }, [ui.icon('copy', { size: 14 }), document.createTextNode('URL')]),
      ]);
      if (extra) btns.appendChild(extra);
      row.appendChild(btns);
      return ui.el('div', { class: 'dlp-tile' }, [th, row]);
    };
    // logo-ul Cloudify (din site) — gata de inserat
    const base = new URL('../assets/img/', document.baseURI).href;
    brandWrap.append(ui.el('h4', { class: 'dlp-h', text: 'Logo Cloudify' }),
      ui.el('div', { class: 'dlp-tiles' }, [tile('logo-web.png', base + 'logo-web.png', 'logo, 126 KB'), tile('logo.png', base + 'logo.png', 'logo mare, 1.2 MB'), tile('favicon.png', base + 'favicon.png', 'iconiță')]));
    async function paint() {
      clear(tilesWrap); tilesWrap.appendChild(ui.spinner(22));
      try {
        const { assets } = await api.adminAssets(); clear(tilesWrap);
        tilesWrap.appendChild(ui.el('h4', { class: 'dlp-h', text: 'Imaginile tale (' + assets.length + ')' }));
        if (!assets.length) { tilesWrap.appendChild(ui.el('p', { class: 'muted', text: 'Nicio imagine încărcată încă.' })); return; }
        const g = ui.el('div', { class: 'dlp-tiles' });
        assets.forEach(a => {
          const del = ui.el('button', { class: 'btn btn-sm', type: 'button', attrs: { 'aria-label': 'Șterge ' + a.name }, onclick: async () => {
            if (!await ui.confirmDialog({ title: 'Ștergi imaginea?', message: 'Dacă pagina o folosește, va apărea ruptă.', confirmLabel: 'Șterge', danger: true })) return;
            try { await api.adminAssetDelete(a.id); ui.toast('Imagine ștearsă.', 'ok'); paint(); } catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
          } }, [ui.icon('trash', { size: 14 })]);
          g.appendChild(tile(a.name, a.url, fmtKb(a.size || 0), del));
        });
        tilesWrap.appendChild(g);
      } catch (e) { clear(tilesWrap); tilesWrap.appendChild(ui.el('p', { class: 'muted', text: (e && e.message) || 'Eroare la încărcarea imaginilor.' })); }
    }
    paint();
  });


  paintGutter(); paintStat(); paintPrev();
  return wrap;
}

/* ---------- 6. Admini ---------- */
async function admins(ctx) {
  const wrap = ui.el('div', {});
  const form = ui.el('form', { class: 'card', style: 'margin-bottom:1.25rem' });
  form.appendChild(ui.el('h3', { text: 'Adaugă admin', style: 'margin-bottom:.6rem' }));
  form.appendChild(ui.el('p', { class: 'muted', text: 'După email. Primește automat #2ADM, #3ADM…', style: 'margin-bottom:.6rem' }));
  const emailI = ui.el('input', { class: 'input', attrs: { type: 'email', placeholder: 'email@exemplu.ro', required: true } });
  form.appendChild(field('Email', emailI));
  form.appendChild(ui.el('button', { class: 'btn btn-primary', type: 'submit' }, [ui.icon('plus', { size: 16 }), document.createTextNode('Adaugă')]));
  wrap.appendChild(form);

  const out = ui.el('div');
  wrap.appendChild(out);
  // listăm adminii din adminUsers (rol admin/super_admin)
  async function load() {
    clear(out); out.appendChild(ui.tableSkeleton(4, 3));
    try {
      const { users: us } = await api.adminUsers(false);
      clear(out);
      const adm = us.filter(u => u.role === 'admin' || u.role === 'super_admin');
      const tbl = ui.el('div', { class: 'table-wrap' });
      const t = ui.el('table', { class: 'tbl' });
      t.appendChild(ui.el('thead', {}, [ui.el('tr', {}, [ui.el('th', { text: '#ID' }), ui.el('th', { text: 'Email' }), ui.el('th', { text: 'Username' }), ui.el('th', { text: 'Rol' }), ui.el('th', { text: '' })])]));
      const tb = ui.el('tbody');
      adm.forEach(u => {
        const tr = ui.el('tr');
        tr.appendChild(ui.el('td', { class: 'mono', text: u.public_id }));
        tr.appendChild(ui.el('td', { text: u.email }));
        tr.appendChild(ui.el('td', {}, [ui.el('a', { text: '@' + u.username, attrs: { href: profileHref(u.username) } })]));
        tr.appendChild(ui.el('td', { text: roleLabel(u.role) }));
        const ac = ui.el('td');
        if (u.role !== 'super_admin') ac.appendChild(ui.el('button', { class: 'btn btn-sm btn-danger', onclick: () => removeAdm(u.email) }, [ui.icon('trash', { size: 14 }), document.createTextNode('Scoate')]));
        else ac.appendChild(ui.el('span', { class: 'muted', text: '—' }));
        tr.appendChild(ac); tb.appendChild(tr);
      });
      t.appendChild(tb); tbl.appendChild(t); out.appendChild(tbl);
    } catch (e) { clear(out); out.appendChild(ui.el('div', { class: 'empty', text: (e && e.message) || 'Eroare.' })); }
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try { const r = await api.addAdmin(emailI.value.trim()); ui.toast('Admin adăugat: ' + r.public_id, 'ok'); emailI.value = ''; load(); }
    catch (er) { ui.toast((er && er.message) || 'Eroare.', 'err'); }
  });
  async function removeAdm(email) {
    const ok = await ui.confirmDialog({ title: 'Scoți adminul?', message: email, confirmLabel: 'Scoate', danger: true });
    if (!ok) return;
    try { await api.removeAdmin(email); ui.toast('Admin scos.', 'ok'); load(); }
    catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
  }
  load();
  return wrap;
}

function field(label, input) {
  const wrap = ui.el('div', { class: 'field' });
  wrap.appendChild(ui.el('label', { text: label }));
  wrap.appendChild(input);
  return wrap;
}
