// mentions.js — @mențiuni: autocomplete (toți utilizatorii, indiferent de rol) + afișare ca linkuri.
// Nu folosește innerHTML: tot textul utilizatorilor trece prin textContent.
import * as ui from './ui.js';
import * as api from './api.js';

const AT_RE = /(^|[^\w@])@([A-Za-z0-9_.]{3,30})/g;

// Text -> fragment cu @username transformat în link spre profil.
export function mentionText(text) {
  const frag = document.createDocumentFragment();
  const s = String(text || '');
  let last = 0, m;
  AT_RE.lastIndex = 0;
  while ((m = AT_RE.exec(s))) {
    let name = m[2], tail = '';
    if (name.endsWith('.')) { tail = '.'; name = name.replace(/\.+$/, ''); }
    if (name.length < 3) continue;
    const start = m.index + m[1].length;
    frag.append(document.createTextNode(s.slice(last, start)));
    const a = document.createElement('a');
    a.className = 'mention';
    a.href = '#/u/' + name.toLowerCase();
    a.textContent = '@' + name;
    frag.append(a);
    if (tail) frag.append(document.createTextNode(tail));
    last = start + 1 + m[2].length;
  }
  frag.append(document.createTextNode(s.slice(last)));
  return frag;
}

// Atașează autocomplete la un <input> / <textarea>: scrii „@” și apare lista de utilizatori.
export function attachMentions(field) {
  let box = null, list = [], idx = 0, seq = 0, ctxInfo = null;
  const close = () => { if (box) { box.remove(); box = null; } list = []; ctxInfo = null; };

  const current = () => {
    const pos = field.selectionStart == null ? field.value.length : field.selectionStart;
    const m = field.value.slice(0, pos).match(/(?:^|[\s(])@([A-Za-z0-9_.]{0,30})$/);
    return m ? { q: m[1], start: pos - m[1].length - 1, end: pos } : null;
  };

  const place = () => {
    if (!box) return;
    const r = field.getBoundingClientRect();
    box.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 268)) + 'px';
    const below = r.bottom + 4;
    box.style.top = (below + 240 > window.innerHeight ? Math.max(8, r.top - box.offsetHeight - 4) : below) + 'px';
    box.style.width = Math.min(Math.max(r.width, 240), 320) + 'px';
  };

  const paint = () => {
    if (!box) { box = ui.el('div', { class: 'mention-box', attrs: { role: 'listbox', 'aria-label': 'Utilizatori' } }); document.body.appendChild(box); }
    ui.clear(box);
    if (!list.length) { box.appendChild(ui.el('div', { class: 'mention-empty', text: 'Niciun utilizator găsit.' })); place(); return; }
    list.forEach((u, i) => {
      const row = ui.el('div', { class: 'mention-item' + (i === idx ? ' on' : ''), attrs: { role: 'option', 'aria-selected': i === idx ? 'true' : 'false' } });
      row.appendChild(ui.onlineDot(u.online));
      row.appendChild(ui.el('span', { class: 'mention-name', text: '@' + u.username }));
      row.appendChild(ui.badgesFor(u.badges || []));
      row.appendChild(ui.el('span', { class: 'mention-id mono', text: u.public_id || '' }));
      row.addEventListener('mousedown', (e) => { e.preventDefault(); pick(i); });   // mousedown: înainte de blur
      box.appendChild(row);
    });
    place();
  };

  const pick = (i) => {
    const u = list[i]; if (!u || !ctxInfo) return;
    const ins = '@' + u.username + ' ';
    field.value = field.value.slice(0, ctxInfo.start) + ins + field.value.slice(ctxInfo.end);
    const caret = ctxInfo.start + ins.length;
    field.setSelectionRange(caret, caret);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    close(); field.focus();
  };

  const search = ui.debounce(async (info) => {
    const my = ++seq;
    try {
      const { users } = await api.directory(info.q, 8);
      if (my !== seq || !ctxInfo) return;          // răspuns vechi
      list = users || []; idx = 0; paint();
    } catch { close(); }
  }, 140);

  field.addEventListener('input', () => {
    const info = current();
    if (!info) { close(); return; }
    ctxInfo = info; search(info);
  });
  field.addEventListener('keydown', (e) => {
    if (!box) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); idx = (idx + 1) % Math.max(1, list.length); paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); idx = (idx - 1 + list.length) % Math.max(1, list.length); paint(); }
    else if ((e.key === 'Enter' || e.key === 'Tab') && list.length) { e.preventDefault(); pick(idx); }
    else if (e.key === 'Escape') { e.stopPropagation(); close(); }
  });
  field.addEventListener('blur', () => setTimeout(close, 120));
  window.addEventListener('resize', place);
  return { close };
}
