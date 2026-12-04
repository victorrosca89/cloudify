// about.js — pagina „Despre”.
import * as ui from '../ui.js';
import { tr } from '../i18n.js';

const T = {
  eyebrow: { ro: 'Despre Cloudify', en: 'About Cloudify', ru: 'О Cloudify' },
  h1: { ro: 'Un proiect mic. Construit să țină.', en: 'A small project. Built to last.', ru: 'Маленький проект. Сделан надолго.' },
  lede: {
    ro: 'Cloudify a pornit dintr-o nevoie simplă: să trimiți un fișier cuiva fără ca el să ajungă pe internet la vedere. Fără linkuri care circulă, fără platforme care îți citesc datele.',
    en: 'Cloudify started from a simple need: to send someone a file without it ending up in plain sight on the internet. No circulating links, no platforms reading your data.',
    ru: 'Cloudify начался с простой потребности: отправить человеку файл так, чтобы он не оказался на виду в интернете. Без гуляющих ссылок, без платформ, читающих твои данные.',
  },
  blocks: {
    ro: [['Cine e în spate', 'Cloudify a fost creat de Roșca Victor, care îl scrie, îl întreține și îl păzește. L-a făcut nu doar pentru el, ci pentru mai mulți oameni. Nu există echipă de vânzări, nu există investitori, nu există planuri de „monetizare”.'], ['Cum trimiți un fișier', 'Încarci fișierul și primești un ShareID de 9 cifre, un PIN de 6 cifre (separat) și un cod QR. Cel care îl primește pune ShareID-ul (sau scanează QR-ul), apoi PIN-ul, vede cine a trimis fișierul și abia apoi îl descarcă.'], ['Cum e protejat', 'Ai nevoie de cont ca să descarci. Încercările repetate sunt limitate, iar conturile și IP-urile abuzive sunt blocate. Descărcarea pornește printr-un bilet care expiră în câteva secunde.'], ['Cât rămân fișierele', 'Cel mult 48 de ore, apoi se șterg automat. Când traficul e mic, serverul intră în hibernare, iar fișierele pot dispărea și mai devreme.'], ['Ce nu facem', 'Nu afișăm reclame. Nu folosim trackere. Nu vindem și nu analizăm datele tale. Nu arătăm extensia fișierelor nimănui.']],
    en: [['Who is behind it', 'Cloudify was created by Roșca Victor, who writes, maintains and guards it. He made it not just for himself, but for more people. No sales team, no investors, no “monetization” plans.'], ['How you send a file', 'You upload the file and get a 9-digit ShareID, a 6-digit PIN (separately) and a QR code. The receiver enters the ShareID (or scans the QR), then the PIN, sees who sent the file, and only then downloads it.'], ['How it is protected', 'You need an account to download. Repeated attempts are rate-limited, and abusive accounts and IPs get blocked. The download starts through a ticket that expires in seconds.'], ['How long files stay', 'At most 48 hours, then they delete themselves. When traffic is low, the server hibernates, so files can disappear even sooner.'], ['What we do not do', 'We show no ads. We use no trackers. We do not sell or analyze your data. We never show anyone the file extension.']],
    ru: [['Кто за ним стоит', 'Cloudify создал Виктор Рошка — он его пишет, поддерживает и охраняет. Он сделал его не только для себя, а для многих людей. Нет отдела продаж, нет инвесторов, нет планов «монетизации».'], ['Как отправить файл', 'Загружаешь файл и получаешь ShareID из 9 цифр, PIN из 6 цифр (отдельно) и QR-код. Получатель вводит ShareID (или сканирует QR), затем PIN, видит отправителя — и только потом скачивает.'], ['Как он защищён', 'Для скачивания нужен аккаунт. Повторные попытки ограничены, а нарушающие аккаунты и IP блокируются. Скачивание идёт через билет, который живёт секунды.'], ['Сколько живут файлы', 'Максимум 48 часов, потом удаляются сами. Когда трафика мало, сервер засыпает — файлы могут исчезнуть и раньше.'], ['Чего мы не делаем', 'Мы не показываем рекламу. Не используем трекеры. Не продаём и не анализируем твои данные. Никому не показываем расширение файлов.']],
  },
  upload: { ro: 'Încarcă un fișier', en: 'Upload a file', ru: 'Загрузить файл' },
  signin: { ro: 'Conectează-te', en: 'Sign in', ru: 'Войти' },
  haveCode: { ro: 'Am un cod', en: 'I have a code', ru: 'У меня есть код' },
};

export async function render(ctx) {
  const root = ui.el('section', { class: 'section', attrs: { 'data-testid': 'about-page' } });
  const c = ui.el('div', { class: 'container narrow about-page' });
  c.appendChild(ui.el('span', { class: 'eyebrow', text: tr(T.eyebrow) }));
  c.appendChild(ui.el('h1', { text: tr(T.h1) }));
  c.appendChild(ui.el('p', { class: 'lede', text: tr(T.lede) }));

  tr(T.blocks).forEach(([t, d]) => {
    const b = ui.el('div', { class: 'about-block' });
    b.appendChild(ui.el('h3', { text: t }));
    b.appendChild(ui.el('p', { class: 'muted', text: d }));
    c.appendChild(b);
  });

  const cta = ui.el('div', { class: 'cta-row' });
  cta.appendChild(ui.el('a', { class: 'btn btn-primary btn-lg', attrs: { href: ctx.user ? '#/upload' : '#/connect', 'data-testid': 'about-cta' } }, [ui.icon('upload', { size: 18 }), document.createTextNode(ctx.user ? tr(T.upload) : tr(T.signin))]));
  cta.appendChild(ui.el('a', { class: 'btn btn-lg', attrs: { href: '#/code', 'data-testid': 'about-code-link' } }, [ui.icon('hash', { size: 18 }), document.createTextNode(tr(T.haveCode))]));
  c.appendChild(cta);
  root.appendChild(c);
  return root;
}
