// groups.js — grupuri: numești grupul, inviți utilizatori și vorbiți în mesaje partajate.
//   #/grupuri          → lista grupurilor tale
//   #/grupuri/<id>     → un grup: conversație + membri
// Datele vin de la server (API /api/groups) sau, dacă serverul nu are încă API-ul, local pe dispozitiv.
import * as ui from '../ui.js';
import * as GS from '../groupsStore.js';
import { tr, getLang, locale } from '../i18n.js';

const COLORS = ['#D9541E', '#1D7A5F', '#2456C4', '#8A3FC6', '#B3261E', '#111111'];

const T = {
  title: { ro: 'Grupuri', en: 'Groups', ru: 'Группы' },
  sub: {
    ro: 'Creează un grup, dă-i un nume, invită utilizatorii și vorbiți împreună. Mesajele ajung la toți membrii de-odată.',
    en: 'Create a group, give it a name, invite people and talk together. Messages reach every member at once.',
    ru: 'Создайте группу, дайте ей имя, пригласите людей и общайтесь вместе. Сообщения приходят всем сразу.',
  },
  newGroup: { ro: 'Grup nou', en: 'New group', ru: 'Новая группа' },
  yours: { ro: 'Grupurile tale', en: 'Your groups', ru: 'Твои группы' },
  noGroups: { ro: 'Niciun grup încă. Apasă „Grup nou” și creează primul.', en: 'No groups yet. Tap “New group” and create the first one.', ru: 'Групп пока нет. Нажмите «Новая группа» и создайте первую.' },
  pickGroup: { ro: 'Alege un grup din listă', en: 'Pick a group from the list', ru: 'Выберите группу из списка' },
  pickHint: { ro: 'Sau creează unul nou — durează mai puțin de un minut.', en: 'Or create a new one — it takes under a minute.', ru: 'Или создайте новую — это займёт меньше минуты.' },
  members: { ro: (n) => `${n} ${n === 1 ? 'membru' : 'membri'}`, en: (n) => `${n} ${n === 1 ? 'member' : 'members'}`, ru: (n) => `${n} участник(ов)` },
  you: { ro: 'tu', en: 'you', ru: 'ты' },
  // creare
  cTitle: { ro: 'Grup nou', en: 'New group', ru: 'Новая группа' },
  cName: { ro: 'Numele grupului', en: 'Group name', ru: 'Название группы' },
  cNamePh: { ro: 'ex. Echipa de proiect', en: 'e.g. Project team', ru: 'напр. Команда проекта' },
  cDesc: { ro: 'Descriere (opțional)', en: 'Description (optional)', ru: 'Описание (необязательно)' },
  cDescPh: { ro: 'Despre ce vorbiți aici?', en: 'What is this group about?', ru: 'О чём эта группа?' },
  cColor: { ro: 'Culoare', en: 'Colour', ru: 'Цвет' },
  cMembers: { ro: 'Adaugă utilizatori', en: 'Add people', ru: 'Добавить участников' },
  cMembersPh: { ro: 'Scrie @username și apasă Enter', en: 'Type @username and press Enter', ru: 'Введите @username и нажмите Enter' },
  cCreate: { ro: 'Creează grupul', en: 'Create group', ru: 'Создать группу' },
  // acțiuni grup
  addPeople: { ro: 'Adaugă persoane', en: 'Add people', ru: 'Добавить людей' },
  rename: { ro: 'Redenumește', en: 'Rename', ru: 'Переименовать' },
  deleteGroup: { ro: 'Șterge grupul', en: 'Delete group', ru: 'Удалить группу' },
  leaveGroup: { ro: 'Ieși din grup', en: 'Leave group', ru: 'Покинуть группу' },
  owner: { ro: 'creator', en: 'owner', ru: 'создатель' },
  dConfirm: { ro: 'Ștergi grupul?', en: 'Delete this group?', ru: 'Удалить группу?' },
  dMsg: { ro: 'Grupul, cu tot cu mesaje, dispare pentru toți membrii.', en: 'The group, messages included, disappears for every member.', ru: 'Группа и все сообщения исчезнут для всех участников.' },
  delete: { ro: 'Șterge', en: 'Delete', ru: 'Удалить' },
  leaveConfirm: { ro: 'Ieși din grup?', en: 'Leave this group?', ru: 'Покинуть группу?' },
  leave: { ro: 'Ieși', en: 'Leave', ru: 'Выйти' },
  rTitle: { ro: 'Redenumește grupul', en: 'Rename group', ru: 'Переименовать группу' },
  save: { ro: 'Salvează', en: 'Save', ru: 'Сохранить' },
  aTitle: { ro: 'Adaugă în grup', en: 'Add to group', ru: 'Добавить в группу' },
  aPh: { ro: '@username', en: '@username', ru: '@username' },
  add: { ro: 'Adaugă', en: 'Add', ru: 'Добавить' },
  cancel: { ro: 'Renunță', en: 'Cancel', ru: 'Отмена' },
  close: { ro: 'Închide', en: 'Close', ru: 'Закрыть' },
  // chat
  ph: { ro: 'Scrie în grup…', en: 'Write to the group…', ru: 'Написать в группу…' },
  send: { ro: 'Trimite', en: 'Send', ru: 'Отправить' },
  emptyChat: { ro: 'Niciun mesaj încă. Scrie primul!', en: 'No messages yet. Write the first one!', ru: 'Сообщений пока нет. Напишите первое!' },
  today: { ro: 'Astăzi', en: 'Today', ru: 'Сегодня' },
  yesterday: { ro: 'Ieri', en: 'Yesterday', ru: 'Вчера' },
  // erori
  errName: { ro: 'Grupul are nevoie de un nume.', en: 'The group needs a name.', ru: 'Группе нужно имя.' },
  errAdd: { ro: 'Scrie un nume de utilizator.', en: 'Type a username first.', ru: 'Сначала введите имя пользователя.' },
  errSend: { ro: 'Nu am putut trimite mesajul.', en: 'Could not send the message.', ru: 'Не удалось отправить сообщение.' },
  okCreate: { ro: 'Grup creat. Invită-ți echipa!', en: 'Group created. Invite your team!', ru: 'Группа создана. Приглашайте команду!' },
  okAdded: { ro: 'adăugat în grup.', en: 'added to the group.', ru: 'добавлен в группу.' },
  gone: { ro: 'Mesajul său de plecare', en: 'Farewell note', ru: 'Прощальное сообщение' },
};

const lang = () => getLang();
const hhmm = (d) => { try { return new Date(d).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
function rel(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return tr({ ro: 'acum puțin', en: 'just now', ru: 'только что' });
  if (s < 3600) return tr({ ro: (n) => `acum ${n} min`, en: (n) => `${n} min ago`, ru: (n) => `${n} мин назад` }, Math.floor(s / 60));
  if (s < 86400) return tr({ ro: (n) => `acum ${n} h`, en: (n) => `${n} h ago`, ru: (n) => `${n} ч назад` }, Math.floor(s / 3600));
  return new Date(iso).toLocaleDateString(locale());
}
const initial = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export async function render(ctx) {
  const gid = ctx.param || '';
  const me = ctx.user;
  const root = ui.el('section', { class: 'section grp-page', attrs: { 'data-testid': 'groups-page' } });
  const c = ui.el('div', { class: 'container' });

  const head = ui.el('div', { class: 'grp-pagehead' });
  head.appendChild(ui.el('h1', { text: tr(T.title) }));
  head.appendChild(ui.el('p', { class: 'muted', text: tr(T.sub) }));
  const newBtn = ui.el('button', { class: 'btn btn-primary', type: 'button', attrs: { 'data-testid': 'group-create-button' }, onclick: () => createModal() }, [ui.icon('plus', { size: 18 }), document.createTextNode(tr(T.newGroup))]);
  head.appendChild(newBtn);
  c.appendChild(head);

  const layout = ui.el('div', { class: 'grp-layout' + (gid ? ' has-panel' : ''), attrs: { 'data-testid': 'groups-layout' } });
  const listPane = ui.el('aside', { class: 'grp-list' });
  const panel = ui.el('section', { class: 'grp-panel' });
  layout.append(listPane, panel);
  c.appendChild(layout);
  root.appendChild(c);

  let timer = null;
  async function loadList() {
    let groups = [];
    try { groups = (await GS.list(me)).groups || []; } catch { groups = []; }
    ui.clear(listPane);
    listPane.appendChild(ui.el('div', { class: 'grp-list-head' }, [ui.el('strong', { text: tr(T.yours) }), ui.el('span', { class: 'grp-count', text: String(groups.length) })]));
    if (!groups.length) listPane.appendChild(ui.el('div', { class: 'msg-empty muted', text: tr(T.noGroups) }));
    groups.forEach(g => listPane.appendChild(groupCard(g)));
  }
  function groupCard(g) {
    const last = g.last || (g.messages && g.messages.length ? g.messages[g.messages.length - 1] : null);
    const row = ui.el('a', { class: 'grp-card' + (g.id === gid ? ' on' : ''), attrs: { href: '#/grupuri/' + g.id, 'data-testid': 'group-card-' + g.id } });
    row.appendChild(ui.el('div', { class: 'grp-av', style: `background:${g.color || COLORS[0]}`, text: initial(g.name) }));
    const meta = ui.el('div', { class: 'grp-meta' });
    const nm = ui.el('div', { class: 'grp-nm' }, [ui.el('strong', { text: g.name })]);
    meta.appendChild(nm);
    meta.appendChild(ui.el('div', { class: 'prev', text: last ? `${last.by}: ${last.text}` : (g.description || tr(T.newGroup)) }));
    row.appendChild(meta);
    row.appendChild(ui.el('span', { class: 'grp-when', text: last ? rel(last.ts) : '' }));
    return row;
  }

  function createModal() {
    const name = ui.el('input', { class: 'input', attrs: { type: 'text', maxlength: '60', placeholder: tr(T.cNamePh), 'data-testid': 'group-name-input' } });
    const desc = ui.el('textarea', { class: 'textarea', attrs: { rows: '2', maxlength: '200', placeholder: tr(T.cDescPh) } });
    let color = COLORS[0];
    const swatches = ui.el('div', { class: 'grp-colors' });
    COLORS.forEach((col, i) => {
      const s = ui.el('button', { class: 'grp-swatch' + (i === 0 ? ' on' : ''), type: 'button', style: `background:${col}`, attrs: { 'aria-label': col, 'data-testid': 'group-color-' + i }, onclick: () => { color = col; swatches.querySelectorAll('.grp-swatch').forEach(x => x.classList.remove('on')); s.classList.add('on'); } });
      swatches.appendChild(s);
    });
    const chips = ui.el('div', { class: 'stack', style: 'gap:.35rem' });
    const members = [];
    const inp = ui.el('input', { class: 'input', attrs: { type: 'text', placeholder: tr(T.cMembersPh), 'data-testid': 'group-member-input' } });
    const paintChips = () => { ui.clear(chips); members.forEach((m, i) => { const ch = ui.el('span', { class: 'grp-chip' }, [ui.el('i', { class: 'grp-chip-av', text: m[0] || '?' }), document.createTextNode('@' + m), ui.el('button', { class: 'grp-chip-x', type: 'button', attrs: { 'aria-label': 'Scoate @' + m }, onclick: () => { members.splice(i, 1); paintChips(); } }, [ui.icon('close', { size: 11 })])]); ch.dataset.testid = 'group-member-chip'; chips.appendChild(ch); }); };
    const addM = () => { const v = inp.value.trim().replace(/^@/, '').toLowerCase(); if (!v) return; if (!members.includes(v)) { members.push(v); } inp.value = ''; paintChips(); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addM(); } });
    paintChips();
    const body = ui.el('div', { class: 'stack' });
    body.append(
      ui.el('div', { class: 'field' }, [ui.el('label', { text: tr(T.cName) }), name]),
      ui.el('div', { class: 'field' }, [ui.el('label', { text: tr(T.cDesc) }), desc]),
      ui.el('div', { class: 'field' }, [ui.el('label', { text: tr(T.cColor) }), swatches]),
      ui.el('div', { class: 'field' }, [ui.el('label', { text: tr(T.cMembers) }), inp, chips]),
    );
    const m = ui.openModal({
      title: tr(T.cTitle), body,
      actions: [
        { label: tr(T.cancel), kind: 'btn-ghost' },
        { label: tr(T.cCreate), kind: 'btn-primary', onClick: async ({ close }) => {
            if (!name.value.trim()) { name.classList.add('err'); name.focus(); ui.toast(tr(T.errName), 'err'); return; }
            try { const g = await GS.create({ name: name.value, description: desc.value, color, members }, me); ui.toast(tr(T.okCreate), 'ok'); close(); ctx.navigate('#/grupuri/' + g.id); }
            catch (e) { ui.toast((e && e.message) || 'Eroare', 'err'); }
          } },
      ],
    });
    setTimeout(() => name.focus(), 80);
  }

  async function openGroup(id) {
    let g = null;
    try { g = await GS.get(id, me); } catch (e) { ui.clear(panel); panel.appendChild(ui.el('div', { class: 'msg-empty' }, [ui.icon('users', { size: 40 }), ui.el('p', { class: 'muted', text: (e && e.message) || 'Eroare' })])); return; }
    ui.clear(panel);
    const isOwner = g.owner === me.username || g.owner === me.public_id || g.owner === (me.username || '');
    const ownerish = g.members.includes(me.username) && (g.owner === me.username || !g.owner || g.owner === me.public_id);

    // antet
    const hdr = ui.el('div', { class: 'grp-head' });
    const back = ui.el('a', { class: 'icon-btn grp-back', attrs: { href: '#/grupuri', 'aria-label': tr(T.title) } }, [ui.icon('arrow', { size: 18 })]);
    hdr.appendChild(back);
    hdr.appendChild(ui.el('div', { class: 'grp-av grp-av-lg', style: `background:${g.color || COLORS[0]}`, text: initial(g.name) }));
    const who = ui.el('div', { class: 'grp-who' });
    who.appendChild(ui.el('strong', { text: g.name, attrs: { 'data-testid': 'group-title' } }));
    who.appendChild(ui.el('small', { class: 'muted', text: `${tr(T.members, g.members.length)} · ${g.description || ''}` }));
    hdr.appendChild(who);
    const tools = ui.el('div', { class: 'grp-tools' });
    const addBtn = ui.el('button', { class: 'icon-btn', type: 'button', attrs: { 'data-testid': 'group-add-people', 'aria-label': tr(T.addPeople), title: tr(T.addPeople) }, onclick: () => addPeopleModal(g) }, [ui.icon('plus', { size: 18 })]);
    const editBtn = ui.el('button', { class: 'icon-btn', type: 'button', attrs: { 'data-testid': 'group-rename', 'aria-label': tr(T.rename), title: tr(T.rename) }, onclick: () => renameModal(g) }, [ui.icon('edit', { size: 18 })]);
    const delBtn = ui.el('button', { class: 'icon-btn', type: 'button', attrs: { 'data-testid': 'group-delete', 'aria-label': tr(T.deleteGroup), title: tr(T.deleteGroup) }, onclick: async () => {
      if (!await ui.confirmDialog({ title: tr(T.dConfirm), message: tr(T.dMsg), confirmLabel: tr(T.delete), danger: true })) return;
      try { await GS.remove(g.id, me); ui.toast(tr(T.dConfirm), 'ok'); ctx.navigate('#/grupuri'); } catch (e) { ui.toast((e && e.message) || 'Eroare', 'err'); }
    } }, [ui.icon('trash', { size: 18 })]);
    tools.append(addBtn, editBtn, delBtn);
    hdr.appendChild(tools);
    panel.appendChild(hdr);

    // membri
    const mrow = ui.el('div', { class: 'grp-members', attrs: { 'data-testid': 'group-members' } });
    g.members.forEach(m => {
      const chip = ui.el('span', { class: 'grp-chip' });
      chip.appendChild(ui.el('i', { class: 'grp-chip-av', style: `background:${g.color || COLORS[0]}`, text: (m[0] || '?').toUpperCase() }));
      chip.appendChild(document.createTextNode('@' + m));
      if (m === me.username) chip.appendChild(ui.el('em', { class: 'grp-you', text: tr(T.you) }));
      if (m === g.owner) chip.appendChild(ui.el('em', { class: 'grp-owner', text: tr(T.owner) }));
      if ((g.owner === me.username) && m !== me.username) {
        chip.appendChild(ui.el('button', { class: 'grp-chip-x', type: 'button', attrs: { 'aria-label': 'Scoate @' + m, title: 'Scoate' }, onclick: async () => { try { await GS.removeMember(g.id, m, me); loadAll(); } catch (e) { ui.toast((e && e.message) || 'Eroare', 'err'); } } }, [ui.icon('close', { size: 11 })]));
      }
      mrow.appendChild(chip);
    });
    panel.appendChild(mrow);

    // conversație
    const scroll = ui.el('div', { class: 'msg-scroll grp-scroll', attrs: { 'data-testid': 'group-scroll' } });
    const compose = ui.el('div', { class: 'msg-compose' });
    const ta = ui.el('textarea', { class: 'textarea', attrs: { rows: '1', maxlength: '2000', placeholder: tr(T.ph), 'aria-label': tr(T.ph), 'data-testid': 'group-chat-input' } });
    const sendBtn = ui.el('button', { class: 'btn btn-primary msg-send', type: 'button', attrs: { 'data-testid': 'group-send', 'aria-label': tr(T.send) } }, [ui.icon('send', { size: 18 }), ui.el('span', { class: 'msg-send-t', text: tr(T.send) })]);
    compose.append(ta, sendBtn);
    panel.append(scroll, compose);

    const autosize = () => { ta.style.height = '48px'; ta.style.height = Math.max(48, Math.min(ta.scrollHeight, 144)) + 'px'; };
    ta.addEventListener('input', autosize);
    const doSend = async () => {
      const text = ta.value.trim();
      if (!text) return;
      sendBtn.disabled = true;
      try { await GS.send(g.id, text, me); ta.value = ''; autosize(); await paintMsgs(true); loadList(); }
      catch (e) { ui.toast((e && e.message) || tr(T.errSend), 'err'); }
      finally { sendBtn.disabled = false; ta.focus(); }
    };
    sendBtn.addEventListener('click', doSend);
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); doSend(); } });

    let sig = '';
    async function paintMsgs(force) {
      let msgs = [];
      try { msgs = (await GS.messages(g.id, me)).messages || []; } catch { return; }
      const s = msgs.map(m => m.id).join(',');
      if (!force && s === sig) return;
      sig = s;
      const nearBottom = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 140;
      ui.clear(scroll);
      if (!msgs.length) scroll.appendChild(ui.el('div', { class: 'msg-empty' }, [ui.icon('chat', { size: 36 }), ui.el('p', { class: 'muted', text: tr(T.emptyChat) })]));
      let lastDay = '', lastBy = null;
      msgs.forEach(msg => {
        const when = new Date(msg.ts);
        const dk = isNaN(when) ? '' : when.toDateString();
        if (dk && dk !== lastDay) {
          lastDay = dk; lastBy = null;
          const lab = dk === new Date().toDateString() ? tr(T.today) : dk === new Date(Date.now() - 864e5).toDateString() ? tr(T.yesterday) : when.toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
          scroll.appendChild(ui.el('div', { class: 'msg-day' }, [ui.el('span', { text: lab })]));
        }
        const mine = msg.by === me.username || msg.mine === true;
        const b = ui.el('div', { class: 'bubble' + (mine ? ' mine' : '') + (!mine && lastBy === msg.by ? ' cont' : '') });
        if (!mine) b.appendChild(ui.el('div', { class: 'b-author', text: '@' + msg.by }));
        b.appendChild(ui.el('div', { class: 'b-text', text: msg.text }));
        b.appendChild(ui.el('div', { class: 'when' }, [ui.el('span', { text: hhmm(when) })]));
        scroll.appendChild(b);
        lastBy = msg.by;
      });
      if (nearBottom || force) scroll.scrollTop = scroll.scrollHeight;
    }
    async function loadAll() { await paintMsgs(true); loadList(); }
    loadAll();
    if (timer) clearInterval(timer);
    timer = setInterval(() => { if (!document.body.contains(root) || g.id !== (ctx.param || '')) { clearInterval(timer); return; } if (!document.hidden) paintMsgs(false); }, 5000);
  }

  function addPeopleModal(g) {
    const inp = ui.el('input', { class: 'input', attrs: { type: 'text', placeholder: tr(T.aPh), 'data-testid': 'group-member-add-input' } });
    const body = ui.el('div', { class: 'stack' });
    body.appendChild(ui.el('div', { class: 'field' }, [ui.el('label', { text: tr(T.cMembers) }), inp]));
    const m = ui.openModal({
      title: tr(T.aTitle), body,
      actions: [
        { label: tr(T.cancel), kind: 'btn-ghost' },
        { label: tr(T.add), kind: 'btn-primary', onClick: async ({ close }) => {
            const v = inp.value.trim();
            if (!v) { ui.toast(tr(T.errAdd), 'err'); return; }
            try { await GS.addMember(g.id, v, me); ui.toast('@' + v.replace(/^@/, '').toLowerCase() + ' ' + tr(T.okAdded), 'ok'); close(); openGroup(g.id); }
            catch (e) { ui.toast((e && e.message) || 'Eroare', 'err'); }
          } },
      ],
    });
    setTimeout(() => inp.focus(), 80);
  }

  function renameModal(g) {
    const inp = ui.el('input', { class: 'input', attrs: { type: 'text', maxlength: '60', value: g.name, 'data-testid': 'group-rename-input' } });
    const desc = ui.el('textarea', { class: 'textarea', attrs: { rows: '2', maxlength: '200' } });
    desc.value = g.description || '';
    const body = ui.el('div', { class: 'stack' });
    body.append(ui.el('div', { class: 'field' }, [ui.el('label', { text: tr(T.cName) }), inp]), ui.el('div', { class: 'field' }, [ui.el('label', { text: tr(T.cDesc) }), desc]));
    ui.openModal({
      title: tr(T.rTitle), body,
      actions: [
        { label: tr(T.cancel), kind: 'btn-ghost' },
        { label: tr(T.save), kind: 'btn-primary', onClick: async ({ close }) => {
            if (!inp.value.trim()) { ui.toast(tr(T.errName), 'err'); return; }
            try { await GS.update(g.id, { name: inp.value, description: desc.value }, me); close(); openGroup(g.id); loadList(); }
            catch (e) { ui.toast((e && e.message) || 'Eroare', 'err'); }
          } },
      ],
    });
    setTimeout(() => inp.focus(), 80);
  }

  if (gid) openGroup(gid);
  else {
    ui.clear(panel);
    panel.appendChild(ui.el('div', { class: 'msg-empty grp-empty' }, [
      ui.icon('users', { size: 44 }),
      ui.el('h3', { text: tr(T.pickGroup) }),
      ui.el('p', { class: 'muted', text: tr(T.pickHint) }),
      ui.el('button', { class: 'btn btn-primary', type: 'button', attrs: { 'data-testid': 'group-empty-create' }, onclick: () => createModal() }, [ui.icon('plus', { size: 16 }), document.createTextNode(tr(T.newGroup))]),
    ]));
  }
  loadList();
  return root;
}
