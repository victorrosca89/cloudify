// messages.js — mesaje între utilizatori (text + fișiere), fără apeluri. Se pot bloca persoane.
//   #/messages            → lista conversațiilor
//   #/messages/<username> → conversația cu acel utilizator
import * as ui from '../ui.js';
import * as api from '../api.js';
import { canPreview, previewInto } from '../preview.js';

export async function render(ctx) {
  const username = ctx.param ? decodeURIComponent(ctx.param) : '';
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container' });
  root.appendChild(c);
  c.appendChild(ui.el('h1', { text: 'Mesaje', style: 'margin-bottom:.25rem' }));
  c.appendChild(ui.el('p', { class: 'muted', text: 'Scrie altor utilizatori și trimite-le fișiere. Atașamentele se șterg după 48 de ore. Nu există apeluri.', style: 'margin-bottom:1rem' }));

  const layout = ui.el('div', { class: 'msg-layout' + (username ? ' has-thread' : ''), attrs: { 'data-testid': 'messages' } });
  const listPane = ui.el('aside', { class: 'msg-list' });
  const threadPane = ui.el('section', { class: 'msg-thread' });
  layout.append(listPane, threadPane);
  c.appendChild(layout);

  /* ---------------- lista ---------------- */
  const head = ui.el('div', { class: 'msg-head' }, [ui.el('strong', { text: 'Conversații' }),
    ui.el('button', { class: 'btn btn-primary btn-sm', type: 'button', attrs: { 'data-testid': 'new-message' }, onclick: newMessage }, [ui.icon('plus', { size: 14 }), document.createTextNode('Mesaj nou')])]);
  const rows = ui.el('div', { class: 'msg-rows' });
  listPane.append(head, rows);
  let lastListSig = '';
  async function loadList() {
    try {
      const { conversations } = await api.conversations();
      const sig = JSON.stringify(conversations.map(x => [x.username, x.updated_at, x.unread]));
      if (sig === lastListSig) return; lastListSig = sig;
      ui.clear(rows);
      if (!conversations.length) rows.appendChild(ui.el('div', { class: 'msg-empty muted', text: 'Nicio conversație încă. Apasă „Mesaj nou”.' }));
      conversations.forEach(cv => {
        const row = ui.el('a', { class: 'msg-row' + (cv.username === username ? ' on' : ''), attrs: { href: '#/messages/' + encodeURIComponent(cv.username) } });
        row.appendChild(ui.el('div', { class: 'msg-av', text: (cv.username || '?')[0] }));
        const meta = ui.el('div', { class: 'msg-meta' });
        const top = ui.el('div', { class: 'by', style: 'display:flex;gap:.35rem;align-items:center' }, [ui.el('strong', { text: '@' + cv.username }), ui.badgesFor(cv.badges || [])]);
        meta.appendChild(top);
        meta.appendChild(ui.el('div', { class: 'prev', text: (cv.last_mine ? 'Tu: ' : '') + (cv.last || '') }));
        row.appendChild(meta);
        if (cv.unread) row.appendChild(ui.el('span', { class: 'msg-count', text: String(cv.unread) }));
        rows.appendChild(row);
      });
      ui.attachTips(rows);
    } catch { /* următoarea încercare */ }
  }
  function newMessage() {
    const body = ui.el('div', { class: 'stack' });
    const input = ui.el('input', { class: 'input', attrs: { placeholder: 'Caută după @username', autocomplete: 'off', 'data-testid': 'new-message-input' } });
    const results = ui.el('div', { class: 'stack', style: 'gap:0' });
    body.append(ui.el('div', { class: 'field' }, [ui.el('label', { text: 'Către' }), input]), results);
    const m = ui.openModal({ title: 'Mesaj nou', body, actions: [{ label: 'Închide' }] });
    let t = null;
    const go = (u) => { m.close(); ctx.navigate('#/messages/' + encodeURIComponent(u)); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) { e.preventDefault(); go(input.value.trim().replace(/^@/, '')); } });
    input.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(async () => {
        const q = input.value.trim().replace(/^@/, ''); ui.clear(results); if (q.length < 2) return;
        try {
          const res = await api.directory(q, 8);
          (res.users || res.results || []).forEach(u => results.appendChild(ui.el('button', { class: 'msg-row', type: 'button', style: 'width:100%;text-align:left;background:none;border:0', onclick: () => go(u.username) }, [ui.el('div', { class: 'msg-av', text: (u.username || '?')[0] }), ui.el('strong', { text: '@' + u.username })])));
        } catch { /* fără rezultate */ }
      }, 250);
    });
    setTimeout(() => input.focus(), 80);
  }

  /* ---------------- conversația ---------------- */
  let state = { sig: '' };
  if (!username) {
    threadPane.appendChild(ui.el('div', { class: 'msg-empty' }, [ui.icon('chat', { size: 40 }), ui.el('p', { class: 'muted', text: 'Alege o conversație sau începe una nouă.' })]));
  }
  const loadThread = username ? buildThread() : null;

  function buildThread() {
    const hdr = ui.el('div', { class: 'msg-head' });
    const who = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center;min-width:0' });
    who.appendChild(ui.el('a', { class: 'icon-btn btn-sm', attrs: { href: '#/messages', 'aria-label': 'Înapoi' }, style: 'display:none', text: '←' }));
    who.appendChild(ui.el('strong', { text: '@' + username }));
    const tools = ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem' });
    const blockBtn = ui.el('button', { class: 'btn btn-sm', type: 'button', attrs: { 'data-testid': 'block-user' } });
    tools.append(ui.el('a', { class: 'btn btn-sm', attrs: { href: '#/u/' + encodeURIComponent(username) } }, [document.createTextNode('Profil')]), blockBtn);
    hdr.append(who, tools);
    const scroll = ui.el('div', { class: 'msg-scroll', attrs: { 'data-testid': 'msg-scroll' } });
    const compose = ui.el('div', { class: 'msg-compose' });
    const ta = ui.el('textarea', { class: 'textarea', attrs: { rows: '1', maxlength: '2000', placeholder: 'Scrie un mesaj…', 'aria-label': 'Mesaj', 'data-testid': 'msg-input' } });
    const fileIn = ui.el('input', { attrs: { type: 'file', hidden: 'true' } });
    const chosen = ui.el('div', { class: 'hint', style: 'display:none' });
    const attachBtn = ui.el('button', { class: 'icon-btn', type: 'button', attrs: { 'aria-label': 'Atașează un fișier' }, onclick: () => fileIn.click() }, [ui.icon('upload', { size: 18 })]);
    const sendBtn = ui.el('button', { class: 'btn btn-primary', type: 'button', attrs: { 'data-testid': 'msg-send' } }, [ui.icon('send', { size: 16 }), document.createTextNode('Trimite')]);
    const left = ui.el('div', { style: 'flex:1;display:flex;flex-direction:column;gap:.3rem;min-width:0' }, [chosen, ta]);
    compose.append(attachBtn, left, sendBtn, fileIn);
    const banner = ui.el('div', { class: 'hint', style: 'display:none;padding:.6rem .9rem;border-top:2px solid var(--ink)' });
    threadPane.append(hdr, scroll, banner, compose);

    let file = null, canSend = true, blocked = false;
    fileIn.addEventListener('change', () => { file = fileIn.files[0] || null; fileIn.value = ''; chosen.style.display = file ? 'block' : 'none'; chosen.textContent = file ? '📎 ' + file.name + ' (' + ui.formatSize(file.size) + ') — apasă pe atașare ca să schimbi' : ''; });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
    sendBtn.addEventListener('click', send);

    async function send() {
      const text = ta.value.trim();
      if (!text && !file) return;
      sendBtn.disabled = true;
      try { await api.sendMessage(username, text, file); ta.value = ''; file = null; chosen.style.display = 'none'; state.sig = ''; await load(true); loadList(); }
      catch (e) { ui.toast((e && e.message) || 'Nu am putut trimite mesajul.', 'err'); }
      finally { sendBtn.disabled = false; ta.focus(); }
    }

    blockBtn.addEventListener('click', async () => {
      try {
        if (blocked) { await api.unblockUser(username); ui.toast('Utilizator deblocat.', 'ok'); }
        else {
          const ok = await ui.confirmDialog({ title: 'Blochezi @' + username + '?', message: 'Nu vă veți mai putea scrie unul altuia până îl deblochezi.', confirmLabel: 'Blochează', danger: true });
          if (!ok) return; await api.blockUser(username); ui.toast('Utilizator blocat.', 'ok');
        }
        state.sig = ''; load(true);
      } catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
    });

    async function load(force) {
      let d;
      try { d = await api.thread(username); }
      catch (e) { if (e && e.status === 404) { ui.clear(scroll); scroll.appendChild(ui.el('div', { class: 'msg-empty muted', text: 'Utilizatorul @' + username + ' nu există.' })); compose.style.display = 'none'; } return; }
      blocked = d.blocked_by_me; canSend = d.can_send;
      blockBtn.textContent = blocked ? 'Deblochează' : 'Blochează';
      compose.style.display = canSend ? 'flex' : 'none';
      banner.style.display = canSend ? 'none' : 'block';
      banner.textContent = blocked ? 'L-ai blocat pe @' + username + '. Deblochează-l ca să-i poți scrie.' : 'Nu poți trimite mesaje acestui utilizator.';
      const sig = d.messages.map(m => m.id + (m.deleted ? 'x' : '')).join(',');
      if (!force && sig === state.sig) return; state.sig = sig;
      const nearBottom = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 120;
      ui.clear(scroll);
      if (!d.messages.length) scroll.appendChild(ui.el('div', { class: 'msg-empty muted', text: 'Nicio conversație încă. Scrie primul mesaj.' }));
      d.messages.forEach(m => scroll.appendChild(bubble(m)));
      if (nearBottom || force) scroll.scrollTop = scroll.scrollHeight;
      ctx.refreshMessagesBadge && ctx.refreshMessagesBadge();
    }
    function bubble(m) {
      const b = ui.el('div', { class: 'bubble' + (m.mine ? ' mine' : '') + (m.deleted ? ' gone' : ''), attrs: { 'data-mid': m.id } });
      if (m.deleted) { b.textContent = 'Mesaj șters'; return b; }
      if (m.text) b.appendChild(document.createTextNode(m.text));
      if (m.attachment) {
        const a = ui.el('div', { class: 'att' });
        a.appendChild(ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem;align-items:center;flex-wrap:wrap' }, [ui.icon('file', { size: 18 }), ui.el('strong', { text: m.attachment.name }), ui.el('span', { class: 'muted', text: ui.formatSize(m.attachment.size) })]));
        if (m.attachment.expired) a.appendChild(ui.el('div', { class: 'muted', text: 'Atașamentul a expirat.' }));
        else {
          const row = ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem;margin-top:.4rem;flex-wrap:wrap' });
          row.appendChild(ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: async () => { try { api.saveBlob(await api.messageFile(m.id), m.attachment.name); } catch (e) { ui.toast((e && e.message) || 'Nu am putut descărca.', 'err'); } } }, [ui.icon('download', { size: 14 }), document.createTextNode('Descarcă')]));
          if (canPreview(m.attachment.name, '')) {
            const host = ui.el('div', { class: 'pv-host' });
            const pb = ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: async () => { pb.disabled = true; try { await previewInto(host, await api.messageFile(m.id), m.attachment.name); pb.remove(); } catch (e) { pb.disabled = false; ui.toast((e && e.message) || 'Nu am putut previzualiza.', 'err'); } } }, [ui.icon('eye', { size: 14 }), document.createTextNode('Previzualizează')]);
            row.appendChild(pb); a.appendChild(row); a.appendChild(host);
          } else a.appendChild(row);
        }
        b.appendChild(a);
      }
      const when = ui.el('span', { class: 'when' }, [document.createTextNode(ui.relativeTime(m.ts))]);
      if (m.mine) when.appendChild(ui.el('a', { text: ' · șterge', attrs: { href: '#' }, onclick: async (e) => { e.preventDefault(); if (await ui.confirmDialog({ title: 'Ștergi mesajul?', confirmLabel: 'Șterge', danger: true })) { try { await api.deleteMessage(m.id); state.sig = ''; load(true); } catch (er) { ui.toast((er && er.message) || 'Eroare.', 'err'); } } } }));
      b.appendChild(when);
      return b;
    }
    load(true);
    return load;
  }
  loadList();
  // reîmprospătare live cât timp pagina e deschisă
  const timer = setInterval(() => {
    if (!document.body.contains(root)) { clearInterval(timer); return; }
    if (document.hidden) return;
    loadList();
    if (loadThread) loadThread(false);
  }, 4000);
  return root;
}
