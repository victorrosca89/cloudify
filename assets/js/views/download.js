// download.js — pagina „Descarcă aplicația”. Aceeași înfățișare ca restul Cloudify (antet + subsol din main.js).
import * as ui from '../ui.js';
import * as L from '../launch.js';
import { tr, dateLong, dateShort } from '../i18n.js';

const T = {
  openNow: { ro: 'Disponibil acum', en: 'Available now', ru: 'Доступно сейчас' },
  openFrom: { ro: (d) => `Disponibil din ${d}`, en: (d) => `Available from ${d}`, ru: (d) => `Доступно с ${d}` },
  titleOpen: { ro: 'Descarcă Cloudify.', en: 'Download Cloudify.', ru: 'Скачай Cloudify.' },
  titleSoon: { ro: (d) => `Aplicațiile vin pe ${d}.`, en: (d) => `The apps arrive on ${d}.`, ru: (d) => `Приложения появятся ${d}.` },
  ledeOpen: { ro: 'Alege varianta potrivită pentru dispozitivul tău.', en: 'Pick the version that fits your device.', ru: 'Выбери вариант для своего устройства.' },
  ledeSoon: {
    ro: (d) => `Aplicațiile Cloudify pentru Android, Windows și varianta web vor fi disponibile pentru descărcare din ${d}. Revino atunci — butoanele se activează singure.`,
    en: (d) => `The Cloudify apps for Android, Windows and the web version become available for download from ${d}. Come back then — the buttons switch on by themselves.`,
    ru: (d) => `Приложения Cloudify для Android, Windows и веб-версия станут доступны для скачивания с ${d}. Возвращайся тогда — кнопки включатся сами.`,
  },
  foot: { ro: 'Descărcările devin active automat, la data anunțată.', en: 'Downloads switch on automatically, at the announced time.', ru: 'Скачивание включится автоматически в объявленное время.' },
  soon: { ro: 'Link în curând', en: 'Link coming soon', ru: 'Ссылка скоро' },
  from: { ro: (d) => `Din ${d}`, en: (d) => `From ${d}`, ru: (d) => `С ${d}` },
  mini: { ro: ['zile', 'ore', 'min', 'sec'], en: ['days', 'hours', 'min', 'sec'], ru: ['дни', 'часы', 'мин', 'сек'] },
  // carduri
  android: { ro: 'Aplicația pentru telefon și tabletă. Instalezi fișierul .apk și te conectezi cu contul tău.', en: 'The app for phone and tablet. Install the .apk and sign in with your account.', ru: 'Приложение для телефона и планшета. Установи .apk и войди со своим аккаунтом.' },
  web: { ro: 'Se instalează direct din browser, fără magazin de aplicații. Funcționează pe telefon, tabletă și calculator.', en: 'Installs straight from the browser, no app store needed. Works on phone, tablet and desktop.', ru: 'Устанавливается прямо из браузера, без магазина приложений. Работает на телефоне, планшете и компьютере.' },
  windows: { ro: 'Programul pentru calculator. Rulezi instalatorul .exe și gata.', en: 'The desktop program. Run the .exe installer and you are done.', ru: 'Программа для компьютера. Запусти установщик .exe — и готово.' },
};

// href: adresa fișierului/aplicației. Se completează înainte de lansare; până atunci, butonul rămâne blocat.
const APPS = [
  { id: 'android', icon: 'phone', name: 'Android', ext: '.apk', req: 'Android 11 +', text: () => tr(T.android), href: '', label: { ro: 'Descarcă .apk', en: 'Download .apk', ru: 'Скачать .apk' } },
  { id: 'web', icon: 'globe', name: { ro: 'Aplicație web', en: 'Web app', ru: 'Веб-версия' }, ext: 'PWA', req: '—', text: () => tr(T.web), href: './', label: { ro: 'Deschide aplicația', en: 'Open the app', ru: 'Открыть приложение' } },
  { id: 'windows', icon: 'monitor', name: 'Windows', ext: '.exe', req: 'Windows 8.1 +', text: () => tr(T.windows), href: '', label: { ro: 'Descarcă .exe', en: 'Download .exe', ru: 'Скачать .exe' } },
];

export async function render() {
  const root = ui.el('div', { class: 'dl', attrs: { 'data-testid': 'download-page' } });
  root.append(ui.el('i', { class: 'wait-blob b1' }), ui.el('i', { class: 'wait-blob b2' }));

  const head = ui.el('section', { class: 'hero dl-hero' });
  const c = ui.el('div', { class: 'container' });
  const copy = ui.el('div', { class: 'hero-copy' });
  const status = ui.el('span', { class: 'eyebrow wait-eyebrow', attrs: { 'data-testid': 'download-status' } });
  const h1 = ui.el('h1', { class: 'kin', attrs: { 'data-testid': 'download-title' } });
  const lede = ui.el('p', { class: 'lede' });
  const mini = ui.el('div', { class: 'dl-mini', attrs: { 'data-testid': 'download-countdown', role: 'timer' } });
  copy.append(status, h1, lede, mini);
  c.appendChild(copy);
  head.appendChild(c);
  root.appendChild(head);

  const sec = ui.el('section', { class: 'section dl-list' });
  const gc = ui.el('div', { class: 'container' });
  const grid = ui.el('div', { class: 'steps dl-grid' });
  const cards = APPS.map((a) => card(a));
  cards.forEach((x) => grid.appendChild(x.node));
  gc.appendChild(grid);
  gc.appendChild(ui.el('p', { class: 'muted dl-foot', text: tr(T.foot) }));
  sec.appendChild(gc);
  root.appendChild(sec);

  let seen = false, lastOpen = null, lastSecond = -1;
  const off = L.onTick((s) => {
    if (seen && !root.isConnected) { off(); return; }
    seen = true;
    const open = s.open;
    // Textele și cardurile se actualizează doar la schimbarea stării, nu la fiecare cadru al ceasului.
    if (open !== lastOpen) {
      lastOpen = open;
      status.replaceChildren(ui.el('i', { class: 'wait-pulse' }), document.createTextNode(open ? tr(T.openNow) : tr(T.openFrom, dateShort(L.DOWNLOADS_AT))));
      h1.replaceChildren(kinText(open ? tr(T.titleOpen) : tr(T.titleSoon, dateShort(L.DOWNLOADS_AT)), 0));
      lede.textContent = open ? tr(T.ledeOpen) : tr(T.ledeSoon, dateLong(L.DOWNLOADS_AT));
      mini.style.display = open ? 'none' : '';
      cards.forEach((x) => x.sync(open));
    }
    if (!open && s.downloads.s !== lastSecond) {
      lastSecond = s.downloads.s;
      const labels = tr(T.mini);
      mini.replaceChildren(...['d', 'h', 'm', 's'].map((k, i) => ui.el('span', { class: 'dl-mini-t' + (k === 's' ? ' sec' : '') }, [ui.el('b', { text: L.pad(s.downloads[k]) }), ui.el('small', { text: labels[i] })])));
    }
  });
  return root;
}

function kinText(text, i) {
  const line = ui.el('span', { class: 'line', style: `--i:${i}` });
  line.appendChild(ui.el('span', { text }));
  return line;
}

function card(a) {
  const badge = ui.el('span', { class: 'dl-badge', attrs: { 'data-testid': 'download-badge-' + a.id } });
  const btn = ui.el('a', { class: 'btn btn-primary btn-block', attrs: { 'data-testid': 'download-' + a.id + '-button' } });
  const name = typeof a.name === 'string' ? a.name : tr(a.name);
  const node = ui.el('div', { class: 'step dl-card', attrs: { 'data-testid': 'download-card-' + a.id } }, [
    ui.el('div', { class: 'dl-ico' }, [ui.icon(a.icon, { size: 30 })]),
    ui.el('div', { class: 'dl-name' }, [ui.el('h3', { text: name }), ui.el('code', { class: 'kbd', text: a.ext })]),
    badge,
    ui.el('p', { class: 'muted', text: a.text() }),
    ui.el('div', { class: 'dl-req' }, [ui.icon('check', { size: 16 }), document.createTextNode(a.req)]),
    btn,
  ]);
  function sync(open) {
    badge.textContent = open ? tr(T.openNow) : tr(T.openFrom, dateShort(L.DOWNLOADS_AT));
    badge.classList.toggle('on', open);
    const live = open && a.href;
    const lbl = typeof a.label === 'string' ? a.label : tr(a.label);
    btn.replaceChildren(ui.icon(live ? 'download' : 'clock', { size: 18 }), document.createTextNode(open ? (a.href ? lbl : tr(T.soon)) : tr(T.from, dateShort(L.DOWNLOADS_AT))));
    if (live) {
      btn.setAttribute('href', a.href); btn.removeAttribute('aria-disabled'); btn.classList.remove('off');
      if (a.id !== 'web') btn.setAttribute('download', '');
    } else {
      btn.removeAttribute('href'); btn.removeAttribute('download'); btn.setAttribute('aria-disabled', 'true'); btn.classList.add('off');
    }
  }
  return { node, sync };
}
