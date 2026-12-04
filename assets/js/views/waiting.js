// waiting.js — pagina de așteptare (până la lansare). Același design Cloudify: cream, ink, portocaliu, borduri groase.
// Cronometrul „sare” bengos la fiecare secundă (animație elastică pe fiecare cifră).
import * as ui from '../ui.js';
import * as L from '../launch.js';
import { tr, getLang } from '../i18n.js';

// Pagina de lansare folosește un offset fix UTC+2, independent de fusul dispozitivului.
const UTC2 = 'Etc/GMT-2';
const localeTag = () => ({ ro: 'ro-RO', en: 'en-GB', ru: 'ru-RU' }[getLang()] || 'ro-RO');
const dateLong = (ts) => new Intl.DateTimeFormat(localeTag(), { timeZone: UTC2, day: 'numeric', month: 'long', year: 'numeric' }).format(ts);
const dateShort = (ts) => new Intl.DateTimeFormat(localeTag(), { timeZone: UTC2, day: 'numeric', month: 'short' }).format(ts);
const timeHM = (ts) => new Intl.DateTimeFormat(localeTag(), { timeZone: UTC2, hour: '2-digit', minute: '2-digit', hour12: false }).format(ts);

const T = {
  eyebrow: { ro: 'Lansare publică', en: 'Public launch', ru: 'Публичный запуск' },
  t1: { ro: 'Aproape gata.', en: 'Almost there.', ru: 'Почти готово.' },
  t2: { ro: 'Mai ai puțin de așteptat.', en: 'Not long to go now.', ru: 'Осталось совсем немного.' },
  lede: {
    ro: (d) => `Cloudify se deschide pentru toată lumea pe ${d}.`,
    en: (d) => `Cloudify opens for everyone on ${d}.`,
    ru: (d) => `Cloudify открывается для всех ${d}.`,
  },
  availableIn: { ro: 'Disponibil în…', en: 'Available in…', ru: 'Будет доступно через…' },
  adminLogin: { ro: 'Acces administratori', en: 'Admin access', ru: 'Доступ админам' },
  appsFrom: { ro: (d) => `Aplicații · din ${d}`, en: (d) => `Apps · from ${d}`, ru: (d) => `Приложения · с ${d}` },
  labels: { ro: ['zile', 'ore', 'minute', 'secunde'], en: ['days', 'hours', 'minutes', 'seconds'], ru: ['дни', 'часы', 'минуты', 'секунды'] },
  foot: { ro: 'UTC+2. Se actualizează automat.', en: 'UTC+2. Updates automatically.', ru: 'UTC+2. Обновляется автоматически.' },
  live: { ro: 'Am lansat! Se deschide aplicația…', en: "We're live! Opening the app…", ru: 'Мы запустились! Открываем приложение…' },
  deniedTitle: { ro: 'Contul tău e în așteptare.', en: 'Your account is on hold.', ru: 'Твой аккаунт в ожидании.' },
  deniedText: { ro: (d) => `Aplicația se deschide pentru toți pe ${d}. Te așteptăm!`, en: (d) => `The app opens for everyone on ${d}. See you there!`, ru: (d) => `Приложение откроется для всех ${d}. Ждём тебя!` },
  cal: { ro: 'Calendar', en: 'Timeline', ru: 'Календарь' },
  calT: { ro: 'Ce urmează.', en: "What's next.", ru: 'Что дальше.' },
  calSub: { ro: 'Trei pași, în ordine. Fiecare se întâmplă automat la ora anunțată.', en: 'Three steps, in order. Each happens by itself at the announced time.', ru: 'Три шага по порядку. Каждый случается сам в объявленное время.' },
  s1when: { ro: 'Acum', en: 'Now', ru: 'Сейчас' },
  s1t: { ro: 'Pregătiri finale', en: 'Final touches', ru: 'Финальные штрихи' },
  s1d: { ro: 'Lucrăm la ultimele detalii înainte de deschiderea completă.', en: 'We are polishing the last details before the full opening.', ru: 'Доделываем последние детали перед полным открытием.' },
  s2t: { ro: 'Lansare publică', en: 'Public launch', ru: 'Публичный запуск' },
  s2d: { ro: 'Cronometrul ajunge la zero și aplicația se deschide pentru toți.', en: 'The countdown hits zero and the app opens for everyone.', ru: 'Таймер достигает нуля, и приложение открывается для всех.' },
  s3t: { ro: 'Aplicațiile', en: 'The apps', ru: 'Приложения' },
  s3d: { ro: 'Android (.apk), aplicația web (PWA) și Windows (.exe) devin disponibile pentru descărcare.', en: 'Android (.apk), the web app (PWA) and Windows (.exe) become available for download.', ru: 'Android (.apk), веб-версия (PWA) и Windows (.exe) станут доступны для скачивания.' },
  short: { ro: 'Pe scurt', en: 'In short', ru: 'Коротко' },
  shortT: { ro: 'Ce te așteaptă.', en: 'What awaits you.', ru: 'Что тебя ждёт.' },
  k1t: { ro: 'Cod + PIN', en: 'Code + PIN', ru: 'Код + PIN' },
  k1d: { ro: 'Primești un ShareID și, separat, un PIN. Doar cine le are ajunge la fișier.', en: 'You get a ShareID and, separately, a PIN. Only those who have both reach the file.', ru: 'Ты получаешь ShareID и отдельно PIN. Файл доступен только тому, у кого есть оба.' },
  k2t: { ro: 'Protejat', en: 'Protected', ru: 'Под защитой' },
  k2d: { ro: 'Fișierele sunt criptate la repaus, iar încercările repetate sunt limitate.', en: 'Files are encrypted at rest, and repeated attempts are rate-limited.', ru: 'Файлы шифруются при хранении, а повторные попытки ограничены.' },
  k3t: { ro: 'Expiră singur', en: 'Expires by itself', ru: 'Удаляется сам' },
  k3d: { ro: 'Orice fișier se șterge automat după cel mult 48 de ore.', en: 'Every file deletes itself after at most 48 hours.', ru: 'Любой файл сам удаляется максимум через 48 часов.' },
  k4t: { ro: 'Grupuri', en: 'Groups', ru: 'Группы' },
  k4d: { ro: 'Creează un grup, numește-l, invită utilizatorii și vorbiți în mesaje partajate.', en: 'Create a group, name it, invite people and talk in shared messages.', ru: 'Создай группу, назови её, пригласи людей и общайся в общих сообщениях.' },
};

const TILES = [['d', 0], ['h', 1], ['m', 2], ['s', 3]];

export async function render(ctx) {
  const root = ui.el('div', { class: 'wait', attrs: { 'data-testid': 'waiting-page' } });
  root.append(ui.el('i', { class: 'wait-blob b1' }), ui.el('i', { class: 'wait-blob b2' }));
  root.appendChild(hero(ctx));
  root.appendChild(band());
  root.appendChild(timeline());
  root.appendChild(teasers());
  return root;
}

function kin(text, i, cls = '') {
  const line = ui.el('span', { class: 'line ' + cls, style: `--i:${i}` });
  line.appendChild(ui.el('span', { text }));
  return line;
}

function hero(ctx) {
  const sec = ui.el('section', { class: 'hero wait-hero' });
  const grid = ui.el('div', { class: 'container hero-grid' });

  const left = ui.el('div', { class: 'hero-copy' });
  left.appendChild(ui.el('span', { class: 'eyebrow wait-eyebrow' }, [ui.el('i', { class: 'wait-pulse' }), document.createTextNode(tr(T.eyebrow))]));
  const h1 = ui.el('h1', { class: 'kin', attrs: { 'data-testid': 'waiting-title' } });
  h1.appendChild(kin(tr(T.t1), 0));
  h1.appendChild(kin(tr(T.t2), 1, 'wait-mark'));
  left.appendChild(h1);
  left.appendChild(ui.el('p', { class: 'lede', attrs: { 'data-testid': 'waiting-lede' }, text: tr(T.lede, dateLong(L.LAUNCH_AT)) }));

  const cta = ui.el('div', { class: 'cta-row' });
  cta.appendChild(ui.el('button', { class: 'btn btn-primary btn-lg', type: 'button', attrs: { 'data-testid': 'waiting-admin-login' }, onclick: () => ctx.navigate('#/connect') }, [ui.icon('shield', { size: 18 }), document.createTextNode(tr(T.adminLogin))]));
  cta.appendChild(ui.el('a', { class: 'btn btn-lg', attrs: { href: ctx.downloadUrl, 'data-testid': 'waiting-download-link' } }, [ui.icon('download', { size: 18 }), document.createTextNode(tr(T.appsFrom, dateShort(L.DOWNLOADS_AT)))]));
  left.appendChild(cta);

  if (ctx.prelaunchDenied) {
    left.appendChild(ui.el('div', { class: 'wait-note', attrs: { 'data-testid': 'waiting-denied', role: 'alert' } }, [
      ui.icon('lock', { size: 20 }),
      ui.el('div', {}, [
        ui.el('b', { text: tr(T.deniedTitle) }),
        ui.el('p', { class: 'muted', text: tr(T.deniedText, dateLong(L.LAUNCH_AT)) }),
        ui.el('button', { class: 'btn btn-sm', type: 'button', attrs: { 'data-testid': 'waiting-signout' }, onclick: () => ctx.signOut() }, [ui.icon('logout', { size: 16 }), document.createTextNode(tr({ ro: 'Deconectare', en: 'Sign out', ru: 'Выйти' }))]),
      ]),
    ]));
  }

  grid.append(left, counter());
  sec.appendChild(grid);
  return sec;
}

function counter() {
  const card = ui.el('div', { class: 'card wait-card', attrs: { 'data-testid': 'launch-countdown', role: 'timer', 'aria-live': 'off' } });
  card.appendChild(ui.el('div', { class: 'wait-card-top' }, [
    ui.el('span', { class: 'eyebrow wait-available-label', text: tr(T.availableIn) }),
    ui.el('span', { class: 'wait-chip', text: `${dateLong(L.LAUNCH_AT)}, ${timeHM(L.LAUNCH_AT)}` }),
  ]));
  const row = ui.el('div', { class: 'cd-row' });
  const nums = {};
  const labels = tr(T.labels);
  TILES.forEach(([k, i]) => {
    const n = ui.el('b', { class: 'cd-num', text: '00', attrs: { 'data-testid': 'countdown-' + k } });
    nums[k] = n;
    row.appendChild(ui.el('div', { class: 'cd-tile' + (k === 's' ? ' sec' : '') }, [n, ui.el('span', { class: 'cd-lbl', text: labels[i] })]));
  });
  card.appendChild(row);
  const foot = ui.el('p', { class: 'wait-card-foot muted', text: tr(T.foot) });
  card.appendChild(foot);

  const last = {};
  const off = L.onTick((s) => {
    if (!card.isConnected && last.seen) { off(); return; }
    last.seen = true;
    if (s.live) { foot.textContent = tr(T.live); foot.classList.add('go'); }
    TILES.forEach(([k]) => {
      const v = k === 'd' ? String(s.launch.d).padStart(2, '0') : L.pad(s.launch[k]);
      if (nums[k].textContent !== v) {
        nums[k].textContent = v;
        // sare bengos: atât cifra, cât și plăcuța ei
        [nums[k], nums[k].parentElement].forEach(n => { n.classList.remove('boing'); void n.offsetWidth; n.classList.add('boing'); });
      }
      last[k] = v;
    });
  });
  return card;
}

function band() {
  const items = [
    tr({ ro: 'În curând', en: 'Coming soon', ru: 'Скоро' }),
    tr({ ro: 'Încarci', en: 'Upload', ru: 'Загружаешь' }),
    tr({ ro: 'Primești un cod', en: 'Get a code', ru: 'Получаешь код' }),
    tr({ ro: 'Trimiți în siguranță', en: 'Share safely', ru: 'Делишься безопасно' }),
    tr({ ro: (d) => 'Lansare ' + d, en: (d) => 'Launch ' + d, ru: (d) => 'Запуск ' + d }, dateShort(L.LAUNCH_AT)),
    tr({ ro: (d) => 'Aplicații din ' + d, en: (d) => 'Apps from ' + d, ru: (d) => 'Приложения с ' + d }, dateShort(L.DOWNLOADS_AT)),
  ];
  const run = () => items.map((t) => ui.el('span', { text: t }));
  return ui.el('div', { class: 'band', attrs: { 'aria-hidden': 'true' } }, [ui.el('div', { class: 'track-band' }, [...run(), ...run(), ...run(), ...run()])]);
}

function timeline() {
  const sec = ui.el('section', { class: 'section' });
  const c = ui.el('div', { class: 'container' });
  c.appendChild(ui.el('div', { class: 'sec-head' }, [
    ui.el('span', { class: 'eyebrow', text: tr(T.cal) }),
    ui.el('h2', { text: tr(T.calT) }),
    ui.el('p', { class: 'muted', text: tr(T.calSub) }),
  ]));
  const g = ui.el('div', { class: 'steps' });
  const step = (n, when, title, text, on) => ui.el('div', { class: 'step wait-step' + (on ? ' now' : '') }, [
    ui.el('div', { class: 'num', text: n }),
    ui.el('span', { class: 'eyebrow', text: when }),
    ui.el('h3', { text: title }),
    ui.el('p', { class: 'muted', text }),
  ]);
  g.append(
    step('1', tr(T.s1when), tr(T.s1t), tr(T.s1d), true),
    step('2', `${dateShort(L.LAUNCH_AT)}, ${timeHM(L.LAUNCH_AT)}`, tr(T.s2t), tr(T.s2d), false),
    step('3', `${tr({ ro: 'din', en: 'from', ru: 'с' })} ${dateShort(L.DOWNLOADS_AT)}`, tr(T.s3t), tr(T.s3d), false),
  );
  c.appendChild(g);
  sec.appendChild(c);
  return sec;
}

function teasers() {
  const sec = ui.el('section', { class: 'section wait-tease' });
  const c = ui.el('div', { class: 'container' });
  c.appendChild(ui.el('div', { class: 'sec-head' }, [
    ui.el('span', { class: 'eyebrow', text: tr(T.short) }),
    ui.el('h2', { text: tr(T.shortT) }),
  ]));
  const g = ui.el('div', { class: 'steps tease-4' });
  const card = (ic, t, d) => ui.el('div', { class: 'plaque' }, [ui.icon(ic, { class: 'ico' }), ui.el('h3', { text: t }), ui.el('p', { class: 'muted', text: d })]);
  g.append(
    card('key', tr(T.k1t), tr(T.k1d)),
    card('lock', tr(T.k2t), tr(T.k2d)),
    card('clock', tr(T.k3t), tr(T.k3d)),
    card('users', tr(T.k4t), tr(T.k4d)),
  );
  c.appendChild(g);
  sec.appendChild(c);
  return sec;
}
