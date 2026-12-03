// home.js — ecran de acasă (logat).
import * as ui from '../ui.js';
import * as api from '../api.js';
import { fileGrid, liveStats } from './shared.js';

export async function render(ctx) {
  const u = ctx.user;
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container' });

  // salut
  const hello = ui.el('div', { style: 'margin-bottom:1.5rem' });
  hello.appendChild(ui.el('h1', { text: 'Salut, @' + u.username }, ));
  const sub = ui.el('div', { class: 'by', style: 'font-size:1.05rem;display:flex;gap:.5rem;align-items:center' });
  sub.appendChild(document.createTextNode('ID ' ));
  const pid = ui.el('span', { class: 'mono', text: u.public_id });
  sub.appendChild(pid);
  sub.appendChild(ui.badgesFor(u.badges || []));
  hello.appendChild(sub);
  c.appendChild(hello);

  c.appendChild(liveStats());

  // două plăci
  const plaques = ui.el('div', { class: 'grid cols-2', style: 'margin-bottom:2rem' });
  const dl = ui.el('a', { class: 'plaque', attrs: { href: '#/code' } });
  dl.appendChild(ui.icon('hash', { class: 'ico', size: 44 }));
  dl.appendChild(ui.el('h3', { text: 'Descarcă cu cod' }));
  dl.appendChild(ui.el('span', { class: 'muted', text: 'Pui ShareID-ul, apoi PIN-ul dacă are. Poți scana și un cod QR.' }));
  plaques.appendChild(dl);

  const up = ui.el('a', { class: 'plaque', attrs: { href: '#/upload' } });
  up.appendChild(ui.icon('upload', { class: 'ico', size: 44 }));
  up.appendChild(ui.el('h3', { text: 'Încarcă un fișier' }));
  up.appendChild(ui.el('span', { class: 'muted', text: 'Primești un cod pe care îl dai mai departe.' }));
  plaques.appendChild(up);
  c.appendChild(plaques);

  // recente
  c.appendChild(ui.el('h2', { text: 'Fișiere recente', style: 'margin-bottom:1rem' }));
  const recentWrap = ui.el('div');
  c.appendChild(recentWrap);
  root.appendChild(c);

  // încărcare asincronă
  recentWrap.appendChild(await fileGrid(api.listFiles(20), ctx));

  return root;
}
