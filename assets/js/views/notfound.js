// notfound.js — pagina 404, refăcută: cifre uriașe populate treaptă, astronaut care plutește (cu parallax la mouse)
// și carduri-CTA. Imaginea stă liberă pe pagină, fără chenar.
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
  root.append(ui.el('i', { class: 'wait-blob b1' }), ui.el('i', { class: 'wait-blob b2' }));

  const stage = ui.el('div', { class: 'nf2-stage' });
  const digits = ui.el('div', { class: 'nf2-digits', attrs: { 'aria-hidden': 'true' } });
  '404'.split('').forEach((d, i) => digits.appendChild(ui.el('span', { class: 'nf2-digit', style: `--i:${i}`, text: d })));
  const img = ui.el('img', { class: 'nf2-img', attrs: { src: NOT_FOUND_IMG, alt: '404 — astronaut pierdut printre nori', decoding: 'async', 'data-testid': 'not-found-image' } });
  stage.append(digits, img);
  root.appendChild(stage);

  const c = ui.el('div', { class: 'container nf-copy' });
  c.appendChild(ui.el('span', { class: 'eyebrow', text: tr(T.eyebrow) }));
  c.appendChild(ui.el('h1', { text: tr(T.h1) }));
  c.appendChild(ui.el('p', { class: 'lede', text: tr(T.lede) }));

  const cards = ui.el('div', { class: 'nf2-cards' });
  const mk = (href, ic, label, testid, primary) => ui.el('a', { class: 'plaque nf2-card' + (primary ? ' nf2-primary' : ''), attrs: { href: pre + href, 'data-testid': testid } }, [ui.icon(ic, { class: 'ico' }), ui.el('h3', { text: label }), ui.el('span', { class: 'nf2-go' }, [document.createTextNode(ui.iconHtml('arrow') ? '' : ''), ui.icon('arrow', { size: 18 })])]);
  cards.append(
    mk('#/', 'cloud', tr(T.home), 'not-found-home', true),
    mk('#/code', 'hash', tr(T.code), 'not-found-code', false),
    mk('download.html', 'download', tr(T.apps), 'not-found-download', false),
  );
  c.appendChild(cards);
  root.appendChild(c);

  // parallax ușor la mouse (doar desktop, fără prefers-reduced-motion)
  if (window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let raf = null;
    const onMove = (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        if (!img.isConnected) { window.removeEventListener('mousemove', onMove); return; }
        const dx = (e.clientX / window.innerWidth - 0.5) * 18;
        const dy = (e.clientY / window.innerHeight - 0.5) * 12;
        img.style.setProperty('--px', dx.toFixed(1) + 'px');
        img.style.setProperty('--py', dy.toFixed(1) + 'px');
      });
    };
    window.addEventListener('mousemove', onMove);
  }
  return root;
}
