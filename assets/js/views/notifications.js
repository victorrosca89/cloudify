// notifications.js — lista de notificări: click = marchează citit + deschide linkul (dacă are).
import * as ui from '../ui.js';
import * as api from '../api.js';
import { mentionText } from '../mentions.js';

const ICONS = { download: 'download', mention: 'at', verification_attempt: 'shield', verification_approved: 'check', verification_rejected: 'alert' };

export async function render(ctx) {
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: ctx.embedded ? '' : 'container tight' });
  const head = ui.el('div', { class: 'by', style: 'display:flex;justify-content:space-between;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem' });
  head.appendChild(ui.el('h1', { text: 'Notificări', style: ctx.embedded ? 'font-size:1.8rem' : '' }));
  const allBtn = ui.el('button', { class: 'btn btn-sm', type: 'button' }, [ui.icon('check', { size: 16 }), document.createTextNode('Marchează tot ca citit')]);
  head.appendChild(allBtn);
  c.appendChild(head);
  const list = ui.el('div', { class: 'stack' });
  c.appendChild(list);
  root.appendChild(c);

  let items = [];
  const unread = () => items.filter(n => !n.read).length;
  allBtn.addEventListener('click', async () => {
    try {
      await api.readAllNotifications();
      items.forEach(n => { n.read = true; });
      paint(); ctx.setUnread(0);
    } catch { /* toast afișat de api */ }
  });

  function paint() {
    ui.clear(list);
    allBtn.disabled = !unread();
    if (!items.length) {
      list.appendChild(ui.el('div', { class: 'empty' }, [ui.el('div', { class: 'big', text: 'Nicio notificare' }), ui.el('p', { text: 'Când se întâmplă ceva, apare aici.' })]));
      return;
    }
    items.forEach(n => list.appendChild(row(n)));
  }

  function row(n) {
    const r = ui.el('div', { class: 'card notif' + (n.read ? '' : ' unread'), attrs: { role: 'button', tabindex: '0' } });
    const top = ui.el('div', { class: 'by', style: 'display:flex;justify-content:space-between;gap:.5rem;align-items:center' });
    const left = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center;min-width:0' }, [ui.icon(ICONS[n.type] || 'bell', { size: 18 }), ui.el('strong', { text: n.title })]);
    top.appendChild(left);
    top.appendChild(ui.el('span', { class: 'online-dot' + (n.read ? '' : ' on'), attrs: { 'aria-hidden': 'true' } }));
    r.appendChild(top);
    r.appendChild(ui.el('p', { class: 'desc' }, [mentionText(n.message)]));
    const t = ui.el('span', { class: 'muted', style: 'font-size:.82rem', text: ui.relativeTime(n.ts) });
    t.setAttribute('title', ui.formatDate(n.ts));
    r.appendChild(t);
    const open = async (e) => {
      if (e.target.closest && e.target.closest('a.mention')) return;     // linkul @user se deschide singur
      if (!n.read) {
        try { await api.readNotification(n.id); n.read = true; ctx.setUnread(unread()); paint(); } catch { /* ignorat */ }
      }
      if (n.link) ctx.openLink(n.link);
    };
    r.addEventListener('click', open);
    r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); } });
    return r;
  }

  list.appendChild(ui.skeletonLines(4));
  try {
    const { notifications: ns } = await api.notifications();
    items = ns; paint(); ctx.setUnread(unread());
  } catch (e) {
    ui.clear(list);
    list.appendChild(ui.el('div', { class: 'empty' }, [ui.el('div', { class: 'big', text: 'Nu am putut încărca' }), ui.el('p', { text: (e && e.message) || '' })]));
  }
  return root;
}
