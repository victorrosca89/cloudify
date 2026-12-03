// suspended.js — pagina văzută de conturile blocate. Nu au acces nicăieri altundeva.
import * as ui from '../ui.js';
import * as api from '../api.js';

export async function render(ctx) {
  let info = null;
  try { info = await api.suspension(); } catch { info = null; }
  const root = ui.el('section', { class: 'section', attrs: { 'data-testid': 'suspended-page' } });
  const c = ui.el('div', { class: 'container', style: 'max-width:760px' });
  root.appendChild(c);

  const head = ui.el('div', { class: 'card', style: 'text-align:center;background:var(--orange-soft)' });
  head.appendChild(ui.el('div', { class: 'pub-check', style: 'margin:0 auto 1rem' }, [ui.icon('shield', { size: 32 })]));
  head.appendChild(ui.el('h1', { text: 'Cont temporar suspendat', style: 'font-size:clamp(1.8rem,5vw,2.6rem)' }));
  head.appendChild(ui.el('p', { style: 'font-size:1.1rem;margin:.8rem 0 0', text: 'Contul dumneavoastră este temporar suspendat din cauza unor acțiuni care încalcă regulile platformei Cloudify. Contul este în curs de analiză.' }));
  if (info && info.ref) head.appendChild(ui.el('p', { class: 'muted mono', style: 'margin:.8rem 0 0', text: 'Referință: ' + info.ref + (info.since ? ' · ' + ui.formatDate(info.since) : '') }));
  c.appendChild(head);

  const status = ui.el('div', { class: 'card', style: 'margin-top:1rem' });
  c.appendChild(status);
  const paintStatus = (appeal) => {
    ui.clear(status);
    if (appeal) {
      status.appendChild(ui.el('h3', { text: 'Cererea ta', style: 'margin-bottom:.3rem' }));
      status.appendChild(ui.el('p', { style: 'margin:0', text: (appeal.status === 'resolved' ? 'Cererea a fost analizată de echipă. ' : 'Cererea a fost trimisă și așteaptă analiza. ') + (appeal.fast ? 'Ai cerut verificare mai rapidă. ' : '') + '(' + ui.formatDate(appeal.ts) + ')' }));
    } else {
      status.appendChild(ui.el('h3', { text: 'Ceva greșit?', style: 'margin-bottom:.3rem' }));
      status.appendChild(ui.el('p', { class: 'muted', style: 'margin:0', text: 'Dacă crezi că a fost o greșeală, apasă pe butonul de mai jos și echipa îți analizează contul.' }));
    }
  };
  paintStatus(info && info.appeal);

  const actions = ui.el('div', { class: 'stack', style: 'margin-top:1rem' });
  actions.appendChild(ui.el('button', { class: 'btn btn-primary btn-lg btn-block', type: 'button', attrs: { 'data-testid': 'appeal-btn' }, onclick: () => appealModal(false) }, [ui.icon('send', { size: 18 }), document.createTextNode('Trimite o cerere de analiză')]));
  actions.appendChild(ui.el('button', { class: 'btn btn-lg btn-block', type: 'button', attrs: { 'data-testid': 'fast-btn' }, onclick: () => appealModal(true) }, [ui.icon('clock', { size: 18 }), document.createTextNode('Solicită o verificare mai rapidă')]));
  actions.appendChild(ui.el('button', { class: 'btn btn-block', type: 'button', attrs: { 'data-testid': 'pdf-btn' }, onclick: downloadPdf }, [ui.icon('download', { size: 18 }), document.createTextNode('Descarcă PDF: „De ce am fost blocat?”')]));
  actions.appendChild(ui.el('button', { class: 'btn btn-block', type: 'button', onclick: () => ctx.signOut() }, [ui.icon('logout', { size: 18 }), document.createTextNode('Deconectare')]));
  c.appendChild(actions);

  async function downloadPdf() {
    try { api.saveBlob(await api.suspensionPdf(), 'de-ce-am-fost-blocat.pdf'); }
    catch (e) { ui.toast((e && e.message) || 'Nu am putut crea PDF-ul.', 'err'); }
  }

  function appealModal(fast) {
    const body = ui.el('div', { class: 'stack' });
    const msg = ui.el('textarea', { class: 'textarea', attrs: { rows: '5', maxlength: '1000', placeholder: 'Spune-ne ce s-a întâmplat (opțional)', 'data-testid': 'appeal-message' } });
    body.appendChild(ui.el('div', { class: 'field' }, [ui.el('label', { text: 'Mesaj' }), msg]));
    let phone = null;
    if (fast) {
      phone = ui.el('input', { class: 'input', attrs: { type: 'tel', inputmode: 'tel', placeholder: '+40 712 345 678', autocomplete: 'tel', 'data-testid': 'appeal-phone' } });
      body.appendChild(ui.el('div', { class: 'field' }, [ui.el('label', { text: 'Număr de telefon' }), phone, ui.el('div', { class: 'hint', text: 'Îl vede doar echipa Cloudify și îl folosește ca să te contacteze mai repede, ca să verifice contul.' })]));
    }
    const m = ui.openModal({
      title: fast ? 'Verificare mai rapidă' : 'Cerere de analiză', body,
      actions: [{ label: 'Renunță' }, { label: 'Trimite', kind: 'btn-primary', onClick: async ({ close }) => {
        const p = phone ? phone.value.trim() : '';
        if (fast && !p) { ui.toast('Scrie numărul de telefon.', 'err'); return; }
        try { await api.sendAppeal(msg.value.trim(), p); close(); ui.toast('Cererea a fost trimisă. Mulțumim!', 'ok'); const i = await api.suspension(); paintStatus(i && i.appeal); }
        catch (e) { ui.toast((e && e.message) || 'Nu am putut trimite cererea.', 'err'); }
      } }],
    });
    return m;
  }
  return root;
}
