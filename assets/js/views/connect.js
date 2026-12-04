// connect.js — conectare: Google + email/parolă (comutator Intră / Creează cont).
import * as ui from '../ui.js';
import * as auth from '../auth.js';
import { tr } from '../i18n.js';

const ERRS = {
  'auth/invalid-email': { ro: 'Email invalid.', en: 'Invalid email.', ru: 'Неверный email.' },
  'auth/user-not-found': { ro: 'Nu există cont cu acest email.', en: 'No account with this email.', ru: 'Аккаунта с этим email нет.' },
  'auth/wrong-password': { ro: 'Parolă greșită.', en: 'Wrong password.', ru: 'Неверный пароль.' },
  'auth/invalid-credential': { ro: 'Email sau parolă greșită.', en: 'Wrong email or password.', ru: 'Неверный email или пароль.' },
  'auth/email-already-in-use': { ro: 'Acest email e folosit deja.', en: 'This email is already in use.', ru: 'Этот email уже используется.' },
  'auth/weak-password': { ro: 'Parola trebuie să aibă cel puțin 6 caractere.', en: 'The password needs at least 6 characters.', ru: 'Пароль должен быть минимум 6 символов.' },
  'auth/popup-closed-by-user': { ro: 'Ai închis fereastra Google.', en: 'You closed the Google window.', ru: 'Ты закрыл окно Google.' },
  'auth/operation-not-allowed': { ro: 'Conectarea cu email nu e activă.', en: 'Email sign-in is not enabled.', ru: 'Вход по email не включён.' },
  'auth/network-request-failed': { ro: 'Nu am conexiune. Încearcă din nou.', en: 'No connection. Try again.', ru: 'Нет соединения. Попробуй снова.' },
  'auth/too-many-requests': { ro: 'Prea multe încercări. Așteaptă puțin.', en: 'Too many attempts. Wait a bit.', ru: 'Слишком много попыток. Подожди немного.' },
  'auth/popup-blocked': { ro: 'Browserul a blocat fereastra Google. Permite pop-up-urile pentru acest site.', en: 'The browser blocked the Google window. Allow pop-ups for this site.', ru: 'Браузер заблокировал окно Google. Разреши поп-апы для этого сайта.' },
  'auth/cancelled-popup-request': { ro: 'Ai deschis deja o fereastră Google.', en: 'You already opened a Google window.', ru: 'Ты уже открыл окно Google.' },
  'auth/unauthorized-domain': { ro: 'Acest domeniu nu e autorizat pentru conectare.', en: 'This domain is not authorized for sign-in.', ru: 'Этот домен не авторизован для входа.' },
};
function friendly(e) { const c = e && e.code; return (c && ERRS[c] && tr(ERRS[c])) || (e && e.message) || 'Nu am putut conecta.'; }

const T = {
  adminTitle: { ro: 'Panou admin', en: 'Admin panel', ru: 'Админ-панель' },
  title: { ro: 'Conectează-te', en: 'Sign in', ru: 'Войти' },
  adminSub: { ro: 'Conectează-te cu contul de administrator.', en: 'Sign in with the administrator account.', ru: 'Войди с аккаунтом администратора.' },
  google: { ro: 'Continuă cu Google', en: 'Continue with Google', ru: 'Продолжить с Google' },
  or: { ro: 'sau cu email', en: 'or with email', ru: 'или по email' },
  email: { ro: 'Email', en: 'Email', ru: 'Email' },
  pass: { ro: 'Parolă', en: 'Password', ru: 'Пароль' },
  in: { ro: 'Intră', en: 'Sign in', ru: 'Войти' },
  up: { ro: 'Creează cont', en: 'Create account', ru: 'Создать аккаунт' },
  wait: { ro: 'Așteaptă…', en: 'One moment…', ru: 'Минутку…' },
};

export async function render(ctx) {
  const root = ui.el('section', { class: 'section' });
  const card = ui.el('div', { class: 'container narrow' });
  card.appendChild(ui.el('h1', { text: ctx.adminLogin ? tr(T.adminTitle) : tr(T.title), class: 'connect-title' }));
  if (ctx.adminLogin) card.appendChild(ui.el('p', { class: 'muted', text: tr(T.adminSub), style: 'margin-bottom:1rem' }));

  const box = ui.el('div', { class: 'card connect-card' });

  // Google
  const gBtn = ui.el('button', { class: 'btn btn-block btn-lg btn-google', attrs: { 'data-testid': 'login-google-button' }, onclick: () => doGoogle(gBtn) }, [gLogo(), ui.el('span', { text: tr(T.google) })]);
  box.appendChild(gBtn);
  box.appendChild(ui.el('div', { class: 'or-line', text: tr(T.or) }));

  // form email
  const form = ui.el('form', { onsubmit: (e) => onEmailSubmit(e, form, ctx) });
  const emailF = field(tr(T.email), ui.el('input', { class: 'input', attrs: { type: 'email', name: 'email', required: true, autocomplete: 'email', placeholder: 'tu@exemplu.ro', 'data-testid': 'login-email-input' } }));
  form.appendChild(emailF.wrap);
  const passF = field(tr(T.pass), ui.el('input', { class: 'input', attrs: { type: 'password', name: 'password', required: true, autocomplete: 'current-password', minlength: 6, 'data-testid': 'login-password-input' } }));
  form.appendChild(passF.wrap);

  // comutator
  let mode = 'in'; // 'in' | 'up'
  const toggleRow = ui.el('div', { class: 'mode-row' });
  const inBtn = ui.el('button', { class: 'chip on', type: 'button', text: tr(T.in), attrs: { 'data-testid': 'login-mode-signin' }, onclick: () => setMode('in') });
  const upBtn = ui.el('button', { class: 'chip', type: 'button', text: tr(T.up), attrs: { 'data-testid': 'login-mode-signup' }, onclick: () => setMode('up') });
  toggleRow.append(inBtn, upBtn);
  form.appendChild(toggleRow);

  const submitBtn = ui.el('button', { class: 'btn btn-primary btn-block btn-lg', type: 'submit', text: tr(T.in), attrs: { 'data-testid': 'login-submit-button' } });
  form.appendChild(submitBtn);

  const errLine = ui.el('div', { class: 'err-line', attrs: { 'data-testid': 'login-error', role: 'alert' } });
  form.appendChild(errLine);

  box.appendChild(form);
  card.appendChild(box);

  function setMode(m) {
    mode = m;
    inBtn.classList.toggle('on', m === 'in');
    upBtn.classList.toggle('on', m === 'up');
    inBtn.textContent = tr(T.in); upBtn.textContent = tr(T.up);
    submitBtn.textContent = m === 'in' ? tr(T.in) : tr(T.up);
    passF.input.setAttribute('autocomplete', m === 'in' ? 'current-password' : 'new-password');
  }

  root.appendChild(card);
  return root;

  async function doGoogle(btn) {
    setLoading(btn, true, tr(T.google));
    try { await auth.signInWithGoogle(); /* onAuthChange preia rutarea */ }
    catch (e) { showErr(errLine, friendly(e)); setLoading(btn, false, tr(T.google)); }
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
  if (on) { btn.dataset.txt = label || target.textContent; target.textContent = tr(T.wait); }
  else { target.textContent = btn.dataset.txt || target.textContent; }
}
function showErr(node, msg) { node.textContent = msg; ui.toast(msg, 'err'); }
function gLogo() {
  return ui.el('span', { class: 'g-mark', attrs: { 'aria-hidden': 'true' } }, [
    ui.el('img', { attrs: { src: new URL('../../img/google.svg', import.meta.url).href, alt: '', width: '20', height: '20' } }),
  ]);
}
