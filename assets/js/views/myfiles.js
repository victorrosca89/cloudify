// myfiles.js — fișierele mele (vederea proprietarului: ShareID + PIN vizibile aici).
import * as ui from '../ui.js';
import * as api from '../api.js';
import { attachMentions, mentionText } from '../mentions.js';
import { sendLinkButton, openShareModal } from './shared.js';

export async function render(ctx) {
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container' });
  c.appendChild(ui.el('h1', { text: 'Fișierele mele', style: 'margin-bottom:.25rem' }));
  c.appendChild(ui.el('p', { class: 'muted', text: 'Aici vezi ShareID și PIN. Păstrează-le în siguranță.', style: 'margin-bottom:1.25rem' }));
  const list = ui.el('div', { class: 'stack' });
  c.appendChild(list);
  root.appendChild(c);

  list.appendChild(ui.skeletonsGrid(3));
  try {
    const { files } = await api.myFiles();
    clear(list);
    if (!files.length) { list.appendChild(emptyMy()); return root; }
    files.forEach(f => list.appendChild(myCard(f, ctx, () => refresh(ctx, list))));
  } catch (e) {
    clear(list);
    list.appendChild(ui.el('div', { class: 'empty' }, [ui.el('div', { class: 'big', text: 'Nu am putut încărca' }), ui.el('p', { text: (e && e.message) || 'Încearcă din nou.' })]));
  }
  return root;
}
async function refresh(ctx, list) {
  clear(list); list.appendChild(ui.skeletonsGrid(3));
  try {
    const { files } = await api.myFiles();
    clear(list);
    files.forEach(f => list.appendChild(myCard(f, ctx, () => refresh(ctx, list))));
  } catch (e) { clear(list); list.appendChild(ui.el('div', { class: 'empty', text: 'Reîncărcare eșuată.' })); }
}
function clear(n) { while (n && n.firstChild) n.removeChild(n.firstChild); }

function emptyMy() {
  return ui.el('div', { class: 'empty' }, [ui.el('div', { class: 'big', text: 'Niciun fișier' }), ui.el('p', { text: 'Încarcă primul și primești un cod.' }), ui.el('a', { class: 'btn btn-primary', attrs: { href: '#/upload' } }, [ui.icon('upload', { size: 18 }), document.createTextNode('Încarcă')])]);
}

function statusTag(f) {
  if (f.status === 'inexistent') return ui.el('span', { class: 'tag-inexistent', text: 'Inexistent' });
  const parts = [];
  parts.push(ui.el('span', { class: 'chip on', text: 'Activ' }));
  if (f.expires_at) parts.push(ui.el('span', { class: 'muted', text: 'expiră în ' + ui.timeUntil(f.expires_at) }));
  return ui.el('span', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center' }, parts);
}

function myCard(f, ctx, onRefresh) {   // ctx are navigate/setShare
  const card = ui.el('article', { class: 'file-card' });
  const head = ui.el('div', { class: 'top' });
  head.appendChild(ui.icon('file', { class: 'file-ico' }));
  const info = ui.el('div', { style: 'flex:1;min-width:0' });
  info.appendChild(ui.el('div', { class: 'name', text: f.name }));
  info.appendChild(statusTag(f));
  head.appendChild(info);
  card.appendChild(head);

  // ShareID + PIN
  const codes = ui.el('div', { class: 'grid cols-2', style: 'margin:.6rem 0;gap:.6rem' });
  codes.appendChild(codeBox('ShareID', f.share_id, true));
  const pinBox = pinCell(f, onRefresh);
  codes.appendChild(pinBox.wrap);
  card.appendChild(codes);

  // meta
  const meta = ui.el('div', { class: 'meta-row' });
  if (f.created_at) { const t = ui.el('span', { text: ui.relativeTime(f.created_at) }); t.setAttribute('title', ui.formatDate(f.created_at)); meta.appendChild(t); }
  if (f.size != null) meta.appendChild(ui.el('span', { text: ui.formatSize(f.size) }));
  meta.appendChild(ui.el('span', { text: (f.download_count || 0) + ' descărcări' }));
  if (f.anonymous) meta.appendChild(ui.el('span', { text: 'anonim' }));
  if (f.recipients && f.recipients.length) meta.appendChild(ui.el('span', { text: f.recipients.length + ' destinatari' }));
  card.appendChild(meta);

  if (f.description) card.appendChild(ui.el('p', { class: 'desc' }, [mentionText(f.description)]));
  if (f.comment) card.appendChild(ui.el('p', { class: 'desc', style: 'font-style:italic' }, [mentionText(f.comment)]));
  if (f.notes) card.appendChild(ui.el('p', { class: 'desc', style: 'color:var(--ink)', text: 'Notițe: ' + f.notes }));
  if (!f.direct && f.status === 'active') card.appendChild(ui.el('span', { class: 'lock-note' }, [ui.icon('lock', { size: 13 }), document.createTextNode('Doar cu cod')]));
  if (f.sha256) { const h = ui.el('div', { class: 'mono muted', style: 'font-size:.78rem;word-break:break-all' }, [document.createTextNode('sha256: '), ui.el('span', { text: f.sha256 })]); card.appendChild(h); }

  // acțiuni
  const actions = ui.el('div', { class: 'actions', style: 'flex-wrap:wrap' });
  if (f.status === 'active') {
    actions.appendChild(ui.el('button', { class: 'btn btn-sm', onclick: () => openShareModal({ share_id: f.share_id, pin: f.pin, name: f.name, expires_at: f.expires_at }, { title: 'Cod, link și QR' }) }, [ui.icon('hash', { size: 16 }), document.createTextNode('QR')]));
    actions.appendChild(ui.el('button', { class: 'btn btn-sm', onclick: async () => { try { const info = await api.shareOpen(f.share_id, f.pin || ''); ctx.setShare({ share_id: f.share_id, pin: f.pin || '', info }); ctx.navigate('#/share'); } catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); } } }, [ui.icon('eye', { size: 16 }), document.createTextNode('Detalii')]));
    actions.appendChild(sendLinkButton(f.share_id, f.name, 'Trimite fișierul', { pin: f.pin, expires_at: f.expires_at }));
    actions.appendChild(ui.el('button', { class: 'btn btn-sm', onclick: () => editModal(f, onRefresh) }, [ui.icon('edit', { size: 16 }), document.createTextNode('Editează')]));
    if (f.pin) actions.appendChild(ui.el('button', { class: 'btn btn-sm', onclick: () => regenPin(f, onRefresh) }, [ui.icon('refresh', { size: 16 }), document.createTextNode('Regenerează PIN')]));
    actions.appendChild(ui.el('button', { class: 'btn btn-sm', onclick: () => setPinModal(f, onRefresh) }, [ui.icon('key', { size: 16 }), document.createTextNode('Setează PIN')]));
  }
  actions.appendChild(ui.el('button', { class: 'btn btn-danger btn-sm', onclick: () => delFile(f, onRefresh) }, [ui.icon('trash', { size: 16 }), document.createTextNode('Șterge')]));
  card.appendChild(actions);
  return card;
}

function codeBox(label, value, copy) {
  const box = ui.el('div', { class: 'card', style: 'padding:.6rem .7rem;box-shadow:var(--shadow-sm)' });
  box.appendChild(ui.el('div', { class: 'hint', text: label }));
  const row = ui.el('div', { class: 'by', style: 'display:flex;align-items:center;gap:.4rem' });
  const v = ui.el('span', { class: 'mono', text: value || '—', style: 'font-weight:700;font-size:1.05rem;word-break:break-all' });
  row.appendChild(v);
  if (copy && value) row.appendChild(ui.el('button', { class: 'icon-btn btn-sm', attrs: { 'aria-label': 'Copiază' }, onclick: () => ui.copyText(value, label + ' copiat') }, [ui.icon('copy', { size: 16 })]));
  box.appendChild(row);
  return box;
}

function pinCell(f, onRefresh) {
  const wrap = ui.el('div', { class: 'card', style: 'padding:.6rem .7rem;box-shadow:var(--shadow-sm)' });
  wrap.appendChild(ui.el('div', { class: 'hint', text: 'PIN' }));
  const row = ui.el('div', { class: 'by', style: 'display:flex;align-items:center;gap:.4rem' });
  const v = ui.el('span', { class: 'mono', text: '••••••', style: 'font-weight:700;font-size:1.05rem' });
  row.appendChild(v);
  let shown = false;
  const eye = ui.el('button', { class: 'icon-btn btn-sm', attrs: { 'aria-label': 'Arată PIN' }, onclick: () => { shown = !shown; v.textContent = shown ? (f.pin || '—') : '••••••'; eye.setAttribute('aria-label', shown ? 'Ascunde PIN' : 'Arată PIN'); eye.replaceChildren(ui.icon(shown ? 'eye' : 'lock', { size: 16 })); } }, [ui.icon('lock', { size: 16 })]);
  row.appendChild(eye);
  if (f.pin) row.appendChild(ui.el('button', { class: 'icon-btn btn-sm', attrs: { 'aria-label': 'Copiază PIN' }, onclick: () => ui.copyText(f.pin, 'PIN copiat') }, [ui.icon('copy', { size: 16 })]));
  if (!f.pin) {
    v.textContent = 'fără PIN';
    row.removeChild(eye);
  }
  wrap.appendChild(row);
  return { wrap };
}

function editModal(f, onRefresh) {
  const body = ui.el('div', { class: 'stack' });
  const nameI = mkInput('Nume afișat', f.name);
  const descI = mkArea('Descriere', f.description);
  const commI = mkArea('Comentariu', f.comment);
  const notesI = mkArea('Notițe (private)', f.notes);
  attachMentions(descI.input); attachMentions(commI.input);
  body.append(nameI.wrap, descI.wrap, commI.wrap, notesI.wrap);
  ui.openModal({
    title: 'Editează fișierul',
    body,
    actions: [
      { label: 'Renunță', kind: 'btn-ghost' },
      { label: 'Salvează', kind: 'btn-primary', onClick: async ({ close }) => {
        try { await api.editFile(f.share_id, { name: nameI.input.value, description: descI.input.value, comment: commI.input.value, notes: notesI.input.value }); ui.toast('Salvat.', 'ok'); close(); onRefresh(); }
        catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
      } },
    ],
  });
}
function setPinModal(f, onRefresh) {
  const body = ui.el('div', { class: 'stack' });
  const pin = ui.pinBoxes();
  body.appendChild(ui.el('div', { class: 'field' }, [ui.el('label', { text: 'PIN nou (6 cifre)' }), pin.wrap]));
  ui.openModal({
    title: 'Setează PIN',
    body,
    actions: [
      { label: 'Renunță', kind: 'btn-ghost' },
      { label: 'Setează', kind: 'btn-primary', onClick: async ({ close }) => {
        const val = pin.getValue();
        if (!/^\d{6}$/.test(val)) { pin.setError(true); ui.toast('PIN-ul trebuie să aibă 6 cifre.', 'err'); return; }
        try { await api.changePin(f.share_id, 'set', val); ui.toast('PIN setat.', 'ok'); close(); onRefresh(); }
        catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
      } },
    ],
  });
}
async function regenPin(f, onRefresh) {
  const ok = await ui.confirmDialog({ title: 'Regenerează PIN?', message: 'PIN-ul vechi nu va mai merge.', confirmLabel: 'Regenerează' });
  if (!ok) return;
  try { await api.changePin(f.share_id, 'regenerate'); ui.toast('PIN regenerat.', 'ok'); onRefresh(); }
  catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
}
async function delFile(f, onRefresh) {
  const ok = await ui.confirmDialog({ title: 'Ștergi fișierul?', message: '„' + f.name + '” devine inexistent. Nu se mai poate descărca.', confirmLabel: 'Șterge', danger: true });
  if (!ok) return;
  try { await api.deleteFile(f.share_id); ui.toast('Șters.', 'ok'); onRefresh(); }
  catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
}

function mkInput(label, val) { const wrap = ui.el('div', { class: 'field' }); wrap.appendChild(ui.el('label', { text: label })); const i = ui.el('input', { class: 'input', attrs: { value: val || '' } }); wrap.appendChild(i); return { wrap, input: i }; }
function mkArea(label, val) { const wrap = ui.el('div', { class: 'field' }); wrap.appendChild(ui.el('label', { text: label })); const i = ui.el('textarea', { class: 'textarea' }); i.value = val || ''; wrap.appendChild(i); return { wrap, input: i }; }
