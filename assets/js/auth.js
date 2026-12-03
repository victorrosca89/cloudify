// auth.js — autentificare (SDK modular, versiune fixă).
// Nu salvăm token în localStorage; sesiunea e ținută de SDK și rămâne între pagini (index <-> admin).
// IMPORTANT: orice cerere așteaptă întâi ca sesiunea salvată să fie restaurată (whenReady),
// altfel pagina de admin ar cere date „fără token” și te-ar deconecta.

import { DEV_MOCK } from './api.js';

const FB_VERSION = '10.14.1';
let fb = null;          // modulul Firebase importat
let app = null, authInst = null;
let ready = false;
let currentUser = null;
const listeners = new Set();
let readyResolve; const readyPromise = new Promise(r => { readyResolve = r; });
// Se rezolvă după prima verificare a sesiunii salvate (max 8s, ca să nu blocăm pagina dacă SDK-ul nu răspunde).
export function whenReady() { return Promise.race([readyPromise, new Promise(r => setTimeout(r, 8000))]); }

async function loadFb() {
  if (fb) return fb;
  const [appMod, authMod] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-auth.js`),
  ]);
  fb = {
    initializeApp: appMod.initializeApp,
    getAuth: authMod.getAuth,
    signInWithPopup: authMod.signInWithPopup,
    GoogleAuthProvider: authMod.GoogleAuthProvider,
    signInWithEmailAndPassword: authMod.signInWithEmailAndPassword,
    createUserWithEmailAndPassword: authMod.createUserWithEmailAndPassword,
    onAuthStateChanged: authMod.onAuthStateChanged,
    signOut: authMod.signOut,
    setPersistence: authMod.setPersistence,
    browserLocalPersistence: authMod.browserLocalPersistence,
  };
  return fb;
}

function mockUser() {
  return { uid: 'mock-uid', email: 'victor@exemplu.ro', emailVerified: true,
           displayName: 'Victor Roșca', providerId: 'google.com' };
}

let lastConfig = null;

export async function initApp(config) {
  if (config && config.apiKey) lastConfig = config;
  if (DEV_MOCK) {
    // Pe pagina de admin pornim logat în mock, ca să se vadă toate secțiunile (inclusiv Admini).
    // Pe restul paginilor rămâi nelogat — vezi prezentarea, apoi te conectezi.
    if (document.documentElement.dataset.page === 'admin') currentUser = mockUser();
    ready = true; readyResolve(); notify(); return;
  }
  if (!config || !config.apiKey) { ready = true; readyResolve(); notify(); return; }
  try {
    const f = await loadFb();
    app = f.initializeApp(config);
    authInst = f.getAuth(app);
    try { await f.setPersistence(authInst, f.browserLocalPersistence); } catch { /* rămâne persistența implicită */ }
    f.onAuthStateChanged(authInst, (u) => { currentUser = u; ready = true; readyResolve(); notify(); });
  } catch (e) {
    console.error('Inițializarea autentificării a eșuat:', e && e.message);
    ready = true; readyResolve(); notify();
  }
}

// Garantează că Firebase e pornit înainte de orice acțiune de login.
async function ensureAuth() {
  if (authInst) return authInst;
  if (!lastConfig) {
    const { getConfig } = await import('./api.js');
    try { lastConfig = await getConfig(); } catch { lastConfig = null; }
  }
  if (!lastConfig || !lastConfig.apiKey) {
    const e = new Error('Serverul Cloudify nu răspunde acum. Încearcă din nou în câteva secunde.');
    e.code = 'cloudify/no-config'; throw e;
  }
  const f = await loadFb();
  if (!app) {
    app = f.initializeApp(lastConfig);
    authInst = f.getAuth(app);
    try { await f.setPersistence(authInst, f.browserLocalPersistence); } catch { /* implicit */ }
    f.onAuthStateChanged(authInst, (u) => { currentUser = u; ready = true; readyResolve(); notify(); });
  }
  return authInst;
}

export function onAuth(cb) {
  listeners.add(cb);
  if (ready) { try { cb(currentUser); } catch {} }
  return () => listeners.delete(cb);
}
function notify() { listeners.forEach(cb => { try { cb(currentUser); } catch {} }); }
export function getCurrentUser() { return currentUser; }
export function isReady() { return ready; }

export async function signInWithGoogle() {
  if (DEV_MOCK) { currentUser = mockUser(); notify(); return currentUser; }
  const a = await ensureAuth();
  const f = await loadFb();
  const provider = new f.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await f.signInWithPopup(a, provider);
}

export async function signInWithEmail(email, password) {
  if (DEV_MOCK) { currentUser = mockUser(); notify(); return currentUser; }
  const a = await ensureAuth();
  const f = await loadFb();
  await f.signInWithEmailAndPassword(a, email, password);
}

export async function signUpWithEmail(email, password) {
  if (DEV_MOCK) { currentUser = mockUser(); notify(); return currentUser; }
  const a = await ensureAuth();
  const f = await loadFb();
  await f.createUserWithEmailAndPassword(a, email, password);
}

export async function signOutUser() {
  if (DEV_MOCK) { currentUser = null; notify(); return; }
  if (!authInst) { currentUser = null; notify(); return; }
  const f = await loadFb();
  await f.signOut(authInst);
}

// Token proaspăt pentru fiecare cerere API. Nu se loghează nicăieri.
// `force` = true cere un token nou de la zero (folosit o singură dată după un 401).
export async function getIdToken(force = false) {
  if (DEV_MOCK) return currentUser ? 'mock-token' : null;
  await whenReady();                                   // nu cerem token înainte să fie restaurată sesiunea
  if (!authInst || !authInst.currentUser) return null;
  return authInst.currentUser.getIdToken(force).catch(() => null);
}
