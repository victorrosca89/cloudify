// me.js — profilul meu (editare) + cerere de verificare.
import * as ui from '../ui.js';
import * as api from '../api.js';
import { attachMentions } from '../mentions.js';

export async function render(ctx) {
  const u = ctx.user;
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container tight' });
  c.appendChild(ui.el('h1', { text: 'Profilul meu', style: 'margin-bottom:.25rem' }));
  c.appendChild(ui.el('p', { class: 'muted', text: 'Cum te cheamă și cum apari pe Cloudify.', style: 'margin-bottom:1.25rem' }));

  const card = ui.el('div', { class: 'card' });
  const fn = mkInput('Prenume', u.first_name);
  const ln = mkInput('Nume', u.last_name);
  const un = mkInput('Username', u.username, 'Litere mici, cifre, _ sau . (3–30).');
  card.append(fn.wrap, ln.wrap, un.wrap);

  // Verificare: o vede doar cine NU e verificat și nu e admin (adminii și verificații o au deja)
  const isAdminRole = u.role === 'admin' || u.role === 'super_admin';
  const alreadyVerified = !!u.verified || isAdminRole || !!u.can_bio;
  const canBio = !!u.can_bio;
  if (!alreadyVerified) {
    let verifStatus = '';
    try { const v = await api.myVerification(); verifStatus = v.last_status || ''; } catch {}
    const verifBox = ui.el('div', { class: 'card', style: 'margin:1rem 0;border-style:dashed' });
    const vTitle = ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center;justify-content:space-between;flex-wrap:wrap' });
    vTitle.appendChild(ui.el('strong', { text: 'Verificare' }));
    vTitle.appendChild(ui.el('span', { class: 'chip', text: verifLabel(verifStatus, false) }));
    verifBox.appendChild(vTitle);
    if (verifStatus === 'pending') {
      verifBox.appendChild(ui.el('p', { class: 'muted', text: 'Cererea ta e în așteptare. O revizuim.' }));
    } else if (verifStatus === 'rejected') {
      verifBox.appendChild(ui.el('p', { class: 'muted', text: 'Cererea a fost refuzată. Poți retrimite după 30 de zile.' }));
    } else if (verifStatus === 'ignored') {
      verifBox.appendChild(ui.el('p', { class: 'muted', text: 'Cererea a fost ignorată. Mai ai un număr limitat de încercări.' }));
      verifBox.appendChild(ui.el('button', { class: 'btn btn-primary btn-sm', onclick: () => verificationModal(ctx) }, [ui.icon('shield', { size: 16 }), document.createTextNode('Cere din nou')]));
    } else {
      verifBox.appendChild(ui.el('p', { class: 'muted', text: 'Verificarea îți deblochează bio, ascunderea IP-ului și a descărcărilor.' }));
      verifBox.appendChild(ui.el('button', { class: 'btn btn-primary btn-sm', onclick: () => verificationModal(ctx) }, [ui.icon('shield', { size: 16 }), document.createTextNode('Cere verificare')]));
    }
    card.appendChild(verifBox);
  }

  // bio + ascunderi. Adminul suprem vede toate IP-urile, deci „Ascunde IP-ul” nu are sens pentru el.
  const bio = mkArea('Bio', u.bio);
  attachMentions(bio.input);
  const hideIp = mkToggle('Ascunde IP-ul meu', !!u.hide_ip, 'Doar Admin Suprem îl mai vede.');
  const hideDl = mkToggle('Ascunde descărcările', !!u.hide_downloads, 'Secțiunea „Descărcate” nu apare pe profilul tău public.');
  const showHideIp = u.role !== 'super_admin';
  const blocks = [bio.wrap, ...(showHideIp ? [hideIp.wrap] : []), hideDl.wrap];
  if (canBio) {
    card.append(...blocks);
  } else {
    blocks.forEach(w => { w.style.opacity = '.55'; w.style.pointerEvents = 'none'; w.appendChild(ui.el('div', { class: 'hint', style: 'color:var(--orange)', text: 'Blocat. Cere verificare pentru a debloca.' })); });
    card.append(...blocks);
  }

  const saveBtn = ui.el('button', { class: 'btn btn-primary btn-block btn-lg', onclick: () => save() }, [ui.icon('check', { size: 18 }), document.createTextNode('Salvează')]);
  card.appendChild(saveBtn);
  c.appendChild(card);
  root.appendChild(c);
  return root;

  async function save() {
    saveBtn.disabled = true; saveBtn.textContent = 'Salvez…';
    try {
      const body = { first_name: fn.input.value, last_name: ln.input.value, username: un.input.value };
      if (canBio) { body.bio = bio.input.value; if (showHideIp) body.hide_ip = hideIp.input.checked; body.hide_downloads = hideDl.input.checked; }
      await api.updateMe(body);
      await ctx.reloadUser();
      ui.toast('Profil salvat.', 'ok');
    } catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
    finally { saveBtn.disabled = false; saveBtn.textContent = 'Salvează'; saveBtn.prepend(ui.icon('check', { size: 18 })); }
  }
}

function verifLabel(status, verified) {
  if (verified || status === 'approved') return 'Verificat';
  return ({ pending: 'În așteptare', rejected: 'Refuzată', ignored: 'Ignorată' })[status] || 'Ne verificat';
}

function verificationModal(ctx) {
  const body = ui.el('div', { class: 'stack' });
  const phone = mkInput('Telefon', '', 'Cu prefix, ex. +40712…');
  phone.input.setAttribute('inputmode', 'tel');
  const msg = mkArea('Mesaj (opțional)', '');
  body.append(phone.wrap, msg.wrap);
  ui.openModal({
    title: 'Cere verificare',
    body,
    actions: [
      { label: 'Renunță', kind: 'btn-ghost' },
      { label: 'Trimite', kind: 'btn-primary', onClick: async ({ close }) => {
        if (!phone.input.value.trim()) { ui.toast('Pune un număr de telefon.', 'err'); return; }
        try { await api.requestVerification({ phone: phone.input.value, message: msg.input.value }); ui.toast('Cerere trimisă.', 'ok'); close(); ctx.navigate('#/me'); }
        catch (e) { ui.toast((e && e.message) || 'Eroare.', 'err'); }
      } },
    ],
  });
}

function mkInput(label, val, hint) {
  const wrap = ui.el('div', { class: 'field' });
  wrap.appendChild(ui.el('label', { text: label }));
  const i = ui.el('input', { class: 'input', attrs: { value: val || '' } });
  wrap.appendChild(i);
  if (hint) wrap.appendChild(ui.el('div', { class: 'hint', text: hint }));
  return { wrap, input: i };
}
function mkArea(label, val) {
  const wrap = ui.el('div', { class: 'field' });
  wrap.appendChild(ui.el('label', { text: label }));
  const i = ui.el('textarea', { class: 'textarea' }); i.value = val || ''; wrap.appendChild(i);
  return { wrap, input: i };
}
function mkToggle(label, checked, note) {
  const wrap = ui.el('div', { class: 'field' });
  const id = 'me' + Math.random().toString(36).slice(2, 8);
  const input = ui.el('input', { attrs: { type: 'checkbox', id }, checked });
  const toggle = ui.el('label', { class: 'toggle', attrs: { for: id } }, [input, ui.el('span', { class: 'track' }), ui.el('span', { class: 'lbl', text: label })]);
  wrap.appendChild(toggle);
  wrap.appendChild(ui.el('div', { class: 'hint', text: note }));
  return { wrap, input };
}
