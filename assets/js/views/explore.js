// explore.js — explorează: căutare + filtre + rezultate (utilizatori, apoi fișiere).
import * as ui from '../ui.js';
import * as api from '../api.js';
import { live, peek } from '../live.js';
import { fileCard, emptyState } from './shared.js';
import { tr } from '../i18n.js';

const T = {
  title: { ro: 'Explorează', en: 'Explore', ru: 'Обзор' },
  q: { ro: 'Caută', en: 'Search', ru: 'Поиск' },
  qPh: { ro: 'text, @user sau #ID', en: 'text, @user or #ID', ru: 'текст, @user или #ID' },
  by: { ro: 'După', en: 'By', ru: 'Критерий' },
  from: { ro: 'De la', en: 'From', ru: 'С' },
  to: { ro: 'Până la', en: 'To', ru: 'По' },
  users: { ro: 'Utilizatori', en: 'Users', ru: 'Пользователи' },
  files: { ro: 'Fișiere', en: 'Files', ru: 'Файлы' },
  none: { ro: 'Nimic găsit', en: 'Nothing found', ru: 'Ничего не найдено' },
  noneD: { ro: 'Schimbă cuvintele sau filtrele.', en: 'Change the words or the filters.', ru: 'Измени слова или фильтры.' },
  fail: { ro: 'Căutarea a eșuat', en: 'Search failed', ru: 'Поиск не удался' },
  retry: { ro: 'Încearcă din nou.', en: 'Try again.', ru: 'Попробуй снова.' },
};

export async function render(ctx) {
  const isAdmin = ctx.can('view_all');
  const byOpts = [
    ...[['all', tr({ ro: 'Toate', en: 'All', ru: 'Все' })], ['username', tr({ ro: 'Username', en: 'Username', ru: 'Юзернейм' })], ['filename', tr({ ro: 'Nume fișier', en: 'File name', ru: 'Имя файла' })], ['date', tr({ ro: 'Dată', en: 'Date', ru: 'Дата' })], ['user_id', tr({ ro: 'ID utilizator (#0ADM)', en: 'User ID (#0ADM)', ru: 'ID пользователя (#0ADM)' })]],
    ...(isAdmin ? [['file_id', tr({ ro: 'ID fișier', en: 'File ID', ru: 'ID файла' })]] : []),
  ];

  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container' });
  c.appendChild(ui.el('h1', { text: tr(T.title) }));

  // bară filtre
  const bar = ui.el('div', { class: 'card', style: 'margin-bottom:1.25rem' });
  const form = ui.el('form', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:1rem;align-items:end' });

  const qField = ui.el('div', { class: 'field', style: 'margin:0' });
  qField.appendChild(ui.el('label', { text: tr(T.q), attrs: { for: 'ex-q' } }));
  const qInput = ui.el('input', { class: 'input', attrs: { id: 'ex-q', name: 'q', placeholder: tr(T.qPh), autocomplete: 'off' } });
  if (ctx.getSearchQ()) qInput.value = ctx.getSearchQ();
  qField.appendChild(qInput);
  form.appendChild(qField);

  const byField = ui.el('div', { class: 'field', style: 'margin:0' });
  byField.appendChild(ui.el('label', { text: tr(T.by), attrs: { for: 'ex-by' } }));
  const bySel = ui.el('select', { class: 'select', attrs: { id: 'ex-by', name: 'by' } });
  byOpts.forEach(([v, l]) => bySel.appendChild(ui.el('option', { attrs: { value: v }, text: l })));
  byField.appendChild(bySel);
  form.appendChild(byField);

  const fromField = ui.el('div', { class: 'field', style: 'margin:0' });
  fromField.appendChild(ui.el('label', { text: tr(T.from), attrs: { for: 'ex-from' } }));
  const fromInput = ui.el('input', { class: 'input', attrs: { id: 'ex-from', name: 'date_from', type: 'date' } });
  fromField.appendChild(fromInput);
  form.appendChild(fromField);

  const toField = ui.el('div', { class: 'field', style: 'margin:0' });
  toField.appendChild(ui.el('label', { text: tr(T.to), attrs: { for: 'ex-to' } }));
  const toInput = ui.el('input', { class: 'input', attrs: { id: 'ex-to', name: 'date_to', type: 'date' } });
  toField.appendChild(toInput);
  form.appendChild(toField);

  bar.appendChild(form);
  c.appendChild(bar);

  const results = ui.el('div', {});
  c.appendChild(results);
  root.appendChild(c);

  // stare curentă
  const state = { q: qInput.value, by: 'all', date_from: '', date_to: '' };
  let handle = null;
  const load = async (st) => {
    const wantDir = (st.by === 'all' || st.by === 'username') && !st.q.startsWith('#');
    const [data, dir] = await Promise.all([
      api.searchFiles(st),
      wantDir ? api.directory(st.q, 24).catch(() => ({ users: [] })) : Promise.resolve({ users: [] }),
    ]);
    // lista de utilizatori e vizibilă tuturor (admin sau nu); fără dubluri
    const seen = new Set(); const allUsers = [];
    [...(dir.users || []), ...(data.users || [])].forEach(u => { if (!seen.has(u.username)) { seen.add(u.username); allUsers.push(u); } });
    return { files: data.files || [], users: allUsers };
  };
  const paint = (data) => {
    clear(results);
    if (data.users && data.users.length) {
      results.appendChild(ui.el('h3', { class: 'sec-h', text: tr(T.users) }));
      const ug = ui.el('div', { class: 'grid cols-3', style: 'margin-bottom:1.25rem' });
      data.users.forEach(usr => {
        const card = ui.el('a', { class: 'card hover', attrs: { href: '#/u/' + usr.username } });
        const line = ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem;align-items:center' });
        if (usr.online != null) line.appendChild(ui.onlineDot(usr.online));
        line.appendChild(ui.el('span', { text: '@' + usr.username, style: 'font-weight:700' }));
        line.appendChild(ui.badgesFor(usr.badges || []));
        card.appendChild(line);
        card.appendChild(ui.el('div', { class: 'mono muted', text: usr.public_id, style: 'margin-top:.4rem' }));
        ug.appendChild(card);
      });
      results.appendChild(ug);
    }
    if (data.files && data.files.length) {
      api.warmCovers(data.files);
      results.appendChild(ui.el('h3', { class: 'sec-h', text: tr(T.files) }));
      const fg = ui.el('div', { class: 'file-grid' });
      data.files.forEach(f => fg.appendChild(fileCard(f, ctx)));
      results.appendChild(fg);
    } else if (!data.users || !data.users.length) {
      results.appendChild(emptyState(tr(T.none), tr(T.noneD), 'search'));
    }
  };
  // Rezultatele apar pe loc din cache, apoi se reîmprospătează singure la 10 secunde (fișiere noi apar fără să cauți din nou)
  const run = () => {
    if (handle) handle.stop();
    if (peek('search:' + JSON.stringify(state)) === undefined) { clear(results); results.appendChild(ui.skeletonsGrid(4)); }
    const st = { ...state };
    handle = live({
      key: 'search:' + JSON.stringify(st), host: results, every: 10000, load: () => load(st), render: paint,
      onError: (e) => { clear(results); results.appendChild(emptyState(tr(T.fail), (e && e.message) || tr(T.retry), 'alert')); },
    });
  };

  const debounced = ui.debounce(run, 350);
  const onChange = () => {
    state.q = qInput.value.trim();
    state.by = bySel.value;
    state.date_from = fromInput.value;
    state.date_to = toInput.value;
    debounced();
  };
  qInput.addEventListener('input', onChange);
  bySel.addEventListener('change', onChange);
  fromInput.addEventListener('change', onChange);
  toInput.addEventListener('change', onChange);
  form.addEventListener('submit', (e) => { e.preventDefault(); onChange(); });

  run();
  setTimeout(() => qInput.focus(), 100);
  return root;
}
function clear(n) { while (n && n.firstChild) n.removeChild(n.firstChild); }
