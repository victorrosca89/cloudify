// presentation.js — ecran de prezentare (vizitator nelogat). Titlu kinetic pe linii, carduri cu luciu.
import * as ui from '../ui.js';
import { shareIdFromText } from '../scan.js';
import { tr } from '../i18n.js';

const T = {
  eyebrow: { ro: 'Proiect mic. Protecție serioasă.', en: 'A small project. Serious protection.', ru: 'Маленький проект. Серьёзная защита.' },
  h1: { ro: 'Încarci. Primești un cod. Gata.', en: 'Upload. Get a code. Done.', ru: 'Загружаешь. Получаешь код. Готово.' },
  lede: {
    ro: 'Fișierele tale sunt protejate. Fără extensie la vedere, fără descărcare fără cod. Primești un ShareID și, separat, un PIN — și doar cine le are ajunge la fișier.',
    en: 'Your files stay protected. No visible extension, no download without the code. You get a ShareID and, separately, a PIN — and only whoever has both reaches the file.',
    ru: 'Твои файлы защищены. Без видимого расширения, без скачивания без кода. Ты получаешь ShareID и отдельно PIN — и только тот, у кого есть оба, доберётся до файла.',
  },
  signin: { ro: 'Conectează-te', en: 'Sign in', ru: 'Войти' },
  seeFiles: { ro: 'Vezi fișiere', en: 'Browse files', ru: 'Смотреть файлы' },
  dlApp: { ro: 'Descarcă aplicația', en: 'Get the app', ru: 'Скачать приложение' },
  haveCode: { ro: 'Ai un cod?', en: 'Have a code?', ru: 'Есть код?' },
  sidPh: { ro: 'ShareID (9 cifre)', en: 'ShareID (9 digits)', ru: 'ShareID (9 цифр)' },
  go: { ro: 'Continuă', en: 'Continue', ru: 'Продолжить' },
  howK: { ro: 'Cum funcționează', en: 'How it works', ru: 'Как это работает' },
  howT: { ro: 'Trei pași. Nimic în plus.', en: 'Three steps. Nothing more.', ru: 'Три шага. Ничего лишнего.' },
  howS: { ro: 'Fără setări complicate, fără linkuri care circulă pe internet.', en: 'No complicated settings, no links circulating the internet.', ru: 'Без сложных настроек и без ссылок, гуляющих по интернету.' },
  s1t: { ro: 'Alegi fișierul', en: 'Pick the file', ru: 'Выбираешь файл' },
  s1d: { ro: 'Îl tragi în zona de încărcare. Îi poți pune nume, descriere, termen de expirare și destinatari.', en: 'Drop it into the upload zone. Give it a name, description, expiry and recipients.', ru: 'Перетащи его в зону загрузки. Можно дать имя, описание, срок и получателей.' },
  s2t: { ro: 'Primești codul', en: 'Get the code', ru: 'Получаешь код' },
  s2d: { ro: 'Un ShareID de 9 cifre, un PIN de 6 și un cod QR. ShareID-ul și PIN-ul se cer separat, ca să le poți trimite pe canale diferite.', en: 'A 9-digit ShareID, a 6-digit PIN and a QR code. ShareID and PIN are requested separately, so you can send them on different channels.', ru: 'ShareID из 9 цифр, PIN из 6 и QR-код. ShareID и PIN спрашиваются отдельно — их можно отправить по разным каналам.' },
  s3t: { ro: 'Se descarcă cu cod', en: 'Downloaded with the code', ru: 'Скачивается по коду' },
  s3d: { ro: 'Pui ShareID-ul (sau scanezi QR-ul), apoi PIN-ul dacă are. Vezi cine a trimis fișierul, descrierea și comentariul, abia apoi descarci.', en: 'Enter the ShareID (or scan the QR), then the PIN if it has one. You see the sender, description and comment before you download.', ru: 'Вводишь ShareID (или сканируешь QR), затем PIN, если он есть. Видишь отправителя, описание и комментарий — и только потом скачиваешь.' },
  secK: { ro: 'Securitate', en: 'Security', ru: 'Безопасность' },
  secT: { ro: 'Mic, dar închis bine.', en: 'Small, but locked tight.', ru: 'Маленький, но закрыт наглухо.' },
  secS: { ro: 'Cloudify nu e o corporație. E un proiect mic, construit cu grijă — și fiecare strat de protecție e acolo cu un motiv.', en: 'Cloudify is not a corporation. It is a small project built with care — every layer of protection is there for a reason.', ru: 'Cloudify — не корпорация. Это маленький проект, сделанный с заботой — и каждый слой защиты здесь неспроста.' },
  cards: {
    ro: [['shield', 'Protejat', 'Fișierele tale nu sunt la vedere. Ajunge la ele doar cine are codul.'], ['file', 'Fără extensie la vedere', 'Nimeni nu vede ce tip de fișier e. Nici în listă, nici în căutare.'], ['lock', 'Link fără risc', 'Linkul și codul QR conțin doar ShareID-ul. Fără cont și fără PIN nu se descarcă nimic.'], ['key', 'PIN de 6 cifre', 'Codul se poate regenera oricând. Încercările repetate sunt blocate automat.'], ['clock', 'Se șterge singur', 'Orice fișier dispare automat după maxim 48 de ore. Dacă serverul stă nefolosit, intră în hibernare și fișierele pot dispărea mai devreme.'], ['users', 'Grupuri', 'Creează grupuri, invită utilizatorii și vorbiți în mesaje partajate.'], ['user', 'Conturi verificate', 'Insigna de verificare o dă un om, nu un algoritm. Abuzurile se blochează pe email și IP.']],
    en: [['shield', 'Protected', 'Your files are not in plain sight. Only whoever has the code reaches them.'], ['file', 'No visible extension', 'Nobody sees what kind of file it is. Not in lists, not in search.'], ['lock', 'Risk-free link', 'The link and QR code hold only the ShareID. No account, no PIN — no download.'], ['key', '6-digit PIN', 'The code can be regenerated anytime. Repeated attempts get blocked automatically.'], ['clock', 'Deletes itself', 'Every file disappears automatically after 48 hours at most. If the server idles, it hibernates and files may go sooner.'], ['users', 'Groups', 'Create groups, invite people and talk in shared messages.'], ['user', 'Verified accounts', 'The verification badge is given by a human, not an algorithm. Abuse gets blocked by email and IP.']],
    ru: [['shield', 'Под защитой', 'Твои файлы не на виду. До них доберётся только тот, у кого есть код.'], ['file', 'Без видимого расширения', 'Никто не видит тип файла. Ни в списках, ни в поиске.'], ['lock', 'Ссылка без риска', 'Ссылка и QR-код содержат только ShareID. Без аккаунта и PIN ничего не скачается.'], ['key', 'PIN из 6 цифр', 'Код можно перевыпустить в любой момент. Повторные попытки блокируются автоматически.'], ['clock', 'Удаляется сам', 'Любой файл исчезает максимум через 48 часов. Если сервер простаивает, он засыпает — файлы могут исчезнуть и раньше.'], ['users', 'Группы', 'Создавай группы, приглашай людей и общайтесь в общих сообщениях.'], ['user', 'Проверенные аккаунты', 'Значок проверки даёт человек, а не алгоритм. Нарушители блокируются по email и IP.']],
  },
  aboutK: { ro: 'Despre', en: 'About', ru: 'О проекте' },
  aboutT: { ro: 'Făcut de Roșca Victor.', en: 'Made by Roșca Victor.', ru: 'Сделано Виктором Рошкой.' },
  aboutL: {
    ro: 'Cloudify a fost creat de Roșca Victor — nu doar pentru el, ci pentru mai mulți oameni. E un proiect personal, ținut în viață de un singur om. Fără reclame, fără urmărire, fără vânzare de date. Doar un loc sigur unde îți lași fișierele și le dai mai departe cu un cod.',
    en: 'Cloudify was created by Roșca Victor — not just for himself, but for more people. It is a personal project, kept alive by a single person. No ads, no tracking, no selling of data. Just a safe place where you leave your files and pass them on with a code.',
    ru: 'Cloudify создал Виктор Рошка — не только для себя, а для многих людей. Это личный проект, который держит в живых один человек. Без рекламы, без слежки, без продажи данных. Просто безопасное место, где ты оставляешь файлы и передаёшь их дальше с кодом.',
  },
  readMore: { ro: 'Citește mai mult', en: 'Read more', ru: 'Читать дальше' },
  facts: { ro: [['0', 'reclame'], ['0', 'trackere'], ['9 + 6', 'cifre de cod'], ['1', 'om în spate']], en: [['0', 'ads'], ['0', 'trackers'], ['9 + 6', 'code digits'], ['1', 'person behind it']], ru: [['0', 'рекламы'], ['0', 'трекеров'], ['9 + 6', 'цифр кода'], ['1', 'человек за проектом']] },
  faqK: { ro: 'Întrebări', en: 'Questions', ru: 'Вопросы' },
  faqT: { ro: 'Ce vrei să știi.', en: 'What you want to know.', ru: 'Что ты хочешь узнать.' },
  faq: {
    ro: [['Trebuie să am cont ca să descarc?', 'Da. Contul durează câteva secunde (Google sau email) și ne ajută să oprim abuzurile. ShareID-ul tău rămâne în memorie cât te conectezi.'], ['Cine îmi poate vedea fișierele?', 'Doar cine are ShareID-ul și PIN-ul. Dacă alegi „direct”, fișierul apare în listă, dar fără extensie și fără link public.'], ['Ce se întâmplă dacă îmi scapă codul?', 'Intri la „Fișierele mele” și regenerezi PIN-ul. Codul vechi nu mai merge din acel moment.'], ['Cât timp rămân fișierele disponibile?', 'Cel mult 48 de ore, apoi se șterg automat (le poți șterge și mai devreme). Când serverul are trafic mic intră în hibernare, deci un fișier poate dispărea și mai repede.'], ['Pot încărca anonim?', 'Da. Numele tău nu apare public. Administratorii pot vedea cine a încărcat, doar pentru a opri abuzurile.'], ['Cât costă?', 'Nimic. E un proiect mic, susținut din pasiune.']],
    en: [['Do I need an account to download?', 'Yes. The account takes seconds (Google or email) and helps us stop abuse. Your ShareID stays in memory while you are signed in.'], ['Who can see my files?', 'Only whoever has the ShareID and the PIN. If you choose “direct”, the file shows up in lists, but without an extension or a public link.'], ['What if my code leaks?', 'Open “My files” and regenerate the PIN. The old code stops working from that moment.'], ['How long do files stay available?', 'At most 48 hours, then they delete themselves (you can delete them sooner). When the server has little traffic it hibernates, so a file may go even faster.'], ['Can I upload anonymously?', 'Yes. Your name is not shown publicly. Administrators can see who uploaded, only to stop abuse.'], ['How much does it cost?', 'Nothing. It is a small project run on passion.']],
    ru: [['Нужен ли аккаунт для скачивания?', 'Да. Аккаунт занимает секунды (Google или email) и помогает нам останавливать злоупотребления. Твой ShareID остаётся в памяти, пока ты в сети.'], ['Кто может видеть мои файлы?', 'Только тот, у кого есть ShareID и PIN. Если выберешь «напрямую», файл виден в списках, но без расширения и публичной ссылки.'], ['А если код утечёт?', 'Зайди в «Мои файлы» и перевыпусти PIN. Старый код перестаёт работать с этого момента.'], ['Сколько времени файлы доступны?', 'Максимум 48 часов, потом удаляются сами (можно и раньше). Когда трафика мало, сервер засыпает — файл может исчезнуть и быстрее.'], ['Можно загрузить анонимно?', 'Да. Твоё имя публично не показывается. Администраторы видят, кто загрузил, — только чтобы останавливать злоупотребления.'], ['Сколько это стоит?', 'Ничего. Это маленький проект на энтузиазме.']],
  },
  finalT: { ro: 'Gata să trimiți ceva în siguranță?', en: 'Ready to send something safely?', ru: 'Готов отправить что-то в безопасности?' },
  start: { ro: 'Începe acum', en: 'Start now', ru: 'Начать сейчас' },
  bandWords: { ro: ['ÎNCARCĂ', 'COD', 'DESCARCĂ', 'SIGUR', 'SIMPLU', 'FĂRĂ LINK', 'PROTEJAT'], en: ['UPLOAD', 'CODE', 'DOWNLOAD', 'SAFE', 'SIMPLE', 'NO LINKS', 'PROTECTED'], ru: ['ЗАГРУЖАЙ', 'КОД', 'СКАЧИВАЙ', 'БЕЗОПАСНО', 'ПРОСТО', 'БЕЗ ССЫЛОК', 'ЗАЩИЩЕНО'] },
  err9: { ro: 'ShareID-ul are 9 cifre.', en: 'The ShareID has 9 digits.', ru: 'В ShareID 9 цифр.' },
  errSignin: { ro: 'Conectează-te ca să continui.', en: 'Sign in to continue.', ru: 'Войди, чтобы продолжить.' },
};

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

function kin(text, i) {
  const line = ui.el('span', { class: 'line', style: `--i:${i}` });
  line.appendChild(ui.el('span', { text }));
  return line;
}

function hero(ctx) {
  const sec = ui.el('section', { class: 'hero', attrs: { 'data-testid': 'landing-hero' } });
  const grid = ui.el('div', { class: 'container hero-grid' });
  const left = ui.el('div', { class: 'hero-copy' });
  left.appendChild(ui.el('span', { class: 'eyebrow', text: tr(T.eyebrow) }));
  const h1 = ui.el('h1', { class: 'kin', attrs: { 'data-testid': 'landing-title' } });
  const words = tr(T.h1).replace(/\./g, '.|').split('|').filter(Boolean);
  words.slice(0, 3).forEach((w, i) => h1.appendChild(kin(w.trim(), i)));
  left.appendChild(h1);
  left.appendChild(ui.el('p', { class: 'lede', text: tr(T.lede) }));
  const cta = ui.el('div', { class: 'cta-row' });
  cta.appendChild(ui.el('button', { class: 'btn btn-primary btn-lg', attrs: { 'data-testid': 'hero-connect-button' }, onclick: () => ctx.navigate('#/connect') }, [ui.icon('user', { size: 18 }), document.createTextNode(tr(T.signin))]));
  cta.appendChild(ui.el('a', { class: 'btn btn-lg', attrs: { href: '#/explore', 'data-testid': 'hero-explore-link' } }, [ui.icon('search', { size: 18 }), document.createTextNode(tr(T.seeFiles))]));
  cta.appendChild(ui.el('a', { class: 'btn btn-lg', attrs: { href: 'download.html', 'data-testid': 'hero-download-link' } }, [ui.icon('download', { size: 18 }), document.createTextNode(tr(T.dlApp))]));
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
    ui.el('label', { text: tr(T.haveCode), attrs: { for: 'landing-code' } }),
    ui.el('input', { class: 'input mono sid-input', attrs: { id: 'landing-code', name: 'code', placeholder: tr(T.sidPh), maxlength: '11', autocomplete: 'off', inputmode: 'numeric', 'data-testid': 'landing-code-input' }, oninput: (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 9); e.target.value = d.replace(/(\d{3})(?=\d)/g, '$1 '); } }),
  ]));
  form.appendChild(ui.el('button', { class: 'btn btn-primary', type: 'submit', attrs: { 'data-testid': 'landing-code-submit' } }, [ui.icon('download', { size: 18 }), document.createTextNode(tr(T.go))]));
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
  c.appendChild(sectionHead(tr(T.howK), tr(T.howT), tr(T.howS)));
  const g = ui.el('div', { class: 'steps' });
  g.appendChild(step('1', tr(T.s1t), tr(T.s1d)));
  g.appendChild(step('2', tr(T.s2t), tr(T.s2d)));
  g.appendChild(step('3', tr(T.s3t), tr(T.s3d)));
  c.appendChild(g);
  sec.appendChild(c);
  return sec;
}

function security() {
  const sec = ui.el('section', { class: 'section', attrs: { id: 'securitate', 'data-testid': 'landing-security' } });
  const c = ui.el('div', { class: 'container' });
  c.appendChild(sectionHead(tr(T.secK), tr(T.secT), tr(T.secS)));
  const g = ui.el('div', { class: 'sec-grid' });
  tr(T.cards).forEach(([i, t, d]) => g.appendChild(secCard(i, t, d)));
  c.appendChild(g);
  sec.appendChild(c);
  return sec;
}

function smallProject(ctx) {
  const sec = ui.el('section', { class: 'section', attrs: { 'data-testid': 'landing-about' } });
  const c = ui.el('div', { class: 'container about-strip' });
  const left = ui.el('div', {});
  left.appendChild(ui.el('span', { class: 'eyebrow', text: tr(T.aboutK) }));
  left.appendChild(ui.el('h2', { text: tr(T.aboutT) }));
  left.appendChild(ui.el('p', { class: 'lede', text: tr(T.aboutL) }));
  left.appendChild(ui.el('a', { class: 'btn', attrs: { href: '#/despre', 'data-testid': 'landing-about-link' } }, [document.createTextNode(tr(T.readMore)), ui.icon('chevron', { size: 16 })]));
  const facts = ui.el('ul', { class: 'facts' });
  tr(T.facts).forEach(([n, l]) => {
    facts.appendChild(ui.el('li', {}, [ui.el('strong', { text: n }), ui.el('span', { text: l })]));
  });
  c.append(left, facts);
  sec.appendChild(c);
  return sec;
}

function faq() {
  const sec = ui.el('section', { class: 'section', attrs: { id: 'intrebari', 'data-testid': 'landing-faq' } });
  const c = ui.el('div', { class: 'container narrow' });
  c.appendChild(sectionHead(tr(T.faqK), tr(T.faqT)));
  const list = ui.el('div', { class: 'faq' });
  tr(T.faq).forEach(([q, a], i) => {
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
  c.appendChild(ui.el('h2', { text: tr(T.finalT) }));
  c.appendChild(ui.el('button', { class: 'btn btn-primary btn-lg', attrs: { 'data-testid': 'final-cta-button' }, onclick: () => ctx.navigate('#/connect') }, [ui.icon('upload', { size: 18 }), document.createTextNode(tr(T.start))]));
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
  const words = tr(T.bandWords);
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
    ui.toast(tr(T.err9), 'err');
    return;
  }
  input.classList.remove('err');
  ctx.setPendingCode({ share_id: sid, auto: true });
  if (ctx.user) ctx.navigate('#/code');
  else {
    ui.toast(tr(T.errSignin), 'info');
    ctx.navigate('#/connect');
  }
}
