// about.js — pagina „Despre”.
import * as ui from '../ui.js';

export async function render(ctx) {
  const root = ui.el('section', { class: 'section', attrs: { 'data-testid': 'about-page' } });
  const c = ui.el('div', { class: 'container narrow about-page' });
  c.appendChild(ui.el('span', { class: 'eyebrow', text: 'Despre Cloudify' }));
  c.appendChild(ui.el('h1', { text: 'Un proiect mic. Construit să țină.' }));
  c.appendChild(ui.el('p', { class: 'lede', text: 'Cloudify a pornit dintr-o nevoie simplă: să trimiți un fișier cuiva fără ca el să ajungă pe internet la vedere. Fără linkuri care circulă, fără platforme care îți citesc datele.' }));

  [
    ['Cine e în spate', 'Cloudify a fost creat de Roșca Victor, care îl scrie, îl întreține și îl păzește. L-a făcut nu doar pentru el, ci pentru mai mulți oameni. Nu există echipă de vânzări, nu există investitori, nu există planuri de „monetizare”.'],
    ['Cum trimiți un fișier', 'Încarci fișierul și primești un ShareID de 9 cifre, un PIN de 6 cifre (separat) și un cod QR. Cel care îl primește pune ShareID-ul (sau scanează QR-ul), apoi PIN-ul, vede cine a trimis fișierul și abia apoi îl descarcă.'],
    ['Cum e protejat', 'Ai nevoie de cont ca să descarci. Încercările repetate sunt limitate, iar conturile și IP-urile abuzive sunt blocate. Descărcarea pornește printr-un bilet care expiră în câteva secunde.'],
    ['Cât rămân fișierele', 'Cel mult 48 de ore, apoi se șterg automat. Când traficul e mic, serverul intră în hibernare, iar fișierele pot dispărea și mai devreme.'],
    ['Ce nu facem', 'Nu afișăm reclame. Nu folosim trackere. Nu vindem și nu analizăm datele tale. Nu arătăm extensia fișierelor nimănui.'],
  ].forEach(([t, d]) => {
    const b = ui.el('div', { class: 'about-block' });
    b.appendChild(ui.el('h3', { text: t }));
    b.appendChild(ui.el('p', { class: 'muted', text: d }));
    c.appendChild(b);
  });

  const cta = ui.el('div', { class: 'cta-row' });
  cta.appendChild(ui.el('a', { class: 'btn btn-primary btn-lg', attrs: { href: ctx.user ? '#/upload' : '#/connect', 'data-testid': 'about-cta' } }, [ui.icon('upload', { size: 18 }), document.createTextNode(ctx.user ? 'Încarcă un fișier' : 'Conectează-te')]));
  cta.appendChild(ui.el('a', { class: 'btn btn-lg', attrs: { href: '#/code', 'data-testid': 'about-code-link' } }, [ui.icon('hash', { size: 18 }), document.createTextNode('Am un cod')]));
  c.appendChild(cta);
  root.appendChild(c);
  return root;
}
