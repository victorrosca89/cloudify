// notfound.js — pagină 404 cu explicație clară și acțiuni utile.
import * as ui from '../ui.js';
import { tr } from '../i18n.js';

export const NOT_FOUND_IMG = 'https://customer-assets-v7afamib.emergentagent.net/job_b7e8aae4-198e-456c-a65f-e94f8dfe4a5e/artifacts/427dfe8c3933a1be_404.png';

const T = {
  eyebrow: { ro: 'Eroare 404', en: 'Error 404', ru: 'Ошибка 404' },
  h1: { ro: 'Ai ajuns pe un nor gol.', en: 'You landed on an empty cloud.', ru: 'Ты попал на пустое облако.' },
  lede: {
    ro: 'Pagina pe care o cauți nu mai e aici. Poate linkul e greșit, fișierul a expirat sau pagina nu a existat niciodată. Hai înapoi pe teren sigur.',
    en: "The page you're looking for isn't here. Maybe the link is wrong, the file expired, or the page never existed. Back to safe ground.",
    ru: 'Страницы, которую ты ищешь, здесь нет. Возможно, ссылка неверная, файл истёк или её никогда не было. Вернёмся на безопасную землю.',
  },
  home: { ro: 'Înapoi acasă', en: 'Back home', ru: 'Домой' },
  code: { ro: 'Descarcă cu cod', en: 'Download with code', ru: 'Скачать по коду' },
  apps: { ro: 'Aplicații', en: 'Apps', ru: 'Приложения' },
};

export async function render(ctx) {
  const pre = ctx && ctx.isAdminPage ? '../' : '';
  const root = ui.el('section', { class: 'nf2', attrs: { 'data-testid': 'not-found-page' } });

  const stage = ui.el('div', { class: 'nf2-stage' });
  const img = ui.el('img', { class: 'nf2-img', attrs: { src: NOT_FOUND_IMG, alt: '404 — astronaut pierdut printre nori', decoding: 'async', 'data-testid': 'not-found-image' } });
  stage.append(img);
  root.appendChild(stage);

  const c = ui.el('div', { class: 'container nf-copy' });
  const explanation = ui.el('div', { class: 'nf2-explanation' }, [
    ui.el('span', { class: 'nf2-eyebrow', text: 'EROARE 404' }),
    ui.el('h1', { text: 'Pagina pe care o cauți nu a fost găsită.' }),
    ui.el('p', { text: 'Adresa accesată nu duce la o pagină disponibilă în Cloudify. Este posibil ca linkul să fie incomplet sau scris greșit, pagina să fi fost mutată ori fișierul distribuit să fi expirat. Verifică adresa sau folosește una dintre opțiunile de mai jos pentru a continua.' }),
  ]);
  c.appendChild(explanation);

  const cards = ui.el('div', { class: 'nf2-cards' });
  const mk = (href, ic, label, testid, primary) => ui.el('a', { class: 'plaque nf2-card' + (primary ? ' nf2-primary' : ''), attrs: { href: pre + href, 'data-testid': testid } }, [ui.icon(ic, { class: 'ico' }), ui.el('h3', { text: label }), ui.el('span', { class: 'nf2-go' }, [document.createTextNode(ui.iconHtml('arrow') ? '' : ''), ui.icon('arrow', { size: 18 })])]);
  cards.append(
    mk('#/', 'cloud', tr(T.home), 'not-found-home', true),
    mk('#/code', 'hash', tr(T.code), 'not-found-code', false),
    mk('download.html', 'download', tr(T.apps), 'not-found-download', false),
  );
  c.appendChild(cards);
  root.appendChild(c);

  return root;
}
