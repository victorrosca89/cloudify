// published.js — pagina de după publicare: confirmare clară + toate specificațiile fișierului + „Trimite fișierul”.
import * as ui from '../ui.js';
import * as api from '../api.js';
import { shareBlock, sendLinkButton } from './shared.js';
import { previewInto, canPreview } from '../preview.js';

export async function render(ctx) {
  const list = ctx.getPublished();
  if (!list || !list.length) { setTimeout(() => ctx.navigate('#/myfiles'), 0); return ui.el('div'); }
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container', style: 'max-width:900px' });
  root.appendChild(c);

  const many = list.length > 1;
  const banner = ui.el('div', { class: 'card pub-banner', attrs: { role: 'status', 'aria-live': 'polite', 'data-testid': 'publish-confirmation' } });
  banner.appendChild(ui.el('div', { class: 'pub-check' }, [ui.icon('check', { size: 34 })]));
  banner.appendChild(ui.el('div', {}, [
    ui.el('h1', { text: many ? list.length + ' fișiere publicate cu succes!' : 'Fișier publicat cu succes!', style: 'font-size:clamp(1.7rem,5vw,2.5rem)' }),
    ui.el('p', { class: 'muted', style: 'margin:.3rem 0 0', text: 'Totul e salvat și criptat. Mai jos ai ShareID-ul, PIN-ul, linkul și codul QR. Apasă „Trimite fișierul” ca să primești un mesaj gata de trimis.' }),
  ]));
  c.appendChild(banner);

  list.forEach((f) => c.appendChild(fileCard(f, ctx)));

  const foot = ui.el('div', { class: 'by', style: 'display:flex;gap:.6rem;flex-wrap:wrap;margin-top:1rem' });
  foot.appendChild(ui.el('a', { class: 'btn', attrs: { href: '#/upload' }, onclick: () => ctx.clearPublished() }, [ui.icon('upload', { size: 16 }), document.createTextNode('Încarcă alt fișier')]));
  foot.appendChild(ui.el('a', { class: 'btn', attrs: { href: '#/myfiles' } }, [document.createTextNode('Fișierele mele')]));
  c.appendChild(foot);
  return root;
}

function row(dl, k, v) {
  if (v == null || v === '') return;
  dl.appendChild(ui.el('dt', { text: k }));
  dl.appendChild(ui.el('dd', {}, [v.nodeType ? v : document.createTextNode(String(v))]));
}

function fileCard(f, ctx) {
  const card = ui.el('article', { class: 'card pub-file', attrs: { 'data-testid': 'published-file' } });
  const ext = (String(f.name || '').split('.').pop() || '').toUpperCase();
  card.appendChild(ui.el('div', { class: 'top', style: 'display:flex;gap:.8rem;align-items:center;margin-bottom:.8rem' }, [
    ui.icon('file', { class: 'file-ico', size: 36 }),
    ui.el('div', { style: 'min-width:0;flex:1' }, [
      ui.el('h2', { text: f.name || 'fișier', style: 'font-size:1.4rem;word-break:break-word' }),
      ui.el('div', { class: 'meta-row' }, [ui.el('span', { class: 'chip on', text: 'Activ' }), ui.el('span', { text: f.pin ? 'cu PIN' : 'fără PIN' }), ui.el('span', { text: ui.formatSize(f.size || (f.file && f.file.size) || 0) })]),
    ]),
  ]));

  const mainBtns = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem' });
  const send = sendLinkButton(f.share_id, f.name, 'TRIMITE FIȘIERUL', { pin: f.pin, expires_at: f.expires_at });
  send.classList.remove('btn-sm'); send.classList.add('btn-lg');
  mainBtns.appendChild(send);
  mainBtns.appendChild(ui.el('button', { class: 'btn btn-lg', type: 'button', onclick: async () => {
    try { const info = await api.shareOpen(f.share_id, f.pin || ''); ctx.setShare({ share_id: f.share_id, pin: f.pin || '', info }); ctx.navigate('#/share'); }
    catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
  } }, [document.createTextNode('Pagina fișierului')]));
  card.appendChild(mainBtns);

  card.appendChild(shareBlock({ share_id: f.share_id, pin: f.pin, expires_at: f.expires_at }, false, { hideName: true, noSend: true }));

  card.appendChild(ui.el('h3', { text: 'Specificațiile fișierului', style: 'margin:1.2rem 0 .5rem;font-size:1.15rem' }));
  const dl = ui.el('dl', { class: 'spec-list', attrs: { 'data-testid': 'file-specs' } });
  row(dl, 'Nume', f.name);
  row(dl, 'Tip', (ext ? ext + ' · ' : '') + ((f.file && f.file.type) || 'necunoscut'));
  row(dl, 'Mărime', ui.formatSize(f.size || (f.file && f.file.size) || 0));
  row(dl, 'Publicat', f.created_at ? ui.formatDate(f.created_at) : ui.formatDate(new Date().toISOString()));
  row(dl, 'Se șterge', f.expires_at ? ui.formatDate(f.expires_at) + ' (peste ' + ui.timeUntil(f.expires_at) + ')' : '');
  row(dl, 'Acces', f.pin ? 'Doar cu ShareID + PIN' : (f.direct ? 'Public în Explorare (descărcare directă)' : 'Doar cu ShareID'));
  row(dl, 'Publicat ca', f.anonymous ? 'Anonim' : 'Cu numele tău');
  row(dl, 'Destinatari', (f.recipients || []).join(', '));
  row(dl, 'Descriere', f.description || '—');
  row(dl, 'Comentariu', f.comment || '—');
  row(dl, 'Descărcări', String(f.download_count || 0));
  if (f.sha256) row(dl, 'Amprentă SHA-256', ui.el('code', { text: String(f.sha256).slice(0, 24) + '…' }));
  card.appendChild(dl);

  if (f.file && canPreview(f.name, f.file.type)) {
    const host = ui.el('div', { class: 'pv-host' });
    const btn = ui.el('button', { class: 'btn btn-sm', type: 'button', style: 'margin-top:.8rem', onclick: async () => {
      btn.disabled = true; btn.textContent = 'Se încarcă previzualizarea…';
      await previewInto(host, f.file, f.name);
      btn.remove();
    } }, [ui.icon('eye', { size: 16 }), document.createTextNode('Previzualizează fișierul')]);
    card.appendChild(btn); card.appendChild(host);
  }
  return card;
}
