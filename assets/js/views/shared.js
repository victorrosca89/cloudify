// shared.js — piese compozite refolosite pe mai multe ecrane (card fișier, antet secțiune, empty).
import * as ui from '../ui.js';
import * as api from '../api.js';
import { mentionText } from '../mentions.js';
import { qrSvg, qrPngDataUrl } from '../qr.js';

// Salutul se alege după ora de pe dispozitiv: dimineața 5–11, ziua 12–17, seara restul.
export function greeting(d = new Date()) {
  const h = d.getHours();
  return h >= 5 && h < 12 ? 'Bună dimineața' : h >= 12 && h < 18 ? 'Bună ziua' : 'Bună seara';
}

// Mesajul gata de trimis. PIN-ul poate merge separat (mai sigur): atunci mesajul principal nu îl conține.
export function buildMessage({ name, share_id, pin, expires_at, pinSeparate = false }) {
  const link = api.shareLink(share_id);
  const left = expires_at ? ui.timeUntil(expires_at) : '';
  const L = [];
  L.push(`${greeting()}!`);
  L.push('');
  L.push(`Vreau să-ți trimit fișierul „${name || 'fișier'}” prin Cloudify, o platformă pentru trimiterea sigură a fișierelor.`);
  L.push('');
  L.push('Cum îl descarci:');
  L.push(`1. Deschide linkul: ${link}`);
  L.push(`2. Dacă linkul nu se deschide, intră pe Cloudify → „Descarcă cu cod” și scrie ShareID-ul: ${formatSid(share_id)} (sau scanează codul QR).`);
  if (pin && !pinSeparate) L.push(`3. Când ți se cere, scrie PIN-ul: ${pin}`);
  else if (pin && pinSeparate) L.push('3. Fișierul are PIN; ți-l trimit într-un mesaj separat.');
  if (left && left !== 'expirat') L.push('', `Fișierul se șterge automat peste ${left}, deci descarcă-l din timp.`);
  L.push('', 'Mulțumesc!');
  return L.join('\n');
}

// Fereastra „Trimite fișierul”: mesajul se poate edita, copia sau trimite direct (WhatsApp, e-mail, meniul telefonului).
export function openSendModal(it) {
  const link = api.shareLink(it.share_id);
  const body = ui.el('div', { class: 'stack' });
  const ta = ui.el('textarea', { class: 'textarea send-msg', attrs: { rows: '12', 'aria-label': 'Mesaj de trimis', 'data-testid': 'send-message' } });
  body.appendChild(ta);
  let sep = null;
  const refresh = () => { ta.value = buildMessage({ ...it, pinSeparate: !!(sep && sep.input.checked) }); };
  if (it.pin) {
    const id = 'sep' + Math.random().toString(36).slice(2, 7);
    const input = ui.el('input', { attrs: { type: 'checkbox', id }, onchange: refresh });
    sep = { input };
    body.appendChild(ui.el('label', { class: 'toggle', attrs: { for: id } }, [input, ui.el('span', { class: 'track' }), ui.el('span', { class: 'lbl', text: 'Trimite PIN-ul într-un mesaj separat (mai sigur)' })]));
    body.appendChild(ui.el('p', { class: 'hint', style: 'margin:0', text: 'Recomandat: trimite ShareID-ul și PIN-ul pe canale diferite, ca să nu ajungă amândouă la același om dacă se pierde un mesaj.' }));
  }
  refresh();
  const qrFile = () => { try { const r = qrPngDataUrl(link, { px: 640 }); const b = atob(r.split(',')[1]); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new File([u], `cloudify-${it.share_id}.png`, { type: 'image/png' }); } catch { return null; } };
  const row = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;flex-wrap:wrap' });
  const text = () => ta.value;
  row.appendChild(ui.el('button', { class: 'btn btn-primary', type: 'button', onclick: () => ui.copyText(text(), 'Mesaj copiat') }, [ui.icon('copy', { size: 16 }), document.createTextNode('Copiază mesajul')]));
  if (navigator.share) row.appendChild(ui.el('button', { class: 'btn', type: 'button', onclick: async () => {
    const f = qrFile(); const data = { title: 'Cloudify', text: text() };
    if (f && navigator.canShare && navigator.canShare({ files: [f] })) data.files = [f];
    try { await navigator.share(data); } catch (e) { if (!e || e.name !== 'AbortError') ui.toast('Nu am putut deschide meniul de partajare.', 'err'); }
  } }, [ui.icon('send', { size: 16 }), document.createTextNode('Trimite…')]));
  row.appendChild(ui.el('a', { class: 'btn', attrs: { target: '_blank', rel: 'noopener' }, onclick: (e) => { e.currentTarget.href = 'https://wa.me/?text=' + encodeURIComponent(text()); } }, [document.createTextNode('WhatsApp')]));
  row.appendChild(ui.el('a', { class: 'btn', onclick: (e) => { e.currentTarget.href = 'mailto:?subject=' + encodeURIComponent('Fișier trimis prin Cloudify') + '&body=' + encodeURIComponent(text()); } }, [document.createTextNode('E-mail')]));
  row.appendChild(ui.el('button', { class: 'btn', type: 'button', onclick: () => downloadQr(link, it.share_id) }, [ui.icon('download', { size: 16 }), document.createTextNode('Cod QR (imagine)')]));
  body.appendChild(row);
  if (it.pin) {
    body.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', style: 'align-self:flex-start', onclick: () => ui.copyText(`${greeting()}! PIN-ul pentru fișierul „${it.name || 'fișier'}” este: ${it.pin}`, 'Mesaj cu PIN copiat') }, [ui.icon('lock', { size: 16 }), document.createTextNode('Copiază mesajul doar cu PIN-ul')]));
  }
  return ui.openModal({ title: 'Trimite fișierul', body, actions: [{ label: 'Gata', kind: 'btn-primary' }] });
}

export function sendLinkButton(share_id, name, label = 'Trimite fișierul', extra = {}) {
  return ui.el('button', { class: 'btn btn-primary btn-sm', type: 'button', attrs: { 'data-testid': 'send-file' }, onclick: () => openSendModal({ share_id, name, ...extra }) }, [ui.icon('send', { size: 16 }), document.createTextNode(label)]);
}

// 123456789 -> "123 456 789" (doar pentru afișare)
export const formatSid = (s) => String(s || '').replace(/(\d{3})(?=\d)/g, '$1 ');

/* ---------- popup cu tot ce trebuie după publicare: ShareID, PIN, link, QR ---------- */
// items: [{ share_id, name, pin, expires_at, noPinBox }]. ShareID și PIN sunt separate, fiecare cu copierea lui.
// QR-ul conține DOAR linkul (care include ShareID-ul); PIN-ul nu intră niciodată în link sau în QR.
export function openShareModal(items, { title } = {}) {
  const list = [].concat(items).filter(Boolean);
  const body = ui.el('div', { class: 'stack share-modal' });
  list.forEach(it => body.appendChild(shareBlock(it, list.length > 1)));
  return ui.openModal({
    title: title || (list.length > 1 ? 'Fișiere încărcate' : 'Fișier încărcat'),
    body,
    actions: [{ label: 'Gata', kind: 'btn-primary', onClick: ({ close }) => close() }],
  });
}

export function shareBlock(it, multi, opts = {}) {
  const link = api.shareLink(it.share_id);
  const box = ui.el('section', { class: 'share-block' });
  if (it.name && !opts.hideName) box.appendChild(ui.el('h3', { class: 'share-name', text: it.name }));

  const codes = ui.el('div', { class: 'share-codes' });
  const mk = (label, value, copyLabel, big) => {
    const c = ui.el('div', { class: 'share-code' });
    c.appendChild(ui.el('div', { class: 'hint', text: label }));
    const row = ui.el('div', { class: 'by', style: 'display:flex;align-items:center;gap:.4rem;flex-wrap:wrap' });
    row.appendChild(ui.el('span', { class: 'mono share-code-val' + (value ? '' : ' none'), text: value || 'fără PIN' }));
    if (value) row.appendChild(ui.el('button', { class: 'icon-btn btn-sm', type: 'button', attrs: { 'aria-label': 'Copiază ' + label }, onclick: () => ui.copyText(String(value).replace(/\s/g, ''), copyLabel) }, [ui.icon('copy', { size: 16 })]));
    c.appendChild(row);
    return c;
  };
  codes.appendChild(mk('ShareID', formatSid(it.share_id), 'ShareID copiat'));
  if (!it.noPinBox) codes.appendChild(mk('PIN', it.pin ? it.pin : '', 'PIN copiat'));
  box.appendChild(codes);
  if (!it.noPinBox && !it.pin) box.appendChild(ui.el('p', { class: 'hint', style: 'margin:.2rem 0 0', text: 'Fișierul nu are PIN: oricine îl găsește cu linkul sau ShareID-ul îl poate deschide.' }));

  // link
  const linkRow = ui.el('div', { class: 'share-link' });
  linkRow.appendChild(ui.el('input', { class: 'input mono', attrs: { readonly: 'true', value: link, 'aria-label': 'Link de partajare' }, onfocus: (e) => e.target.select() }));
  linkRow.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => ui.copyText(link, 'Link copiat') }, [ui.icon('copy', { size: 16 }), document.createTextNode('Link')]));
  box.appendChild(linkRow);

  // QR
  const qrWrap = ui.el('div', { class: 'share-qr' });
  const holder = ui.el('div', { class: 'qr-holder', attrs: { 'data-testid': 'share-qr' } });
  try { holder.appendChild(qrSvg(link, { ecl: 'M', border: 3, dark: '#111111', light: '#ffffff' })); }
  catch { holder.appendChild(ui.el('span', { class: 'muted', text: 'Nu am putut genera codul QR.' })); }
  qrWrap.appendChild(holder);
  const side = ui.el('div', { class: 'share-qr-side' });
  side.appendChild(ui.el('p', { class: 'hint', style: 'margin:0 0 .6rem', text: 'Scanează codul cu telefonul sau din Cloudify (Descarcă cu cod → Scanează QR). Conține linkul și ShareID-ul, nu și PIN-ul.' }));
  const btns = ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem;flex-wrap:wrap' });
  btns.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => downloadQr(link, it.share_id) }, [ui.icon('download', { size: 16 }), document.createTextNode('Descarcă QR')]));
  if (!opts.noSend) btns.appendChild(sendLinkButton(it.share_id, it.name, 'Trimite fișierul', { pin: it.noPinBox ? null : it.pin, expires_at: it.expires_at }));
  side.appendChild(btns);
  qrWrap.appendChild(side);
  box.appendChild(qrWrap);

  if (it.expires_at) {
    const left = ui.timeUntil(it.expires_at);
    box.appendChild(ui.el('p', { class: 'hint', style: 'margin:.2rem 0 0', text: left === 'expirat' ? 'Fișierul a expirat.' : 'Se șterge automat peste ' + left + ' (maxim ' + api.RETENTION_HOURS + ' de ore de la încărcare).' }));
  }
  return box;
}

function downloadQr(link, share_id) {
  try {
    const a = document.createElement('a');
    a.href = qrPngDataUrl(link, { ecl: 'M', border: 4, px: 640 });
    a.download = 'cloudify-' + share_id + '.png';
    document.body.appendChild(a); a.click(); a.remove();
  } catch { ui.toast('Nu am putut crea imaginea QR.', 'err'); }
}

export function sectionHeader(title, subtitle) {
  const h = ui.el('div', { class: 'stack', style: 'margin-bottom:1.25rem' });
  h.appendChild(ui.el('h2', { text: title }));
  if (subtitle) h.appendChild(ui.el('p', { class: 'muted', text: subtitle }));
  return h;
}

export function emptyState(title, msg, icon = 'inbox') {
  return ui.el('div', { class: 'empty' }, [
    ui.el('div', { class: 'big' }, [ui.icon(icon, { size: 30 })]),
    ui.el('div', { class: 'big', text: title }),
    ui.el('p', { text: msg }),
  ]);
}

// uploader cu @username (link) + badge-uri, sau „Anonim”
export function uploaderLine(uploader, ctx) {
  const span = ui.el('span', { class: 'by' });
  if (uploader && uploader.username) {
    const a = ui.el('a', { text: '@' + uploader.username, attrs: { href: '#/u/' + uploader.username } });
    span.appendChild(a);
    // badge-urile nu vin în public_file; le cerem doar la profil. Aici afișăm fără badge-uri.
  } else {
    span.appendChild(document.createTextNode('Anonim'));
  }
  return span;
}

// Card de fișier (vederea publică: fără ShareID, fără PIN, fără extensie)
// Coperta se aduce autentificat (blob), o singură dată pe sesiune (cache în api.js), cu puțin înainte să ajungă pe ecran.
export function coverImage(ref) {
  const img = ui.el('img', { class: 'cover-img', attrs: { alt: 'Copertă', loading: 'lazy', decoding: 'async', 'data-testid': 'cover-img' } });
  const load = async () => { try { img.src = await api.coverUrl(ref); } catch { img.remove(); } };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some(e => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: '600px' });
    setTimeout(() => io.observe(img), 0);
  } else load();
  return img;
}

// Bară cu cifre live (utilizatori online, total, fișiere, descărcări în 24 h); se actualizează singură.
export function liveStats() {
  const box = ui.el('div', { class: 'live-stats', attrs: { 'data-testid': 'live-stats' } });
  const defs = [['online', 'Online acum'], ['users', 'Utilizatori'], ['files_active', 'Fișiere active'], ['downloads_24h', 'Descărcări / 24 h']];
  const cells = {};
  defs.forEach(([k, label]) => { const b = ui.el('b', { text: '–' }); cells[k] = b; box.appendChild(ui.el('div', { class: 'live-stat', attrs: { 'data-stat': k } }, [b, ui.el('span', { text: label })])); });
  const paint = async () => {
    try {
      const st = await api.stats();
      defs.forEach(([k]) => { const v = String(st[k] ?? 0); if (cells[k].textContent !== v) { cells[k].textContent = v; const p = cells[k].parentElement; p.classList.add('pulse'); setTimeout(() => p.classList.remove('pulse'), 900); } });
    } catch { /* rămân cifrele vechi */ }
  };
  paint();
  const t = setInterval(() => { if (!document.body.contains(box)) { clearInterval(t); return; } if (!document.hidden) paint(); }, 20000);
  return box;
}

export function fileCard(f, ctx, { showShareId = false } = {}) {
  const inexistent = f.status === 'inexistent';
  const card = ui.el('article', { class: 'file-card' + (inexistent ? ' inexistent' : '') });

  if (f.has_cover && f.ref) card.appendChild(coverImage(f.ref));       // coperta postării (imagine separată de fișier)
  const top = ui.el('div', { class: 'top' }, [ui.icon('file', { class: 'file-ico' })]);
  const info = ui.el('div', { style: 'flex:1;min-width:0' });
  info.appendChild(ui.el('div', { class: 'name', text: f.name }));
  // uploader + badge-uri: în listing public nu avem badge-uri; le afișăm doar dacă vin (admin/me)
  const by = ui.el('div', { class: 'by' });
  if (f.uploader && f.uploader.username) {
    by.appendChild(document.createTextNode('de '));
    const a = ui.el('a', { text: '@' + f.uploader.username, attrs: { href: '#/u/' + f.uploader.username } });
    by.appendChild(a);
    if (f.uploader.badges) by.appendChild(ui.badgesFor(f.uploader.badges));
  } else {
    by.appendChild(document.createTextNode('Anonim'));
  }
  info.appendChild(by);
  top.appendChild(info);
  card.appendChild(top);

  if (inexistent) {
    info.appendChild(ui.el('span', { class: 'tag-inexistent', text: 'Inexistent' }));
  }

  // meta: dată + mărime
  const meta = ui.el('div', { class: 'meta-row' });
  if (f.created_at) {
    const t = ui.el('span', { text: ui.relativeTime(f.created_at) });
    t.setAttribute('title', ui.formatDate(f.created_at));
    meta.appendChild(t);
  }
  if (f.size != null) meta.appendChild(ui.el('span', { text: ui.formatSize(f.size) }));
  if (showShareId && f.share_id) meta.appendChild(ui.el('span', { class: 'mono', text: '#' + f.share_id }));
  if (f.download_count != null) meta.appendChild(ui.el('span', { text: f.download_count + ' descărcări' }));
  card.appendChild(meta);

  if (f.description) card.appendChild(ui.el('p', { class: 'desc' }, [mentionText(f.description)]));
  if (f.comment) card.appendChild(ui.el('p', { class: 'desc', style: 'font-style:italic' }, [mentionText(f.comment)]));

  if (!f.direct && !inexistent) {
    card.appendChild(ui.el('span', { class: 'lock-note' }, [ui.icon('lock', { size: 13 }), document.createTextNode('Doar cu cod')]));
  }

  // acțiuni
  const actions = ui.el('div', { class: 'actions' });
  if (inexistent) {
    // fără descărcare
  } else if (f.ref) {
    const btn = ui.el('button', { class: 'btn btn-primary btn-sm', onclick: () => downloadByRef(btn, f.ref) }, [ui.icon('download', { size: 16 }), document.createTextNode('Descarcă')]);
    actions.appendChild(btn);
  } else {
    const a = ui.el('a', { class: 'btn btn-sm', attrs: { href: '#/code' } }, [ui.icon('hash', { size: 16 }), document.createTextNode('Doar cu cod')]);
    actions.appendChild(a);
  }
  card.appendChild(actions);
  return card;
}

async function downloadByRef(btn, ref) {
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = 'Pregătesc…';
  try {
    const { url } = await api.downloadDirect(ref);
    // descărcare directă prin navigare; nu fetch în memorie
    const a = document.createElement('a');
    a.href = (api.API_BASE || '') + url; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) {
    ui.toast((e && e.message) || 'Descărcare eșuată.', 'err');
  } finally {
    btn.disabled = false; btn.innerHTML = old;
    if (!btn.firstChild) { btn.appendChild(ui.icon('download', { size: 16 })); btn.appendChild(document.createTextNode('Descarcă')); }
  }
}

// Listă de carduri (grid) cu skeleton la încărcare
export async function fileGrid(loadPromise, ctx, opts = {}) {
  const wrap = ui.el('div');
  wrap.appendChild(ui.skeletonsGrid(6));
  try {
    const { files } = await loadPromise;
    clearWrap(wrap);
    if (!files || !files.length) { wrap.appendChild(emptyState('Nimic aici încă', 'Nu am găsit fișiere.', 'inbox')); return wrap; }
    const g = ui.el('div', { class: 'file-grid' });
    files.forEach(f => g.appendChild(fileCard(f, ctx, opts)));
    wrap.appendChild(g);
  } catch (e) {
    clearWrap(wrap);
    wrap.appendChild(emptyState('Nu am putut încărca', (e && e.message) || 'Încearcă din nou.', 'alert'));
  }
  return wrap;
}
function clearWrap(w) { while (w.firstChild) w.removeChild(w.firstChild); }

// Variantă sincronă: grila se construiește din date deja aduse (folosită cu live.js)
export function fileGridFrom(files, ctx, opts = {}) {
  const wrap = ui.el('div');
  if (!files || !files.length) { wrap.appendChild(emptyState('Nimic aici încă', 'Nu am găsit fișiere.', 'inbox')); return wrap; }
  api.warmCovers(files);
  const g = ui.el('div', { class: 'file-grid' });
  files.forEach(f => g.appendChild(fileCard(f, ctx, opts)));
  wrap.appendChild(g);
  return wrap;
}
