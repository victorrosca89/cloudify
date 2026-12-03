// profile.js — profil public #/u/{username}. Doar nume fișiere, dată, descriere. Fără ShareID/PIN.
import * as ui from '../ui.js';
import * as api from '../api.js';
import { mentionText } from '../mentions.js';

export async function render(ctx) {
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container' });
  c.appendChild(ui.skeletonsGrid(2));
  root.appendChild(c);
  try {
    const u = await api.profile(ctx.username);
    clear(c);
    if (!u) { c.appendChild(notFound()); return root; }

    // antet
    const head = ui.el('div', { class: 'card', style: 'margin-bottom:1.25rem' });
    const name = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center;flex-wrap:wrap' });
    name.appendChild(ui.el('h1', { text: '@' + u.username, style: 'margin:0' }));
    name.appendChild(ui.badgesFor(u.badges || []));
    head.appendChild(name);
    head.appendChild(ui.el('div', { class: 'mono muted', text: u.public_id, style: 'margin-top:.3rem' }));
    if (u.bio) head.appendChild(ui.el('p', { style: 'margin-top:.6rem' }, [mentionText(u.bio)]));
    c.appendChild(head);

    // fișiere
    c.appendChild(ui.el('h2', { text: 'Fișiere', style: 'margin-bottom:.75rem;font-size:1.3rem' }));
    if (u.files && u.files.length) {
      const list = ui.el('div', { class: 'stack' });
      u.files.forEach(f => {
        const card = ui.el('div', { class: 'card' + (f.status === 'inexistent' ? ' inexistent' : '') });
        card.appendChild(ui.el('div', { class: 'name', style: 'font-family:var(--serif);font-weight:700;font-size:1.1rem', text: f.name }));
        const meta = ui.el('div', { class: 'meta-row' });
        if (f.created_at) { const t = ui.el('span', { text: ui.relativeTime(f.created_at) }); t.setAttribute('title', ui.formatDate(f.created_at)); meta.appendChild(t); }
        if (f.status === 'inexistent') meta.appendChild(ui.el('span', { class: 'tag-inexistent', text: 'Inexistent' }));
        card.appendChild(meta);
        if (f.description) card.appendChild(ui.el('p', { class: 'desc' }, [mentionText(f.description)]));
        list.appendChild(card);
      });
      c.appendChild(list);
    } else {
      c.appendChild(ui.el('div', { class: 'empty', text: 'Niciun fișier public.' }));
    }

    // descărcate (doar dacă există în răspuns)
    if (u.downloaded) {
      c.appendChild(ui.el('h2', { text: 'Descărcate', style: 'margin:1.5rem 0 .75rem;font-size:1.3rem' }));
      if (u.downloaded.length) {
        const dl = ui.el('div', { class: 'table-wrap' });
        const t = ui.el('table', { class: 'tbl' });
        t.appendChild(ui.el('thead', {}, [ui.el('tr', {}, [ui.el('th', { text: 'Fișier' }), ui.el('th', { text: 'De la' }), ui.el('th', { text: 'Când' })])]));
        const tb = ui.el('tbody');
        u.downloaded.forEach(d => {
          const tr = ui.el('tr');
          tr.appendChild(ui.el('td', { text: d.file_name }));
          const fromCell = ui.el('td');
          if (typeof d.from === 'string') fromCell.appendChild(document.createTextNode(d.from));
          else if (d.from && d.from.username) { const a = ui.el('a', { text: '@' + d.from.username, attrs: { href: '#/u/' + d.from.username } }); fromCell.appendChild(a); }
          else fromCell.appendChild(document.createTextNode('Anonim'));
          tr.appendChild(fromCell);
          const tc = ui.el('td'); const tt = ui.el('span', { text: ui.relativeTime(d.ts) }); tt.setAttribute('title', ui.formatDate(d.ts)); tc.appendChild(tt); tr.appendChild(tc);
          tb.appendChild(tr);
        });
        t.appendChild(tb); dl.appendChild(t); c.appendChild(dl);
      } else {
        c.appendChild(ui.el('div', { class: 'empty', text: 'Nimic descărcat încă.' }));
      }
    }
  } catch (e) {
    clear(c);
    if (e && e.status === 404) c.appendChild(notFound()); else c.appendChild(ui.el('div', { class: 'empty' }, [ui.el('div', { class: 'big', text: 'Ceva nu a mers.' }), ui.el('p', { text: (e && e.message) || '' })]));
  }
  return root;
}
function clear(n) { while (n && n.firstChild) n.removeChild(n.firstChild); }
function notFound() {
  return ui.el('div', { class: 'empty' }, [ui.el('div', { class: 'big', text: 'Utilizator negăsit.' }), ui.el('p', { text: 'Nu mai există.' }), ui.el('a', { class: 'btn', attrs: { href: '#/explore' } }, [ui.icon('search', { size: 18 }), document.createTextNode('Caută altcineva')])]);
}
