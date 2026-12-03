// explore.js — explorează: căutare + filtre + rezultate (utilizatori, apoi fișiere).
import * as ui from '../ui.js';
import * as api from '../api.js';
import { fileCard, emptyState } from './shared.js';

export async function render(ctx) {
  const isAdmin = ctx.can('view_all');
  const byOpts = [
    ...[['all', 'Toate'], ['username', 'Username'], ['filename', 'Nume fișier'], ['date', 'Dată'], ['user_id', 'ID utilizator (#0ADM)']],
    ...(isAdmin ? [['file_id', 'ID fișier']] : []),
  ];

  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container' });
  c.appendChild(ui.el('h1', { text: 'Explorează', style: 'margin-bottom:1rem' }));

  // bară filtre
  const bar = ui.el('div', { class: 'card', style: 'margin-bottom:1.25rem' });
  const form = ui.el('form', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:1rem;align-items:end' });

  const qField = ui.el('div', { class: 'field', style: 'margin:0' });
  qField.appendChild(ui.el('label', { text: 'Caută', attrs: { for: 'ex-q' } }));
  const qInput = ui.el('input', { class: 'input', attrs: { id: 'ex-q', name: 'q', placeholder: 'text, @user sau #ID', autocomplete: 'off' } });
  if (ctx.getSearchQ()) qInput.value = ctx.getSearchQ();
  qField.appendChild(qInput);
  form.appendChild(qField);

  const byField = ui.el('div', { class: 'field', style: 'margin:0' });
  byField.appendChild(ui.el('label', { text: 'După', attrs: { for: 'ex-by' } }));
  const bySel = ui.el('select', { class: 'select', attrs: { id: 'ex-by', name: 'by' } });
  byOpts.forEach(([v, l]) => bySel.appendChild(ui.el('option', { attrs: { value: v }, text: l })));
  byField.appendChild(bySel);
  form.appendChild(byField);

  const fromField = ui.el('div', { class: 'field', style: 'margin:0' });
  fromField.appendChild(ui.el('label', { text: 'De la', attrs: { for: 'ex-from' } }));
  const fromInput = ui.el('input', { class: 'input', attrs: { id: 'ex-from', name: 'date_from', type: 'date' } });
  fromField.appendChild(fromInput);
  form.appendChild(fromField);

  const toField = ui.el('div', { class: 'field', style: 'margin:0' });
  toField.appendChild(ui.el('label', { text: 'Până la', attrs: { for: 'ex-to' } }));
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
  const run = async () => {
    clear(results);
    results.appendChild(ui.skeletonsGrid(4));
    try {
      const wantDir = (state.by === 'all' || state.by === 'username') && !state.q.startsWith('#');
      const [data, dir] = await Promise.all([
        api.searchFiles(state),
        wantDir ? api.directory(state.q, 24).catch(() => ({ users: [] })) : Promise.resolve({ users: [] }),
      ]);
      clear(results);
      // lista de utilizatori e vizibilă tuturor (admin sau nu); fără dubluri
      const seen = new Set(); const allUsers = [];
      [...(dir.users || []), ...(data.users || [])].forEach(u => { if (!seen.has(u.username)) { seen.add(u.username); allUsers.push(u); } });
      data.users = allUsers;
      if (data.users && data.users.length) {
        results.appendChild(ui.el('h3', { text: 'Utilizatori', style: 'margin:.5rem 0' }));
        const ug = ui.el('div', { class: 'grid cols-3', style: 'margin-bottom:1.25rem' });
        data.users.forEach(usr => {
          const card = ui.el('a', { class: 'card hover', attrs: { href: '#/u/' + usr.username } });
          const line = ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem;align-items:center' });
          if (usr.online != null) line.appendChild(ui.onlineDot(usr.online));
          line.appendChild(document.createTextNode('@'));
          line.appendChild(ui.el('span', { text: usr.username, style: 'font-weight:700' }));
          line.appendChild(ui.badgesFor(usr.badges || []));
          card.appendChild(line);
          card.appendChild(ui.el('div', { class: 'mono muted', text: usr.public_id, style: 'margin-top:.4rem' }));
          ug.appendChild(card);
        });
        results.appendChild(ug);
      }
      if (data.files && data.files.length) {
        results.appendChild(ui.el('h3', { text: 'Fișiere', style: 'margin:.5rem 0' }));
        const fg = ui.el('div', { class: 'file-grid' });
        data.files.forEach(f => fg.appendChild(fileCard(f, ctx)));
        results.appendChild(fg);
      } else if (!data.users || !data.users.length) {
        results.appendChild(emptyState('Nimic găsit', 'Schimbă cuvintele sau filtrele.', 'search'));
      }
    } catch (e) {
      clear(results);
      results.appendChild(emptyState('Căutarea a eșuat', (e && e.message) || 'Încearcă din nou.', 'alert'));
    }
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
