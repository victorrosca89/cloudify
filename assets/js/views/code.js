// code.js — descărcare cu cod, în pași separați:
//   #/code      → pasul 1: ShareID (Enter / „Continuă”)
//   #/code/pin  → pasul 2 (doar dacă fișierul are PIN): PIN de 6 cifre, pe o pagină aparte
//   #/share     → pagina fișierului (vezi share.js): cine l-a trimis, descriere, comentariu, cine l-a descărcat, butonul „Descarcă”
// ShareID și PIN nu se cer niciodată în același câmp și nimic nu se descarcă înainte să vezi pagina fișierului.
import * as ui from '../ui.js';
import * as api from '../api.js';
import { openScanner, shareIdFromText } from '../scan.js';
import { formatSid } from './shared.js';

export async function render(ctx) {
  return ctx.param === 'pin' ? pinStep(ctx) : idStep(ctx);
}

/* ------------------------------------------------------------ pasul 1: ShareID */
function idStep(ctx) {
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container tight' });
  c.appendChild(steps(1));
  c.appendChild(ui.el('h1', { text: 'Descarcă cu cod', style: 'margin-bottom:.25rem' }));
  c.appendChild(ui.el('p', { class: 'muted', text: 'Scrie ShareID-ul de 9 cifre și apasă Enter. Dacă fișierul are PIN, ți-l cerem pe pasul următor.', style: 'margin-bottom:1.5rem' }));
  const linkNote = ui.el('div', { class: 'card link-note', style: 'display:none;margin-bottom:1rem' });
  c.appendChild(linkNote);

  const form = ui.el('form', { class: 'card', attrs: { 'data-testid': 'code-id-form' } });
  const field = ui.el('div', { class: 'field' });
  field.appendChild(ui.el('label', { text: 'ShareID', attrs: { for: 'dl-sid' } }));
  const input = ui.el('input', { class: 'input mono sid-input', attrs: { id: 'dl-sid', name: 'share_id', inputmode: 'numeric', maxlength: '11', placeholder: '000 000 000', autocomplete: 'off', 'data-testid': 'code-id-input' } });
  field.appendChild(input);
  field.appendChild(ui.el('div', { class: 'hint', text: 'Doar cifre. Îl primești de la cel care ți-a trimis fișierul (sau din linkul / codul QR).' }));
  form.appendChild(field);

  const goBtn = ui.el('button', { class: 'btn btn-primary btn-block btn-lg', type: 'submit', attrs: { id: 'dl-go', 'data-testid': 'code-id-submit' } }, [ui.icon('arrow', { size: 18 }), document.createTextNode('Continuă')]);
  form.appendChild(goBtn);
  const scanBtn = ui.el('button', { class: 'btn btn-block', type: 'button', style: 'margin-top:.7rem', attrs: { 'data-testid': 'code-scan' }, onclick: () => openScanner({ onResult: (sid) => { input.value = formatSid(sid); proceed(sid); } }) }, [ui.icon('hash', { size: 18 }), document.createTextNode('Scanează codul QR')]);
  form.appendChild(scanBtn);
  c.appendChild(form);
  root.appendChild(c);

  const digits = () => input.value.replace(/\D/g, '').slice(0, 9);
  input.addEventListener('input', () => { input.value = formatSid(digits()); });
  input.addEventListener('paste', (e) => {
    const txt = (e.clipboardData || window.clipboardData).getData('text');
    const sid = shareIdFromText(txt) || (txt.replace(/\D/g, '').slice(0, 9));   // dacă lipești „ShareID PIN”, păstrăm doar ShareID-ul
    e.preventDefault();
    input.value = formatSid(sid);
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); proceed(digits()); });

  let busy = false;
  function setBusy(on) {
    busy = on; goBtn.disabled = on;
    goBtn.replaceChildren(ui.icon(on ? 'spinner' : 'arrow', { size: 18 }), document.createTextNode(on ? 'Verific…' : 'Continuă'));
  }
  function shake() { input.classList.add('shake', 'err'); setTimeout(() => input.classList.remove('shake', 'err'), 420); }

  async function proceed(sid) {
    if (busy) return;
    if (!/^\d{9}$/.test(sid)) { shake(); ui.toast('ShareID trebuie să aibă 9 cifre.', 'err'); input.focus(); return; }
    setBusy(true);
    try {
      const { pin_required } = await api.probeCode(sid);
      if (pin_required) {
        ctx.setPendingCode({ share_id: sid });
        ctx.navigate('#/code/pin');
      } else {
        const info = await api.shareOpen(sid, '');
        ctx.clearPendingCode();
        ctx.setShare({ share_id: sid, pin: '', info });
        ctx.navigate('#/share');
      }
    } catch (e) {
      setBusy(false);
      shake();
      linkNote.style.display = 'none';
      ui.toast((e && e.message) || 'Nu am putut verifica ShareID-ul.', 'err');
    }
  }

  // ShareID venit din link, din QR scanat cu camera telefonului sau din prima pagină => îl completăm și mergem mai departe
  const pending = ctx.getPendingCode();
  if (pending && pending.share_id && pending.auto) {
    ctx.clearPendingCode();
    input.value = formatSid(pending.share_id);
    if (pending.fromLink) {
      linkNote.style.display = 'block';
      linkNote.appendChild(ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center' }, [ui.icon('link', { size: 18 }), ui.el('span', { text: 'Am completat ShareID-ul din link. Verific fișierul…' })]));
    }
    setTimeout(() => proceed(pending.share_id), 120);
  } else {
    setTimeout(() => input.focus(), 100);
  }
  return root;
}

/* ------------------------------------------------------------ pasul 2: PIN (pagină aparte) */
function pinStep(ctx) {
  const pending = ctx.getPendingCode();
  if (!pending || !/^\d{9}$/.test(pending.share_id || '')) {
    setTimeout(() => ctx.navigate('#/code'), 0);
    return ui.el('div');
  }
  const sid = pending.share_id;
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container tight' });
  c.appendChild(steps(2));
  c.appendChild(ui.el('h1', { text: 'Introdu PIN-ul', style: 'margin-bottom:.25rem' }));
  const sub = ui.el('p', { class: 'muted', style: 'margin-bottom:1.5rem' });
  sub.append('Fișierul cu ShareID ', ui.el('strong', { class: 'mono', text: formatSid(sid) }), ' are un PIN de 6 cifre. ');
  sub.appendChild(ui.el('a', { text: 'Alt ShareID', attrs: { href: '#/code' }, onclick: (e) => { e.preventDefault(); ctx.clearPendingCode(); ctx.navigate('#/code'); } }));
  c.appendChild(sub);

  const card = ui.el('div', { class: 'card', attrs: { 'data-testid': 'code-pin-card' } });
  const field = ui.el('div', { class: 'field' });
  field.appendChild(ui.el('label', { text: 'PIN (6 cifre)' }));
  let submitting = false;
  const pin = ui.pinBoxes(() => submit());
  field.appendChild(pin.wrap);
  field.appendChild(ui.el('div', { class: 'hint', text: 'PIN-ul ți l-a dat cel care ți-a trimis fișierul, separat de ShareID.' }));
  card.appendChild(field);
  const goBtn = ui.el('button', { class: 'btn btn-primary btn-block btn-lg', type: 'button', attrs: { id: 'pin-go', 'data-testid': 'code-pin-submit' }, onclick: () => submit() }, [ui.icon('lock', { size: 18 }), document.createTextNode('Deschide fișierul')]);
  card.appendChild(goBtn);
  const status = ui.el('div', { class: 'muted', style: 'min-height:1.2em;margin-top:.8rem;font-size:.9rem' });
  card.appendChild(status);
  c.appendChild(card);
  root.appendChild(c);
  pin.wrap.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  setTimeout(() => pin.focus(), 100);

  async function submit() {
    if (submitting) return;
    const val = pin.getValue();
    if (!/^\d{6}$/.test(val)) { pin.setError(true); setTimeout(() => pin.setError(false), 420); ui.toast('PIN-ul trebuie să aibă 6 cifre.', 'err'); return; }
    submitting = true; goBtn.disabled = true; status.textContent = '';
    goBtn.replaceChildren(ui.icon('spinner', { size: 18 }), document.createTextNode('Verific…'));
    try {
      const info = await api.shareOpen(sid, val);
      ctx.clearPendingCode();
      ctx.setShare({ share_id: sid, pin: val, info });     // PIN-ul rămâne doar în memorie (niciodată în URL sau storage)
      ctx.navigate('#/share');
    } catch (e) {
      const st = e && e.status;
      pin.setError(true); setTimeout(() => pin.setError(false), 420);
      if (st === 403 || st === 410) pin.setValue('');
      status.textContent = (e && e.message) || 'Cod invalid.';
      ui.toast((e && e.message) || 'Cod invalid.', 'err');
      if (st === 403 || st === 410) pin.focus();
      submitting = false; goBtn.disabled = false;
      goBtn.replaceChildren(ui.icon('lock', { size: 18 }), document.createTextNode('Deschide fișierul'));
    }
  }
  return root;
}

// indicator de pași: 1 ShareID → 2 PIN → fișier
function steps(active) {
  const row = ui.el('ol', { class: 'steps-row', attrs: { 'aria-label': 'Pași' } });
  [['ShareID', 1], ['PIN (dacă are)', 2], ['Fișierul', 3]].forEach(([label, n]) => {
    row.appendChild(ui.el('li', { class: n === active ? 'on' : (n < active ? 'done' : '') }, [ui.el('b', { text: String(n) }), ui.el('span', { text: label })]));
  });
  return row;
}
