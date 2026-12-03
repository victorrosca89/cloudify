// notfound.js — 404 / eroare.
import * as ui from '../ui.js';

export async function render(ctx) {
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container center' });
  c.appendChild(ui.el('div', { class: 'empty' }, [
    ui.el('div', { class: 'big', text: '404' }),
    ui.el('div', { class: 'big', text: 'Nu există.' }),
    ui.el('p', { text: 'Pagina nu mai e aici. Sau nu a fost niciodată.' }),
  ]));
  const row = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;justify-content:center;margin-top:1rem' });
  const pre = ctx && ctx.isAdminPage ? '../' : '';
  row.appendChild(ui.el('a', { class: 'btn btn-primary', attrs: { href: pre + '#/' } }, [ui.icon('cloud', { size: 18 }), document.createTextNode('Acasă')]));
  row.appendChild(ui.el('a', { class: 'btn', attrs: { href: pre + '#/explore' } }, [ui.icon('search', { size: 18 }), document.createTextNode('Explorează')]));
  c.appendChild(row);
  root.appendChild(c);
  return root;
}
