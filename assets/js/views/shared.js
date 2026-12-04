// shared.js — piese compozite refolosite pe mai multe ecrane (card fișier, antet secțiune, empty).
import * as ui from '../ui.js';
import * as api from '../api.js';
import { mentionText } from '../mentions.js';
import { qrSvg, qrPngDataUrl } from '../qr.js';
import { tr, locale } from '../i18n.js';

// Salutul se alege după ora de pe dispozitiv: dimineața 5–11, ziua 12–17, seara restul.
export function greeting(d = new Date()) {
  const h = d.getHours();
  return tr({
    ro: h >= 5 && h < 12 ? 'Bună dimineața' : h >= 12 && h < 18 ? 'Bună ziua' : 'Bună seara',
    en: h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 18 ? 'Good afternoon' : 'Good evening',
    ru: h >= 5 && h < 12 ? 'Доброе утро' : h >= 12 && h < 18 ? 'Добрый день' : 'Добрый вечер',
  });
}

const MT = {
  send: { ro: 'Vreau să-ți trimit fișierul „{n}” prin Cloudify, o platformă pentru trimiterea sigură a fișierelor.', en: 'I want to send you the file “{n}” through Cloudify, a platform for sending files safely.', ru: 'Хочу отправить тебе файл «{n}» через Cloudify — платформу для безопасной передачи файлов.' },
  how: { ro: 'Cum îl descarci:', en: 'How to download it:', ru: 'Как его скачать:' },
  open: { ro: 'Deschide linkul: ', en: 'Open the link: ', ru: 'Открой ссылку: ' },
  code2: { ro: 'Dacă linkul nu se deschide, intră pe Cloudify → „Descarcă cu cod” și scrie ShareID-ul: {s} (sau scanează codul QR).', en: 'If the link does not open, go to Cloudify → “Download with code” and enter the ShareID: {s} (or scan the QR code).', ru: 'Если ссылка не открывается, зайди в Cloudify → «Скачать по коду» и введи ShareID: {s} (или отсканируй QR-код).' },
  pin3: { ro: 'Când ți se cere, scrie PIN-ul: ', en: 'When asked, enter the PIN: ', ru: 'Когда попросит, введи PIN: ' },
  pinSep: { ro: 'Fișierul are PIN; ți-l trimit într-un mesaj separat.', en: 'The file has a PIN; I am sending it in a separate message.', ru: 'У файла есть PIN; отправлю его отдельным сообщением.' },
  auto: { ro: 'Fișierul se șterge automat peste {t}, deci descarcă-l din timp.', en: 'The file deletes itself in {t}, so download it in time.', ru: 'Файл удалится сам через {t}, так что скачай его заранее.' },
  thanks: { ro: 'Mulțumesc!', en: 'Thank you!', ru: 'Спасибо!' },
  expired: { ro: 'expirat', en: 'expired', ru: 'истёк' },
};

// Mesajul gata de trimis. PIN-ul poate merge separat (mai sigur): atunci mesajul principal nu îl conține.
export function buildMessage({ name, share_id, pin, expires_at, pinSeparate = false }) {
  const link = api.shareLink(share_id);
  const left = expires_at ? ui.timeUntil(expires_at) : '';
  const L = [];
  L.push(`${greeting()}!`);
  L.push('');
  L.push(tr(MT.send, { n: name || tr({ ro: 'fișier', en: 'file', ru: 'файл' }) }).replace('{n}', name || 'fișier'));
  L.push('');
  L.push(tr(MT.how));
  L.push(`1. ${tr(MT.open)}${link}`);
  L.push(`2. ${tr(MT.code2).replace('{s}', formatSid(share_id))}`);
  if (pin && !pinSeparate) L.push(`3. ${tr(MT.pin3)}${pin}`);
  else if (pin && pinSeparate) L.push(`3. ${tr(MT.pinSep)}`);
  if (left && left !== tr(MT.expired)) L.push('', tr(MT.auto).replace('{t}', left));
  L.push('', tr(MT.thanks));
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
    body.appendChild(ui.el('label', { class: 'toggle', attrs: { for: id } }, [input, ui.el('span', { class: 'track' }), ui.el('span', { class: 'lbl', text: tr({ ro: 'Trimite PIN-ul într-un mesaj separat (mai sigur)', en: 'Send the PIN in a separate message (safer)', ru: 'Отправь PIN отдельным сообщением (безопаснее)' }) })]));
    body.appendChild(ui.el('p', { class: 'hint', style: 'margin:0', text: tr({ ro: 'Recomandat: trimite ShareID-ul și PIN-ul pe canale diferite, ca să nu ajungă amândouă la același om dacă se pierde un mesaj.', en: 'Recommended: send the ShareID and the PIN on different channels, so both never reach the same person if a message is lost.', ru: 'Рекомендуется: отправь ShareID и PIN по разным каналам, чтобы оба не попали к одному человеку, если сообщение потеряется.' }) }));
  }
  refresh();
  const qrFile = () => { try { const r = qrPngDataUrl(link, { px: 640 }); const b = atob(r.split(',')[1]); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new File([u], `cloudify-${it.share_id}.png`, { type: 'image/png' }); } catch { return null; } };
  const row = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;flex-wrap:wrap' });
  const text = () => ta.value;
  row.appendChild(ui.el('button', { class: 'btn btn-primary', type: 'button', onclick: () => ui.copyText(text(), tr({ ro: 'Mesaj copiat', en: 'Message copied', ru: 'Сообщение скопировано' })) }, [ui.icon('copy', { size: 16 }), document.createTextNode(tr({ ro: 'Copiază mesajul', en: 'Copy message', ru: 'Копировать сообщение' }))]));
  if (navigator.share) row.appendChild(ui.el('button', { class: 'btn', type: 'button', onclick: async () => {
    const f = qrFile(); const data = { title: 'Cloudify', text: text() };
    if (f && navigator.canShare && navigator.canShare({ files: [f] })) data.files = [f];
    try { await navigator.share(data); } catch (e) { if (!e || e.name !== 'AbortError') ui.toast(tr({ ro: 'Nu am putut deschide meniul de partajare.', en: 'Could not open the share menu.', ru: 'Не удалось открыть меню отправки.' }), 'err'); }
  } }, [ui.icon('send', { size: 16 }), document.createTextNode(tr({ ro: 'Trimite…', en: 'Send…', ru: 'Отправить…' }))]));
  row.appendChild(ui.el('a', { class: 'btn', attrs: { target: '_blank', rel: 'noopener' }, onclick: (e) => { e.currentTarget.href = 'https://wa.me/?text=' + encodeURIComponent(text()); } }, [document.createTextNode('WhatsApp')]));
  row.appendChild(ui.el('a', { class: 'btn', onclick: (e) => { e.currentTarget.href = 'mailto:?subject=' + encodeURIComponent('Fișier trimis prin Cloudify') + '&body=' + encodeURIComponent(text()); } }, [document.createTextNode('E-mail')]));
  row.appendChild(ui.el('button', { class: 'btn', type: 'button', onclick: () => downloadQr(link, it.share_id) }, [ui.icon('download', { size: 16 }), document.createTextNode(tr({ ro: 'Cod QR (imagine)', en: 'QR code (image)', ru: 'QR-код (картинка)' }))]));
  body.appendChild(row);
  if (it.pin) {
    body.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', style: 'align-self:flex-start', onclick: () => ui.copyText(`${greeting()}! ${tr({ ro: 'PIN-ul pentru fișierul', en: 'The PIN for the file', ru: 'PIN для файла' })} „${it.name || 'fișier'}” ${tr({ ro: 'este:', en: 'is:', ru: '—' })} ${it.pin}`, tr({ ro: 'Mesaj cu PIN copiat', en: 'PIN message copied', ru: 'Сообщение с PIN скопировано' })) }, [ui.icon('lock', { size: 16 }), document.createTextNode(tr({ ro: 'Copiază mesajul doar cu PIN-ul', en: 'Copy the PIN-only message', ru: 'Копировать сообщение только с PIN' }))]));
  }
  return ui.openModal({ title: tr({ ro: 'Trimite fișierul', en: 'Send the file', ru: 'Отправить файл' }), body, actions: [{ label: tr({ ro: 'Gata', en: 'Done', ru: 'Готово' }), kind: 'btn-primary' }] });
}

export function sendLinkButton(share_id, name, label, extra = {}) {
  return ui.el('button', { class: 'btn btn-primary btn-sm', type: 'button', attrs: { 'data-testid': 'send-file' }, onclick: () => openSendModal({ share_id, name, ...extra }) }, [ui.icon('send', { size: 16 }), document.createTextNode(label || tr({ ro: 'Trimite fișierul', en: 'Send the file', ru: 'Отправить файл' }))]);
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
    title: title || (list.length > 1 ? tr({ ro: 'Fișiere încărcate', en: 'Files uploaded', ru: 'Файлы загружены' }) : tr({ ro: 'Fișier încărcat', en: 'File uploaded', ru: 'Файл загружен' })),
    body,
    actions: [{ label: tr({ ro: 'Gata', en: 'Done', ru: 'Готово' }), kind: 'btn-primary', onClick: ({ close }) => close() }],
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
    row.appendChild(ui.el('span', { class: 'mono share-code-val' + (value ? '' : ' none'), text: value || tr({ ro: 'fără PIN', en: 'no PIN', ru: 'без PIN' }) }));
    if (value) row.appendChild(ui.el('button', { class: 'icon-btn btn-sm', type: 'button', attrs: { 'aria-label': 'Copiază ' + label }, onclick: () => ui.copyText(String(value).replace(/\s/g, ''), copyLabel) }, [ui.icon('copy', { size: 16 })]));
    c.appendChild(row);
    return c;
  };
  codes.appendChild(mk('ShareID', formatSid(it.share_id), tr({ ro: 'ShareID copiat', en: 'ShareID copied', ru: 'ShareID скопирован' })));
  if (!it.noPinBox) codes.appendChild(mk('PIN', it.pin ? it.pin : '', tr({ ro: 'PIN copiat', en: 'PIN copied', ru: 'PIN скопирован' })));
  box.appendChild(codes);
  if (!it.noPinBox && !it.pin) box.appendChild(ui.el('p', { class: 'hint', style: 'margin:.2rem 0 0', text: tr({ ro: 'Fișierul nu are PIN: oricine îl găsește cu linkul sau ShareID-ul îl poate deschide.', en: 'The file has no PIN: anyone who finds the link or ShareID can open it.', ru: 'У файла нет PIN: любой, кто найдёт ссылку или ShareID, сможет его открыть.' }) }));

  // link
  const linkRow = ui.el('div', { class: 'share-link' });
  linkRow.appendChild(ui.el('input', { class: 'input mono', attrs: { readonly: 'true', value: link, 'aria-label': tr({ ro: 'Link de partajare', en: 'Share link', ru: 'Ссылка для отправки' }) }, onfocus: (e) => e.target.select() }));
  linkRow.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => ui.copyText(link, tr({ ro: 'Link copiat', en: 'Link copied', ru: 'Ссылка скопирована' })) }, [ui.icon('copy', { size: 16 }), document.createTextNode('Link')]));
  box.appendChild(linkRow);

  // QR
  const qrWrap = ui.el('div', { class: 'share-qr' });
  const holder = ui.el('div', { class: 'qr-holder', attrs: { 'data-testid': 'share-qr' } });
  try { holder.appendChild(qrSvg(link, { ecl: 'M', border: 3, dark: '#111111', light: '#ffffff' })); }
  catch { holder.appendChild(ui.el('span', { class: 'muted', text: tr({ ro: 'Nu am putut genera codul QR.', en: 'Could not generate the QR code.', ru: 'Не удалось создать QR-код.' }) })); }
  qrWrap.appendChild(holder);
  const side = ui.el('div', { class: 'share-qr-side' });
  side.appendChild(ui.el('p', { class: 'hint', style: 'margin:0 0 .6rem', text: tr({ ro: 'Scanează codul cu telefonul sau din Cloudify (Descarcă cu cod → Scanează QR). Conține linkul și ShareID-ul, nu și PIN-ul.', en: 'Scan the code with your phone or from within Cloudify (Download with code → Scan QR). It holds the link and the ShareID, not the PIN.', ru: 'Отсканируй код телефоном или из Cloudify (Скачать по коду → Сканировать QR). В нём ссылка и ShareID, но не PIN.' }) }));
  const btns = ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem;flex-wrap:wrap' });
  btns.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => downloadQr(link, it.share_id) }, [ui.icon('download', { size: 16 }), document.createTextNode(tr({ ro: 'Descarcă QR', en: 'Download QR', ru: 'Скачать QR' }))]));
  if (!opts.noSend) btns.appendChild(sendLinkButton(it.share_id, it.name, '', { pin: it.noPinBox ? null : it.pin, expires_at: it.expires_at }));
  side.appendChild(btns);
  qrWrap.appendChild(side);
  box.appendChild(qrWrap);

  if (it.expires_at) {
    const left = ui.timeUntil(it.expires_at);
    box.appendChild(ui.el('p', { class: 'hint', style: 'margin:.2rem 0 0', text: left === 'expirat' ? tr({ ro: 'Fișierul a expirat.', en: 'The file expired.', ru: 'Срок файла истёк.' }) : tr({ ro: 'Se șterge automat peste ' + left + ' (maxim ' + api.RETENTION_HOURS + ' de ore de la încărcare).', en: 'Deletes itself in ' + left + ' (at most ' + api.RETENTION_HOURS + ' hours after upload).', ru: 'Удалится сам через ' + left + ' (максимум ' + api.RETENTION_HOURS + ' ч после загрузки).' }) }));
  }
  return box;
}

function downloadQr(link, share_id) {
  try {
    const a = document.createElement('a');
    a.href = qrPngDataUrl(link, { ecl: 'M', border: 4, px: 640 });
    a.download = 'cloudify-' + share_id + '.png';
    document.body.appendChild(a); a.click(); a.remove();
  } catch { ui.toast(tr({ ro: 'Nu am putut crea imaginea QR.', en: 'Could not create the QR image.', ru: 'Не удалось создать QR-картинку.' }), 'err'); }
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
    span.appendChild(document.createTextNode(tr({ ro: 'Anonim', en: 'Anonymous', ru: 'Аноним' })));
  }
  return span;
}

// Card de fișier (vederea publică: fără ShareID, fără PIN, fără extensie)
// Coperta se aduce autentificat (blob), o singură dată pe sesiune (cache în api.js), cu puțin înainte să ajungă pe ecran.
export function coverImage(ref) {
  const img = ui.el('img', { class: 'cover-img', attrs: { alt: tr({ ro: 'Copertă', en: 'Cover', ru: 'Обложка' }), loading: 'lazy', decoding: 'async', 'data-testid': 'cover-img' } });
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
  const defs = [
    ['online', tr({ ro: 'Online acum', en: 'Online now', ru: 'Сейчас в сети' })],
    ['users', tr({ ro: 'Utilizatori', en: 'Users', ru: 'Пользователи' })],
    ['files_active', tr({ ro: 'Fișiere active', en: 'Active files', ru: 'Активные файлы' })],
    ['downloads_24h', tr({ ro: 'Descărcări / 24 h', en: 'Downloads / 24 h', ru: 'Скачиваний / 24 ч' })],
  ];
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
    by.appendChild(document.createTextNode(tr({ ro: 'de ', en: 'by ', ru: 'от ' })));
    const a = ui.el('a', { text: '@' + f.uploader.username, attrs: { href: '#/u/' + f.uploader.username } });
    by.appendChild(a);
    if (f.uploader.badges) by.appendChild(ui.badgesFor(f.uploader.badges));
  } else {
    by.appendChild(document.createTextNode(tr({ ro: 'Anonim', en: 'Anonymous', ru: 'Аноним' })));
  }
  info.appendChild(by);
  top.appendChild(info);
  card.appendChild(top);

  if (inexistent) {
    info.appendChild(ui.el('span', { class: 'tag-inexistent', text: tr({ ro: 'Inexistent', en: 'Gone', ru: 'Не существует' }) }));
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
  if (f.download_count != null) meta.appendChild(ui.el('span', { text: f.download_count + ' ' + tr({ ro: 'descărcări', en: 'downloads', ru: 'скачиваний' }) }));
  card.appendChild(meta);

  if (f.description) card.appendChild(ui.el('p', { class: 'desc' }, [mentionText(f.description)]));
  if (f.comment) card.appendChild(ui.el('p', { class: 'desc', style: 'font-style:italic' }, [mentionText(f.comment)]));

  if (!f.direct && !inexistent) {
    card.appendChild(ui.el('span', { class: 'lock-note' }, [ui.icon('lock', { size: 13 }), document.createTextNode(tr({ ro: 'Doar cu cod', en: 'Code only', ru: 'Только по коду' }))]));
  }

  // acțiuni
  const actions = ui.el('div', { class: 'actions' });
  if (inexistent) {
    // fără descărcare
  } else if (f.ref) {
    const btn = ui.el('button', { class: 'btn btn-primary btn-sm', onclick: () => downloadByRef(btn, f.ref) }, [ui.icon('download', { size: 16 }), document.createTextNode(tr({ ro: 'Descarcă', en: 'Download', ru: 'Скачать' }))]);
    actions.appendChild(btn);
  } else {
    const a = ui.el('a', { class: 'btn btn-sm', attrs: { href: '#/code' } }, [ui.icon('hash', { size: 16 }), document.createTextNode(tr({ ro: 'Doar cu cod', en: 'Code only', ru: 'Только по коду' }))]);
    actions.appendChild(a);
  }
  card.appendChild(actions);
  return card;
}

async function downloadByRef(btn, ref) {
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = tr({ ro: 'Pregătesc…', en: 'Preparing…', ru: 'Готовлю…' });
  try {
    const { url } = await api.downloadDirect(ref);
    // descărcare directă prin navigare; nu fetch în memorie
    const a = document.createElement('a');
    a.href = (api.API_BASE || '') + url; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) {
    ui.toast((e && e.message) || tr({ ro: 'Descărcare eșuată.', en: 'Download failed.', ru: 'Скачивание не удалось.' }), 'err');
  } finally {
    btn.disabled = false; btn.innerHTML = old;
    if (!btn.firstChild) { btn.appendChild(ui.icon('download', { size: 16 })); btn.appendChild(document.createTextNode(tr({ ro: 'Descarcă', en: 'Download', ru: 'Скачать' }))); }
  }
}

// Listă de carduri (grid) cu skeleton la încărcare
export async function fileGrid(loadPromise, ctx, opts = {}) {
  const wrap = ui.el('div');
  wrap.appendChild(ui.skeletonsGrid(6));
  try {
    const { files } = await loadPromise;
    clearWrap(wrap);
    if (!files || !files.length) { wrap.appendChild(emptyState(tr({ ro: 'Nimic aici încă', en: 'Nothing here yet', ru: 'Пока ничего нет' }), tr({ ro: 'Nu am găsit fișiere.', en: 'No files found.', ru: 'Файлов не найдено.' }), 'inbox')); return wrap; }
    const g = ui.el('div', { class: 'file-grid' });
    files.forEach(f => g.appendChild(fileCard(f, ctx, opts)));
    wrap.appendChild(g);
  } catch (e) {
    clearWrap(wrap);
    wrap.appendChild(emptyState(tr({ ro: 'Nu am putut încărca', en: 'Could not load', ru: 'Не удалось загрузить' }), (e && e.message) || tr({ ro: 'Încearcă din nou.', en: 'Try again.', ru: 'Попробуй снова.' }), 'alert'));
  }
  return wrap;
}
function clearWrap(w) { while (w.firstChild) w.removeChild(w.firstChild); }

// Variantă sincronă: grila se construiește din date deja aduse (folosită cu live.js)
export function fileGridFrom(files, ctx, opts = {}) {
  const wrap = ui.el('div');
  if (!files || !files.length) { wrap.appendChild(emptyState(tr({ ro: 'Nimic aici încă', en: 'Nothing here yet', ru: 'Пока ничего нет' }), tr({ ro: 'Nu am găsit fișiere.', en: 'No files found.', ru: 'Файлов не найдено.' }), 'inbox')); return wrap; }
  api.warmCovers(files);
  const g = ui.el('div', { class: 'file-grid' });
  files.forEach(f => g.appendChild(fileCard(f, ctx, opts)));
  wrap.appendChild(g);
  return wrap;
}
