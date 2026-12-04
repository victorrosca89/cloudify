// upload.js — încarcă fișier (drag&drop, coadă, progres, bilet la final).
import * as ui from '../ui.js';
import * as api from '../api.js';
import { forget } from '../live.js';
import { attachMentions } from '../mentions.js';
import { sendLinkButton, openShareModal, formatSid } from './shared.js';

function stem(name) { return String(name || 'fișier').replace(/\.[^.]+$/, '') || 'fișier'; }

export async function render(ctx) {
  const isAdmin = ctx.can('unlimited_upload');
  const maxMB = isAdmin ? 4096 : 500;
  const root = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container' });
  c.appendChild(ui.el('h1', { text: 'Încarcă un fișier', style: 'margin-bottom:.25rem' }));
  c.appendChild(ui.el('p', { class: 'muted', text: isAdmin ? 'Limită: până la 4 GB pe fișier.' : 'Limită: 500 MB pe fișier.', style: 'margin-bottom:.5rem' }));
  c.appendChild(ui.el('p', { class: 'hint', style: 'margin-bottom:1.25rem', text: 'Fișierele se șterg automat după maxim ' + api.RETENTION_HOURS + ' de ore. Dacă serverul are trafic mic intră în hibernare și fișierele pot dispărea mai devreme.' }));

  const layout = ui.el('div', { class: 'grid cols-2 upload-layout', style: 'align-items:start' });

  // stânga: dropzone + coadă
  const left = ui.el('div', {});
  const drop = ui.el('div', { class: 'dropzone', attrs: { tabindex: '0', role: 'button', 'aria-label': 'Alege fișier' } });
  const fileInput = ui.el('input', { attrs: { type: 'file', multiple: true, hidden: 'true' } });
  drop.appendChild(ui.el('div', { class: 'big-ico' }, [ui.icon('upload', { size: 56 })]));
  drop.appendChild(ui.el('div', { text: 'Trage fișiere aici', style: 'font-weight:700;font-size:1.1rem' }));
  drop.appendChild(ui.el('div', { class: 'muted', text: 'sau apasă ca să alegi de pe disc' }));
  drop.appendChild(fileInput);
  left.appendChild(drop);

  const queue = ui.el('div', { class: 'queue' });
  left.appendChild(queue);
  layout.appendChild(left);

  // dreapta: câmpuri
  const right = ui.el('div', { class: 'card' });

  const directToggle = makeToggle('Public în Explorare (descărcare directă)', true, 'Orice utilizator logat îl vede în Explorare și îl descarcă.');
  right.appendChild(directToggle.wrap);
  const pinToggle = makeToggle('Doar cu ShareID + PIN', false, 'Nu apare în Explorare. Se deschide doar cu ShareID, apoi PIN-ul de 6 cifre, cerut separat.');
  right.appendChild(pinToggle.wrap);
  // „public” și „cu PIN” se exclud: un fișier cu PIN nu poate fi descărcat direct, fără PIN
  const syncPinLock = () => {};
  directToggle.input.addEventListener('change', () => { pinToggle.input.checked = !directToggle.input.checked; });
  pinToggle.input.addEventListener('change', () => { directToggle.input.checked = !pinToggle.input.checked; });

  // Imagine de copertă (opțională): apare pe postare în Explorare, separat de fișiere
  let coverFile = null;
  const coverIn = ui.el('input', { attrs: { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', hidden: 'true', 'data-testid': 'cover-input' } });
  const coverPrev = ui.el('div', { class: 'cover-ph', attrs: { 'data-testid': 'cover-preview' } }, [ui.icon('image', { size: 28 })]);
  const coverBtn = ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => coverIn.click() }, [document.createTextNode('Alege coperta')]);
  const coverClear = ui.el('button', { class: 'btn btn-sm', type: 'button', style: 'display:none', onclick: () => setCover(null) }, [document.createTextNode('Șterge')]);
  function setCover(f) {
    coverFile = f; ui.clear(coverPrev);
    if (f) { coverPrev.className = ''; const img = ui.el('img', { class: 'cover-img', attrs: { alt: 'Copertă' } }); img.src = URL.createObjectURL(f); coverPrev.appendChild(img); }
    else { coverPrev.className = 'cover-ph'; coverPrev.appendChild(ui.icon('image', { size: 28 })); }
    coverClear.style.display = f ? '' : 'none';
  }
  coverIn.addEventListener('change', () => {
    const f = coverIn.files[0]; coverIn.value = '';
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) { ui.toast('Coperta trebuie să fie PNG, JPEG, WebP sau GIF.', 'err'); return; }
    if (f.size > 4 * 1048576) { ui.toast('Coperta poate avea cel mult 4 MB.', 'err'); return; }
    setCover(f);
  });
  right.appendChild(ui.el('div', { class: 'field' }, [ui.el('label', { text: 'Imagine de copertă (opțional)' }), coverPrev, ui.el('div', { class: 'by', style: 'display:flex;gap:.4rem;margin-top:.4rem' }, [coverBtn, coverClear]), coverIn, ui.el('div', { class: 'hint', text: 'Apare pe postare, separat de fișiere. La fișierele cu PIN se vede doar după ShareID + PIN.' })]));
  const descArea = ui.el('textarea', { class: 'textarea', attrs: { name: 'description', placeholder: 'Ce conține, pentru cine… Scrie @ ca să menționezi pe cineva' } });
  const commArea = ui.el('textarea', { class: 'textarea', attrs: { name: 'comment', placeholder: 'O notă scurtă, vizibilă la fișier. @utilizator = mențiune' } });
  attachMentions(descArea); attachMentions(commArea);
  right.appendChild(field('Descriere', descArea).wrap);
  right.appendChild(field('Comentariu', commArea).wrap);
  right.appendChild(field('Notițe (private)', ui.el('textarea', { class: 'textarea', attrs: { name: 'notes', placeholder: 'Doar pentru tine. Nu se arată nimănui.' } })).wrap);

  let anonToggle = null, recInput = null, expSelEl = null;
  if (isAdmin) {
    const adminBox = ui.el('div', { class: 'card', style: 'margin-top:1rem;border-style:dashed' });
    adminBox.appendChild(ui.el('h3', { text: 'Doar admini', style: 'margin-bottom:.6rem' }));
    adminBox.appendChild(makeToggle('Anonim', false, 'Încărcătorul nu apare.').wrap);
    const recField = field('Destinatari (emailuri, separate prin virgulă)', ui.el('input', { class: 'input', attrs: { name: 'recipients', placeholder: 'ana@x.ro, geo@y.ro' } }));
    adminBox.appendChild(recField.wrap);
    const expField = field('Expiră după', null);
    const expSel = ui.el('select', { class: 'select', attrs: { name: 'expires_hours' } });
    [['48', '48 ore (maxim)'], ['24', '24 ore'], ['6', '6 ore'], ['1', '1 oră']].forEach(([v, l]) => expSel.appendChild(ui.el('option', { attrs: { value: v }, text: l })));
    expField.wrap.appendChild(expSel);
    adminBox.appendChild(expField.wrap);
    right.appendChild(adminBox);
    anonToggle = adminBox.querySelector('input[type=checkbox]');
    recInput = recField.input;
    expSelEl = expSel;
  }

  const submitBtn = ui.el('button', { class: 'btn btn-primary btn-block btn-lg', style: 'margin-top:1rem', onclick: startUpload }, [ui.icon('upload', { size: 18 }), document.createTextNode('Încarcă')]);
  right.appendChild(submitBtn);
  layout.appendChild(right);
  c.appendChild(layout);

  const tickets = ui.el('div', { class: 'stack', style: 'margin-top:1.5rem' });
  c.appendChild(tickets);
  root.appendChild(c);

  // coadă de fișiere
  const items = [];
  function addFiles(list) {
    [...list].forEach(file => {
      if (file.size > maxMB * 1048576) { ui.toast(`„${stem(file.name)}” depășește ${maxMB} MB.`, 'err'); return; }
      const origStem = stem(file.name);
      const item = ui.el('div', { class: 'queue-item' });
      const left2 = ui.el('div', { style: 'min-width:0' });
      const nameInp = ui.el('input', { class: 'input', attrs: { value: origStem, 'aria-label': 'Nume afișat' }, style: 'padding:.3rem .4rem;margin-bottom:.25rem' });
      left2.appendChild(nameInp);
      left2.appendChild(ui.el('div', { class: 'meta', text: ui.formatSize(file.size) }));
      item.appendChild(left2);
      const removeBtn = ui.el('button', { class: 'icon-btn btn-sm', attrs: { 'aria-label': 'Scoate' }, onclick: () => { item.remove(); const i = items.indexOf(rec); if (i >= 0) items.splice(i, 1); } }, [ui.icon('close', { size: 16 })]);
      item.appendChild(removeBtn);
      const bar = ui.el('div', { class: 'bar' }, [ui.el('i')]);
      item.appendChild(bar);
      queue.appendChild(item);
      const rec = { file, nameInp, origStem, bar, item, done: false };
      items.push(rec);
    });
  }

  // evenimente dropzone
  drop.addEventListener('click', () => fileInput.click());
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  fileInput.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); if (ev === 'drop' || !drop.contains(e.relatedTarget)) drop.classList.remove('drag'); }));
  drop.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });

  async function startUpload() {
    if (!items.length) { ui.toast('Alege cel puțin un fișier.', 'err'); return; }
    submitBtn.disabled = true; submitBtn.textContent = 'Încarc…';
    const description = right.querySelector('[name=description]').value;
    const comment = right.querySelector('[name=comment]').value;
    const notes = right.querySelector('[name=notes]').value;
    const direct = directToggle.input.checked;
    const use_pin = pinToggle.input.checked;
    const anonymous = isAdmin ? anonToggle.checked : false;
    const recipients = isAdmin ? recInput.value : '';
    const expires_hours = isAdmin ? parseInt(expSelEl.value, 10) : 0;
    const coverToSend = coverFile;
    const done = [];

    for (const rec of items.slice()) {
      if (rec.done) continue;
      const edited = rec.nameInp.value.trim() && rec.nameInp.value.trim() !== rec.origStem;
      const fields = {
        display_name: edited ? rec.nameInp.value.trim() : '',
        direct, use_pin, description, comment, notes, anonymous, recipients, expires_hours, cover: coverToSend,
      };
      rec.bar.querySelector('i').style.width = '0%';
      try {
        const res = await api.uploadFile({
          file: rec.file, fields, onProgress: (p) => { rec.bar.querySelector('i').style.width = p + '%'; },
        });
        rec.done = true; forget('myfiles'); forget('files:'); forget('search:');
        rec.item.style.opacity = '.6';
        rec.bar.querySelector('i').style.width = '100%';
        tickets.appendChild(ticket(res));
        done.push({ ...res, file: rec.file });
        ui.toast('„' + (res.name || 'fișier') + '” e gata.', 'ok');
      } catch (e) {
        rec.item.style.borderColor = 'var(--orange)';
        ui.toast((e && e.message) || 'Încărcare eșuată.', 'err');
      }
    }
    submitBtn.disabled = false; submitBtn.textContent = 'Încarcă'; submitBtn.prepend(ui.icon('upload', { size: 18 }));
    if (items.every(i => i.done)) { ui.toast('Toate fișierele au fost încărcate.', 'ok'); }
    if (done.length) { ctx.setPublished(done); ctx.navigate('#/published'); }     // pagina cu confirmare + specificații + „Trimite fișierul”
  }

  function ticket(res) {
    const t = ui.el('div', { class: 'ticket' });
    t.appendChild(ui.el('div', { class: 'by', style: 'display:flex;gap:.5rem;align-items:center' }, [ui.icon('check', { size: 18 }), ui.el('strong', { text: 'Gata: ' + (res.name || 'fișier') })]));
    const codes = ui.el('div', { class: 'share-codes', style: 'margin:.8rem 0' });
    const mk = (label, val, copyLabel) => {
      const b = ui.el('div', { class: 'share-code' });
      b.appendChild(ui.el('div', { class: 'hint', text: label }));
      const row = ui.el('div', { class: 'by', style: 'display:flex;align-items:center;gap:.4rem' });
      row.appendChild(ui.el('span', { class: 'mono share-code-val' + (val ? '' : ' none'), text: val || 'fără PIN' }));
      if (val) row.appendChild(ui.el('button', { class: 'icon-btn btn-sm', type: 'button', attrs: { 'aria-label': 'Copiază ' + label }, onclick: () => ui.copyText(val.replace(/\s/g, ''), copyLabel) }, [ui.icon('copy', { size: 16 })]));
      b.appendChild(row); return b;
    };
    codes.appendChild(mk('ShareID', formatSid(res.share_id), 'ShareID copiat'));
    codes.appendChild(mk('PIN', res.pin || '', 'PIN copiat'));
    t.appendChild(codes);
    t.appendChild(ui.el('div', { class: 'punch-line' }));
    const row = ui.el('div', { class: 'by', style: 'display:flex;flex-wrap:wrap;gap:.5rem' });
    row.appendChild(ui.el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => openShareModal({ share_id: res.share_id, pin: res.pin, name: res.name, expires_at: res.expires_at }) }, [ui.icon('hash', { size: 16 }), document.createTextNode('Cod QR și link')]));
    row.appendChild(sendLinkButton(res.share_id, res.name, 'Trimite fișierul', { pin: res.pin, expires_at: res.expires_at }));
    t.appendChild(row);
    t.appendChild(ui.el('div', { class: 'hint', style: 'margin-top:.5rem', text: 'Trimite ShareID-ul (sau linkul / QR-ul) și PIN-ul separat. Cel care primește linkul pune doar PIN-ul' + (res.pin ? '.' : ' — fișierul nu are PIN.') }));
    return t;
  }

  syncPinLock();
  return root;
}

function field(label, input) {
  const wrap = ui.el('div', { class: 'field' });
  wrap.appendChild(ui.el('label', { text: label }));
  if (input) wrap.appendChild(input);
  return { wrap, input };
}
function makeToggle(labelText, checked, noteText) {
  const wrap = ui.el('div', { class: 'field', style: 'margin-bottom:1rem' });
  const id = 'tg' + Math.random().toString(36).slice(2, 8);
  const input = ui.el('input', { attrs: { type: 'checkbox', id }, checked });
  const track = ui.el('span', { class: 'track' });
  const toggle = ui.el('label', { class: 'toggle', attrs: { for: id } }, [input, track, ui.el('span', { class: 'lbl', text: labelText })]);
  wrap.appendChild(toggle);
  const note = ui.el('div', { class: 'hint', text: noteText });
  wrap.appendChild(note);
  return { wrap, input, note };
}
