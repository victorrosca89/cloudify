// presentation.js — ecran de prezentare (vizitator nelogat).
import * as ui from '../ui.js';
import { shareIdFromText } from '../scan.js';

export async function render(ctx) {
  const root = ui.el('div', { class: 'landing' });
  root.appendChild(hero(ctx));
  root.appendChild(band());
  root.appendChild(howItWorks());
  root.appendChild(security());
  root.appendChild(smallProject(ctx));
  root.appendChild(faq());
  root.appendChild(finalCta(ctx));
  return root;
}

function hero(ctx) {
  const sec = ui.el('section', { class: 'hero', attrs: { 'data-testid': 'landing-hero' } });
  const grid = ui.el('div', { class: 'container hero-grid' });
  const left = ui.el('div', { class: 'hero-copy' });
  left.appendChild(ui.el('span', { class: 'eyebrow', text: 'Proiect mic. Protecție serioasă.' }));
  left.appendChild(ui.el('h1', { text: 'Încarci. Primești un cod. Gata.' }));
  left.appendChild(ui.el('p', { class: 'lede', text: 'Fișierele tale sunt protejate. Fără extensie la vedere, fără descărcare fără cod. Primești un ShareID și, separat, un PIN — și doar cine le are ajunge la fișier.' }));
  const cta = ui.el('div', { class: 'cta-row' });
  cta.appendChild(ui.el('button', { class: 'btn btn-primary btn-lg', attrs: { 'data-testid': 'hero-connect-button' }, onclick: () => ctx.navigate('#/connect') }, [ui.icon('user', { size: 18 }), document.createTextNode('Conectează-te')]));
  cta.appendChild(ui.el('a', { class: 'btn btn-lg', attrs: { href: '#/explore', 'data-testid': 'hero-explore-link' } }, [ui.icon('search', { size: 18 }), document.createTextNode('Vezi fișiere')]));
  left.appendChild(cta);
  left.appendChild(codeBox(ctx));

  const right = ui.el('div', { class: 'hero-art' }, [ui.brandLogo('hero')]);
  grid.append(left, right);
  sec.appendChild(grid);
  return sec;
}

function codeBox(ctx) {
  const form = ui.el('form', { class: 'code-box', attrs: { 'data-testid': 'landing-code-form' }, onsubmit: (e) => onCodeSubmit(e, ctx) });
  form.appendChild(ui.el('div', { class: 'field code-field' }, [
    ui.el('label', { text: 'Ai un cod?', attrs: { for: 'landing-code' } }),
    ui.el('input', { class: 'input mono sid-input', attrs: { id: 'landing-code', name: 'code', placeholder: 'ShareID (9 cifre)', maxlength: '11', autocomplete: 'off', inputmode: 'numeric', 'data-testid': 'landing-code-input' }, oninput: (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 9); e.target.value = d.replace(/(\d{3})(?=\d)/g, '$1 '); } }),
  ]));
  form.appendChild(ui.el('button', { class: 'btn btn-primary', type: 'submit', attrs: { 'data-testid': 'landing-code-submit' } }, [ui.icon('download', { size: 18 }), document.createTextNode('Continuă')]));
  return form;
}

function sectionHead(kicker, title, text) {
  const h = ui.el('div', { class: 'sec-head' });
  h.appendChild(ui.el('span', { class: 'eyebrow', text: kicker }));
  h.appendChild(ui.el('h2', { text: title }));
  if (text) h.appendChild(ui.el('p', { class: 'muted', text }));
  return h;
}

function howItWorks() {
  const sec = ui.el('section', { class: 'section', attrs: { id: 'cum-functioneaza', 'data-testid': 'landing-how' } });
  const c = ui.el('div', { class: 'container' });
  c.appendChild(sectionHead('Cum funcționează', 'Trei pași. Nimic în plus.', 'Fără setări complicate, fără linkuri care circulă pe internet.'));
  const g = ui.el('div', { class: 'steps' });
  g.appendChild(step('1', 'Alegi fișierul', 'Îl tragi în zona de încărcare. Îi poți pune nume, descriere, termen de expirare și destinatari.'));
  g.appendChild(step('2', 'Primești codul', 'Un ShareID de 9 cifre, un PIN de 6 și un cod QR. ShareID-ul și PIN-ul se cer separat, ca să le poți trimite pe canale diferite.'));
  g.appendChild(step('3', 'Se descarcă cu cod', 'Pui ShareID-ul (sau scanezi QR-ul), apoi PIN-ul dacă are. Vezi cine a trimis fișierul, descrierea și comentariul, abia apoi descarci.'));
  c.appendChild(g);
  sec.appendChild(c);
  return sec;
}

function security() {
  const sec = ui.el('section', { class: 'section', attrs: { id: 'securitate', 'data-testid': 'landing-security' } });
  const c = ui.el('div', { class: 'container' });
  c.appendChild(sectionHead('Securitate', 'Mic, dar închis bine.', 'Cloudify nu e o corporație. E un proiect mic, construit cu grijă — și fiecare strat de protecție e acolo cu un motiv.'));
  const g = ui.el('div', { class: 'sec-grid' });
  [
    ['shield', 'Protejat', 'Fișierele tale nu sunt la vedere. Ajunge la ele doar cine are codul.'],
    ['file', 'Fără extensie la vedere', 'Nimeni nu vede ce tip de fișier e. Nici în listă, nici în căutare.'],
    ['lock', 'Link fără risc', 'Linkul și codul QR conțin doar ShareID-ul. Fără cont și fără PIN nu se descarcă nimic.'],
    ['key', 'PIN de 6 cifre', 'Codul se poate regenera oricând. Încercările repetate sunt blocate automat.'],
    ['clock', 'Se șterge singur', 'Orice fișier dispare automat după maxim 48 de ore. Dacă serverul stă nefolosit, intră în hibernare și fișierele pot dispărea mai devreme.'],
    ['user', 'Conturi verificate', 'Insigna de verificare o dă un om, nu un algoritm. Abuzurile se blochează pe email și IP.'],
  ].forEach(([i, t, d]) => g.appendChild(secCard(i, t, d)));
  c.appendChild(g);
  sec.appendChild(c);
  return sec;
}

function smallProject(ctx) {
  const sec = ui.el('section', { class: 'section', attrs: { 'data-testid': 'landing-about' } });
  const c = ui.el('div', { class: 'container about-strip' });
  const left = ui.el('div', {});
  left.appendChild(ui.el('span', { class: 'eyebrow', text: 'Despre' }));
  left.appendChild(ui.el('h2', { text: 'Făcut de Roșca Victor.' }));
  left.appendChild(ui.el('p', { class: 'lede', text: 'Cloudify a fost creat de Roșca Victor — nu doar pentru el, ci pentru mai mulți oameni. E un proiect personal, ținut în viață de un singur om. Fără reclame, fără urmărire, fără vânzare de date. Doar un loc sigur unde îți lași fișierele și le dai mai departe cu un cod.' }));
  left.appendChild(ui.el('a', { class: 'btn', attrs: { href: '#/despre', 'data-testid': 'landing-about-link' } }, [document.createTextNode('Citește mai mult'), ui.icon('chevron', { size: 16 })]));
  const facts = ui.el('ul', { class: 'facts' });
  [['0', 'reclame'], ['0', 'trackere'], ['9 + 6', 'cifre de cod'], ['1', 'om în spate']].forEach(([n, l]) => {
    facts.appendChild(ui.el('li', {}, [ui.el('strong', { text: n }), ui.el('span', { text: l })]));
  });
  c.append(left, facts);
  sec.appendChild(c);
  return sec;
}

function faq() {
  const sec = ui.el('section', { class: 'section', attrs: { id: 'intrebari', 'data-testid': 'landing-faq' } });
  const c = ui.el('div', { class: 'container narrow' });
  c.appendChild(sectionHead('Întrebări', 'Ce vrei să știi.'));
  const list = ui.el('div', { class: 'faq' });
  [
    ['Trebuie să am cont ca să descarc?', 'Da. Contul durează câteva secunde (Google sau email) și ne ajută să oprim abuzurile. ShareID-ul tău rămâne în memorie cât te conectezi.'],
    ['Cine îmi poate vedea fișierele?', 'Doar cine are ShareID-ul și PIN-ul. Dacă alegi „direct”, fișierul apare în listă, dar fără extensie și fără link public.'],
    ['Ce se întâmplă dacă îmi scapă codul?', 'Intri la „Fișierele mele” și regenerezi PIN-ul. Codul vechi nu mai merge din acel moment.'],
    ['Cât timp rămân fișierele disponibile?', 'Cel mult 48 de ore, apoi se șterg automat (le poți șterge și mai devreme). Când serverul are trafic mic intră în hibernare, deci un fișier poate dispărea și mai repede.'],
    ['Pot încărca anonim?', 'Da. Numele tău nu apare public. Administratorii pot vedea cine a încărcat, doar pentru a opri abuzurile.'],
    ['Cât costă?', 'Nimic. E un proiect mic, susținut din pasiune.'],
  ].forEach(([q, a], i) => {
    const d = ui.el('details', { class: 'faq-item', attrs: { 'data-testid': 'faq-item-' + (i + 1) } });
    d.appendChild(ui.el('summary', {}, [ui.el('span', { text: q }), ui.icon('chevron', { size: 18 })]));
    d.appendChild(ui.el('p', { class: 'muted', text: a }));
    list.appendChild(d);
  });
  c.appendChild(list);
  sec.appendChild(c);
  return sec;
}

function finalCta(ctx) {
  const sec = ui.el('section', { class: 'section final-cta' });
  const c = ui.el('div', { class: 'container final-box' });
  c.appendChild(ui.el('h2', { text: 'Gata să trimiți ceva în siguranță?' }));
  c.appendChild(ui.el('button', { class: 'btn btn-primary btn-lg', attrs: { 'data-testid': 'final-cta-button' }, onclick: () => ctx.navigate('#/connect') }, [ui.icon('upload', { size: 18 }), document.createTextNode('Începe acum')]));
  sec.appendChild(c);
  return sec;
}

function step(n, title, text) {
  const s = ui.el('div', { class: 'step' });
  s.appendChild(ui.el('div', { class: 'num', text: n }));
  s.appendChild(ui.el('h3', { text: title }));
  s.appendChild(ui.el('p', { class: 'muted', text }));
  return s;
}
function secCard(iconName, title, text) {
  return ui.el('div', { class: 'sec-card' }, [ui.icon(iconName, { size: 26 }), ui.el('h3', { text: title }), ui.el('p', { class: 'muted', text })]);
}
function band() {
  const words = ['ÎNCARCĂ', 'COD', 'DESCARCĂ', 'SIGUR', 'SIMPLU', 'FĂRĂ LINK', 'PROTEJAT'];
  const b = ui.el('div', { class: 'band' });
  const t = ui.el('div', { class: 'track-band' });
  const seq = words.map(w => ui.el('span', { text: w }));
  t.append(...seq, ...seq.map(w => w.cloneNode(true)));
  b.appendChild(t);
  return b;
}

function onCodeSubmit(e, ctx) {
  e.preventDefault();
  const input = e.target.code;
  // doar ShareID-ul (9 cifre); PIN-ul se cere separat, pe pagina următoare
  const sid = shareIdFromText(input.value) || input.value.replace(/\D/g, '').slice(0, 9);
  if (!/^\d{9}$/.test(sid)) {
    input.classList.add('err');
    const wrap = input.closest('.code-box');
    if (wrap) { wrap.classList.add('shake'); setTimeout(() => wrap.classList.remove('shake'), 400); }
    ui.toast('ShareID-ul are 9 cifre.', 'err');
    return;
  }
  input.classList.remove('err');
  ctx.setPendingCode({ share_id: sid, auto: true });
  if (ctx.user) ctx.navigate('#/code');
  else {
    ui.toast('Conectează-te ca să continui.', 'info');
    ctx.navigate('#/connect');
  }
}
