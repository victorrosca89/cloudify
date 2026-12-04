// home.js — ecran de acasă (logat). Acum și cu plăcuța de Grupuri.
import * as ui from '../ui.js';
import * as api from '../api.js';
import { fileGridFrom, liveStats } from './shared.js';
import { live, peek } from '../live.js';
import { tr } from '../i18n.js';

const T = {
  hi: { ro: (u) => `Salut, @${u}`, en: (u) => `Hi, @${u}`, ru: (u) => `Привет, @${u}` },
  id: { ro: 'ID', en: 'ID', ru: 'ID' },
  groupsT: { ro: 'Grupuri', en: 'Groups', ru: 'Группы' },
  groupsD: { ro: 'Creează un grup, invită utilizatorii și vorbiți în mesaje partajate.', en: 'Create a group, invite people and talk in shared messages.', ru: 'Создай группу, пригласи людей и общайтесь в общих сообщениях.' },
  codeT: { ro: 'Descarcă cu cod', en: 'Download with code', ru: 'Скачать по коду' },
  codeD: { ro: 'Pui ShareID-ul, apoi PIN-ul dacă are. Poți scana și un cod QR.', en: 'Enter the ShareID, then the PIN if it has one. You can also scan a QR code.', ru: 'Вводишь ShareID, затем PIN, если он есть. Можно и QR-код отсканировать.' },
  upT: { ro: 'Încarcă un fișier', en: 'Upload a file', ru: 'Загрузить файл' },
  upD: { ro: 'Primești un cod pe care îl dai mai departe.', en: 'You get a code to pass along.', ru: 'Получаешь код и передаёшь его дальше.' },
  recent: { ro: 'Fișiere recente', en: 'Recent files', ru: 'Последние файлы' },
  loadErr: { ro: 'Nu am putut încărca', en: 'Could not load', ru: 'Не удалось загрузить' },
  retry: { ro: 'Încearcă din nou.', en: 'Try again.', ru: 'Попробуй снова.' },
};

export async function render(ctx) {
  const u = ctx.user;
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container' });

  // salut
  const hello = ui.el('div', { style: 'margin-bottom:1.5rem' });
  hello.appendChild(ui.el('h1', { text: tr(T.hi, u.username) }));
  const sub = ui.el('div', { class: 'by', style: 'font-size:1.05rem;display:flex;gap:.5rem;align-items:center' });
  sub.appendChild(document.createTextNode(tr(T.id) + ' '));
  const pid = ui.el('span', { class: 'mono', text: u.public_id });
  sub.appendChild(pid);
  sub.appendChild(ui.badgesFor(u.badges || []));
  hello.appendChild(sub);
  c.appendChild(hello);

  c.appendChild(liveStats());

  // trei plăci: descărcare cu cod, încărcare și grupuri
  const plaques = ui.el('div', { class: 'grid cols-3', style: 'margin-bottom:2rem' });
  const dl = ui.el('a', { class: 'plaque', attrs: { href: '#/code' } });
  dl.appendChild(ui.icon('hash', { class: 'ico', size: 44 }));
  dl.appendChild(ui.el('h3', { text: tr(T.codeT) }));
  dl.appendChild(ui.el('span', { class: 'muted', text: tr(T.codeD) }));
  plaques.appendChild(dl);

  const up = ui.el('a', { class: 'plaque', attrs: { href: '#/upload' } });
  up.appendChild(ui.icon('upload', { class: 'ico', size: 44 }));
  up.appendChild(ui.el('h3', { text: tr(T.upT) }));
  up.appendChild(ui.el('span', { class: 'muted', text: tr(T.upD) }));
  plaques.appendChild(up);

  const grp = ui.el('a', { class: 'plaque plaque-groups', attrs: { href: '#/grupuri', 'data-testid': 'home-groups-card' } });
  grp.appendChild(ui.icon('users', { class: 'ico', size: 44 }));
  grp.appendChild(ui.el('h3', { text: tr(T.groupsT) }));
  grp.appendChild(ui.el('span', { class: 'muted', text: tr(T.groupsD) }));
  plaques.appendChild(grp);
  c.appendChild(plaques);

  // recente
  c.appendChild(ui.el('h2', { text: tr(T.recent), style: 'margin-bottom:1rem' }));
  const recentWrap = ui.el('div');
  c.appendChild(recentWrap);
  root.appendChild(c);

  // Pagina apare IMEDIAT; lista vine din cache (dacă o avem), apoi se reîmprospătează singură la 8 secunde
  if (peek('files:20') === undefined) recentWrap.appendChild(ui.skeletonsGrid(6));
  live({
    key: 'files:20', host: root, every: 8000, load: () => api.listFiles(20),
    render: (d) => { while (recentWrap.firstChild) recentWrap.removeChild(recentWrap.firstChild); recentWrap.appendChild(fileGridFrom(d.files, ctx)); },
    onError: (e) => { while (recentWrap.firstChild) recentWrap.removeChild(recentWrap.firstChild); recentWrap.appendChild(ui.el('div', { class: 'empty' }, [ui.el('div', { class: 'big', text: tr(T.loadErr) }), ui.el('p', { text: (e && e.message) || tr(T.retry) })])); },
  });
  return root;
}
