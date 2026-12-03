// share.js — pagina fișierului, după ShareID (+ PIN dacă are): cine l-a trimis, descriere, comentariu,
// cine l-a descărcat și butonul „Descarcă”. Nimic nu se descarcă singur; descărcarea pornește doar din buton.
import * as ui from '../ui.js';
import * as api from '../api.js';
import { mentionText } from '../mentions.js';
import { formatSid, openShareModal } from './shared.js';
import { canPreview, previewInto } from '../preview.js';

export async function render(ctx) {
  const s = ctx.getShare();
  if (!s || !s.info) {                      // după reîncărcarea paginii PIN-ul nu mai e în memorie => înapoi la început
    setTimeout(() => ctx.navigate('#/code'), 0);
    return ui.el('div');
  }
  let f = s.info;
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container', style: 'max-width:860px' });
  root.appendChild(c);

  const steps = ui.el('ol', { class: 'steps-row', attrs: { 'aria-label': 'Pași' } });
  [['ShareID', 1], ['PIN', 2], ['Fișierul', 3]].forEach(([label, n]) => steps.appendChild(ui.el('li', { class: n < 3 ? 'done' : 'on' }, [ui.el('b', { text: String(n) }), ui.el('span', { text: label })])));
  c.appendChild(steps);

  const back = ui.el('a', { class: 'by', attrs: { href: '#/code' }, text: '← Alt cod', style: 'display:inline-block;margin-bottom:1rem', onclick: (e) => { e.preventDefault(); ctx.clearShare(); ctx.navigate('#/code'); } });
  c.appendChild(back);

  const body = ui.el('div', { class: 'stack', attrs: { 'data-testid': 'share-page' } });
  c.appendChild(body);
  paint();
  return root;

  function paint() {
    ui.clear(body);

    /* --- copertă (dacă are) --- */
    if (f.has_cover) {
      const cov = ui.el('img', { class: 'cover-img', attrs: { alt: 'Copertă', 'data-testid': 'share-cover' } });
      api.coverByCode(s.share_id, s.pin || '').then(b => { cov.src = URL.createObjectURL(b); }).catch(() => cov.remove());
      body.appendChild(cov);
    }
    /* --- antet: nume + stare --- */
    const head = ui.el('div', { class: 'card share-head' });
    head.appendChild(ui.el('div', { class: 'top' }, [ui.icon('file', { class: 'file-ico', size: 40 }), ui.el('div', { style: 'flex:1;min-width:0' }, [
      ui.el('h1', { text: f.name, style: 'font-size:clamp(1.6rem,5vw,2.4rem);word-break:break-word' }),
      ui.el('div', { class: 'meta-row', style: 'margin-top:.4rem' }, metaItems(f)),
    ])]));
    body.appendChild(head);

    /* --- cine a trimis (la vedere, sus) --- */
    const from = ui.el('div', { class: 'card share-from', attrs: { 'data-testid': 'share-from' } });
    from.appendChild(ui.el('div', { class: 'hint', text: 'Trimis de' }));
    const who = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;font-size:1.25rem;font-weight:800' });
    if (f.uploader && f.uploader.username) {
      who.appendChild(ui.el('a', { text: '@' + f.uploader.username, attrs: { href: '#/u/' + encodeURIComponent(f.uploader.username) } }));
      who.appendChild(ui.badgesFor(f.uploader.badges || []));
      if (f.uploader.public_id) who.appendChild(ui.el('span', { class: 'mono muted', style: 'font-size:.9rem;font-weight:600', text: f.uploader.public_id }));
    } else {
      who.appendChild(ui.el('span', { text: 'Anonim' }));
      if (f.uploader_real && f.uploader_real.username) who.appendChild(ui.el('span', { class: 'muted', style: 'font-size:.9rem;font-weight:600', text: '(tu vezi: @' + f.uploader_real.username + ')' }));
    }
    from.appendChild(who);
    if (f.created_at) from.appendChild(ui.el('div', { class: 'muted', style: 'margin-top:.2rem', text: 'Încărcat ' + ui.formatDate(f.created_at) }));
    body.appendChild(from);

    /* --- descriere + comentariu --- */
    const text = ui.el('div', { class: 'grid cols-2', style: 'align-items:start' });
    text.appendChild(textCard('Descriere', f.description, 'Cel care l-a trimis nu a adăugat o descriere.'));
    text.appendChild(textCard('Comentariu', f.comment, 'Nu a adăugat niciun comentariu.'));
    body.appendChild(text);

    /* --- acțiuni --- */
    const actions = ui.el('div', { class: 'card' });
    const dl = ui.el('button', { class: 'btn btn-primary btn-lg btn-block', type: 'button', attrs: { 'data-testid': 'share-download' } }, [ui.icon('download', { size: 20 }), document.createTextNode('Descarcă fișierul')]);
    dl.addEventListener('click', () => download(dl));
    actions.appendChild(dl);
    const row = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.7rem' });
    row.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => openShareModal({ share_id: f.share_id, name: f.name, expires_at: f.expires_at, noPinBox: true }, { title: 'Trimite mai departe' }) }, [ui.icon('hash', { size: 16 }), document.createTextNode('Link și cod QR')]));
    const fullName = f.name + (f.ext ? '.' + f.ext : '');
    if (canPreview(fullName, '')) {
      const host = ui.el('div', { class: 'pv-host' });
      const pb = ui.el('button', { class: 'btn btn-sm', type: 'button', attrs: { 'data-testid': 'share-preview' }, onclick: async () => {
        pb.disabled = true; pb.textContent = 'Se încarcă previzualizarea…';
        try { const { url } = await api.previewTicket(s.share_id, s.pin || ''); await previewInto(host, await api.fetchTicket(url), fullName); pb.remove(); }
        catch (e) { pb.disabled = false; pb.textContent = 'Previzualizează'; ui.toast((e && e.message) || 'Nu am putut crea previzualizarea.', 'err'); }
      } }, [ui.icon('eye', { size: 16 }), document.createTextNode('Previzualizează')]);
      row.appendChild(pb);
      actions.appendChild(row); actions.appendChild(host);
    } else actions.appendChild(row);
    actions.appendChild(ui.el('p', { class: 'hint', style: 'margin:.7rem 0 0', text: 'Fișierul se descarcă printr-un link temporar, valabil câteva secunde.' }));
    body.appendChild(actions);

    /* --- cine a descărcat --- */
    const dls = ui.el('div', { class: 'card', attrs: { 'data-testid': 'share-downloads' } });
    dls.appendChild(ui.el('h3', { text: 'Cine a descărcat', style: 'margin-bottom:.2rem;font-size:1.25rem' }));
    dls.appendChild(ui.el('p', { class: 'muted', style: 'margin-bottom:.6rem', text: (f.download_count || 0) + (f.download_count === 1 ? ' descărcare în total' : ' descărcări în total') }));
    if (!f.downloads || !f.downloads.length) {
      dls.appendChild(ui.el('p', { class: 'muted', style: 'margin:0', text: f.downloads_hidden ? '' : 'Nimeni încă.' }));
    } else {
      const list = ui.el('div', { class: 'stack', style: 'gap:0' });
      f.downloads.forEach(d => {
        const r = ui.el('div', { class: 'by dl-row' });
        const left = ui.el('span', { style: 'display:flex;gap:.4rem;align-items:center;min-width:0' });
        if (d.username) { left.appendChild(ui.el('a', { text: '@' + d.username, attrs: { href: '#/u/' + encodeURIComponent(d.username) } })); left.appendChild(ui.badgesFor(d.badges || [])); }
        else left.appendChild(ui.el('span', { class: 'muted', text: 'Utilizator șters' }));
        r.appendChild(left);
        const t = ui.el('span', { class: 'muted', style: 'font-size:.85rem', text: ui.relativeTime(d.ts) });
        t.setAttribute('title', ui.formatDate(d.ts));
        r.appendChild(t);
        list.appendChild(r);
      });
      dls.appendChild(list);
    }
    if (f.downloads_hidden) dls.appendChild(ui.el('p', { class: 'hint', style: 'margin:.5rem 0 0', text: '+ ' + f.downloads_hidden + (f.downloads_hidden === 1 ? ' utilizator și-a ascuns descărcările.' : ' utilizatori și-au ascuns descărcările.') }));
    body.appendChild(dls);
    ui.attachTips(body);
  }

  function metaItems(f) {
    const out = [];
    out.push(ui.el('span', { class: 'chip on', text: 'Activ' }));
    if (f.size != null) out.push(ui.el('span', { text: ui.formatSize(f.size) }));
    out.push(ui.el('span', { text: f.has_pin ? 'cu PIN' : 'fără PIN' }));
    if (f.expires_at) out.push(ui.el('span', { text: 'se șterge peste ' + ui.timeUntil(f.expires_at) }));
    return out;
  }

  function textCard(title, value, empty) {
    const card = ui.el('div', { class: 'card' });
    card.appendChild(ui.el('div', { class: 'hint', text: title }));
    if (value) card.appendChild(ui.el('p', { class: 'desc', style: 'margin:.3rem 0 0;white-space:pre-wrap' }, [mentionText(value)]));
    else card.appendChild(ui.el('p', { class: 'muted', style: 'margin:.3rem 0 0', text: empty }));
    return card;
  }

  async function download(btn) {
    const old = Array.from(btn.childNodes);
    btn.disabled = true; btn.replaceChildren(ui.icon('spinner', { size: 20 }), document.createTextNode('Pregătesc…'));
    try {
      const { url } = await api.downloadCode(s.share_id, s.pin || '');
      ui.toast('Descărcarea a început.', 'ok');
      const a = document.createElement('a');
      a.href = (api.API_BASE || '') + url; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(refresh, 2500);                 // actualizăm lista „Cine a descărcat”
    } catch (e) {
      ui.toast((e && e.message) || 'Descărcare eșuată.', 'err');
      if (e && e.status === 410) { ctx.clearShare(); setTimeout(() => ctx.navigate('#/code'), 900); }
    } finally {
      btn.disabled = false; btn.replaceChildren(...old);
    }
  }

  async function refresh() {
    if (!document.body.contains(root)) return;     // am plecat de pe pagină
    try { f = await api.shareOpen(s.share_id, s.pin || ''); s.info = f; paint(); } catch { /* rămâne lista veche */ }
  }
}
