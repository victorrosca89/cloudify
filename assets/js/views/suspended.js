// suspended.js — ecranul văzut de conturile blocate.
// Din platformă nu se vede nimic: doar butonul de deconectare, simbolul BLOCAT și descărcarea PDF-ului.
// PDF-ul îl generează serverul și înlocuiește @username cu numele utilizatorului blocat.
import * as ui from '../ui.js';
import * as api from '../api.js';

export async function render(ctx) {
  let info = null;
  try { info = await api.suspension(); } catch { info = null; }
  const username = (info && info.username) || (ctx.user && ctx.user.username) || '';

  const root = ui.el('div', { class: 'lock-screen', attrs: { 'data-testid': 'suspended-page' } });

  // deconectare, sus în dreapta
  const top = ui.el('div', { class: 'lock-top' }, [
    ui.el('button', { class: 'btn btn-sm', type: 'button', attrs: { 'data-testid': 'logout-btn' }, onclick: () => ctx.signOut() },
      [ui.icon('logout', { size: 16 }), document.createTextNode('Deconectare')]),
  ]);
  root.appendChild(top);

  const center = ui.el('main', { class: 'lock-center' });
  root.appendChild(center);

  const card = ui.el('div', { class: 'lock-card' });
  center.appendChild(card);

  // simbolul BLOCAT
  const stamp = ui.el('div', { class: 'lock-stamp', attrs: { role: 'img', 'aria-label': 'Cont blocat' } }, [
    ui.el('span', { class: 'lock-ico' }, [ui.icon('ban', { size: 56 })]),
    ui.el('span', { class: 'lock-word', text: 'BLOCAT' }),
  ]);
  card.appendChild(stamp);

  if (username) card.appendChild(ui.el('p', { class: 'lock-user mono', text: '@' + username }));
  card.appendChild(ui.el('p', { class: 'lock-text', text: 'Descarcă fișierul PDF ca să afli de ce a fost blocat contul.' }));

  const btn = ui.el('button', { class: 'btn btn-primary btn-lg lock-pdf', type: 'button', attrs: { 'data-testid': 'pdf-btn' } },
    [ui.icon('download', { size: 20 }), document.createTextNode('Descarcă PDF')]);
  btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    const label = btn.lastChild; const old = label.textContent; label.textContent = 'Se generează PDF-ul…';
    try {
      api.saveBlob(await api.suspensionPdf(), 'de-ce-am-fost-blocat' + (username ? '-' + username : '') + '.pdf');
    } catch (e) {
      ui.toast((e && e.message) || 'Nu am putut crea PDF-ul. Încearcă din nou.', 'err');
    } finally {
      btn.disabled = false; label.textContent = old;
    }
  });
  card.appendChild(btn);

  if (info && info.ref) card.appendChild(ui.el('p', { class: 'lock-ref muted mono', text: 'Referință: ' + info.ref }));
  return root;
}
