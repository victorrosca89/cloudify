// connect.js — conectare: Google + email/parolă (comutator Intră / Creează cont).
import * as ui from '../ui.js';
import * as auth from '../auth.js';

const ERRS = {
  'auth/invalid-email': 'Email invalid.',
  'auth/user-not-found': 'Nu există cont cu acest email.',
  'auth/wrong-password': 'Parolă greșită.',
  'auth/invalid-credential': 'Email sau parolă greșită.',
  'auth/email-already-in-use': 'Acest email e folosit deja.',
  'auth/weak-password': 'Parola trebuie să aibă cel puțin 6 caractere.',
  'auth/popup-closed-by-user': 'Ai închis fereastra Google.',
  'auth/operation-not-allowed': 'Conectarea cu email nu e activă.',
  'auth/network-request-failed': 'Nu am conexiune. Încearcă din nou.',
  'auth/too-many-requests': 'Prea multe încercări. Așteaptă puțin.',
  'auth/popup-blocked': 'Browserul a blocat fereastra Google. Permite pop-up-urile pentru acest site.',
  'auth/cancelled-popup-request': 'Ai deschis deja o fereastră Google.',
  'auth/unauthorized-domain': 'Acest domeniu nu e autorizat pentru conectare.',
};
function friendly(e) { const c = e && e.code; return (c && ERRS[c]) || (e && e.message) || 'Nu am putut conecta.'; }

export async function render(ctx) {
  const root = ui.el('section', { class: 'section' });
  const card = ui.el('div', { class: 'container narrow' });
  card.appendChild(ui.el('h1', { text: ctx.adminLogin ? 'Panou admin' : 'Conectează-te', class: 'connect-title' }));
  if (ctx.adminLogin) card.appendChild(ui.el('p', { class: 'muted', text: 'Conectează-te cu contul de administrator.', style: 'margin-bottom:1rem' }));

  const box = ui.el('div', { class: 'card connect-card' });

  // Google
  const gBtn = ui.el('button', { class: 'btn btn-block btn-lg btn-google', attrs: { 'data-testid': 'login-google-button' }, onclick: () => doGoogle(gBtn) }, [gLogo(), ui.el('span', { text: 'Continuă cu Google' })]);
  box.appendChild(gBtn);
  box.appendChild(ui.el('div', { class: 'or-line', text: 'sau cu email' }));

  // form email
  const form = ui.el('form', { onsubmit: (e) => onEmailSubmit(e, form, ctx) });
  const emailF = field('Email', ui.el('input', { class: 'input', attrs: { type: 'email', name: 'email', required: true, autocomplete: 'email', placeholder: 'tu@exemplu.ro', 'data-testid': 'login-email-input' } }));
  form.appendChild(emailF.wrap);
  const passF = field('Parolă', ui.el('input', { class: 'input', attrs: { type: 'password', name: 'password', required: true, autocomplete: 'current-password', minlength: 6, 'data-testid': 'login-password-input' } }));
  form.appendChild(passF.wrap);

  // comutator
  let mode = 'in'; // 'in' | 'up'
  const toggleRow = ui.el('div', { class: 'mode-row' });
  const inBtn = ui.el('button', { class: 'chip on', type: 'button', text: 'Intră', attrs: { 'data-testid': 'login-mode-signin' }, onclick: () => setMode('in') });
  const upBtn = ui.el('button', { class: 'chip', type: 'button', text: 'Creează cont', attrs: { 'data-testid': 'login-mode-signup' }, onclick: () => setMode('up') });
  toggleRow.append(inBtn, upBtn);
  form.appendChild(toggleRow);

  const submitBtn = ui.el('button', { class: 'btn btn-primary btn-block btn-lg', type: 'submit', text: 'Intră', attrs: { 'data-testid': 'login-submit-button' } });
  form.appendChild(submitBtn);

  const errLine = ui.el('div', { class: 'err-line', attrs: { 'data-testid': 'login-error', role: 'alert' } });
  form.appendChild(errLine);

  box.appendChild(form);
  card.appendChild(box);

  function setMode(m) {
    mode = m;
    inBtn.classList.toggle('on', m === 'in');
    upBtn.classList.toggle('on', m === 'up');
    submitBtn.textContent = m === 'in' ? 'Intră' : 'Creează cont';
    passF.input.setAttribute('autocomplete', m === 'in' ? 'current-password' : 'new-password');
  }

  root.appendChild(card);
  return root;

  async function doGoogle(btn) {
    setLoading(btn, true, 'Continuă cu Google');
    try { await auth.signInWithGoogle(); /* onAuthChange preia rutarea */ }
    catch (e) { showErr(errLine, friendly(e)); setLoading(btn, false, 'Continuă cu Google'); }
  }
  async function onEmailSubmit(e, form, ctx) {
    e.preventDefault();
    const { email, password } = form;
    setLoading(submitBtn, true);
    errLine.textContent = '';
    try {
      if (mode === 'in') await auth.signInWithEmail(email.value, password.value);
      else await auth.signUpWithEmail(email.value, password.value);
    } catch (e) { showErr(errLine, friendly(e)); setLoading(submitBtn, false); }
  }
}

function field(label, input) {
  const wrap = ui.el('div', { class: 'field' });
  wrap.appendChild(ui.el('label', { text: label }));
  wrap.appendChild(input);
  return { wrap, input };
}
function setLoading(btn, on, label) {
  btn.disabled = on;
  const target = btn.querySelector('span:not(.g-mark)') || btn;
  if (on) { btn.dataset.txt = label || target.textContent; target.textContent = 'Așteaptă…'; }
  else { target.textContent = btn.dataset.txt || target.textContent; }
}
function showErr(node, msg) { node.textContent = msg; ui.toast(msg, 'err'); }
function gLogo() {
  return ui.el('span', { class: 'g-mark', attrs: { 'aria-hidden': 'true' } }, [
    ui.el('img', { attrs: { src: new URL('../../img/google.svg', import.meta.url).href, alt: '', width: '20', height: '20' } }),
  ]);
}
