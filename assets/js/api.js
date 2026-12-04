// api.js — toate cererile către server, într-un singur loc.
// Token (getIdToken) pe fiecare cerere, ca Authorization: Bearer <token>. La 401 se reîncearcă o dată cu token nou;
// doar dacă și atunci serverul refuză, ești deconectat. O cerere fără sesiune NU te deconectează.
// DEV_MOCK = true întoarce date de probă, ca să vezi interfața fără server.

import { getIdToken } from './auth.js';
import { toast } from './ui.js';

export const DEV_MOCK = false;

// Serverul șterge orice fișier după cel mult atâtea ore (și intră în hibernare când traficul e mic).
export const RETENTION_HOURS = 48;

const META = document.querySelector('meta[name="cloudify-api-base"]');
export const API_BASE = (META && META.content && META.content.trim()) || '';

// Linkul de partajare arată așa: https://victorrosca89.github.io/cloudify/shrid=123456789
const SHARE_META = document.querySelector('meta[name="cloudify-share-base"]');
export const SHARE_BASE = ((SHARE_META && SHARE_META.content && SHARE_META.content.trim()) || 'https://victorrosca89.github.io/cloudify/').replace(/\/?$/, '/');
export const shareLink = (share_id) => `${SHARE_BASE}shrid=${share_id}`;

export class ApiError extends Error {
  constructor(message, status, data) { super(message); this.status = status; this.data = data; this.name = 'ApiError'; }
}

// main.js înregistrează aici handlerul de 401. `expired` = true doar când serverul a respins și un token proaspăt.
let unauthorizedHandler = null;
let suspendedHandler = null;
let prelaunchHandler = null;
export function setSuspendedHandler(fn) { suspendedHandler = fn; }
export function setPrelaunchHandler(fn) { prelaunchHandler = fn; }
export function setUnauthorizedHandler(fn) { unauthorizedHandler = fn; }

function defaultErr(status) {
  switch (status) {
    case 403: return 'Nu ai permisiunea necesară.';
    case 404: return 'Nu am găsit.';
    case 410: return 'Fișierul este inexistent.';
    case 413: return 'Fișier prea mare.';
    case 429: return 'Prea multe încercări. Așteaptă puțin.';
    default: return 'Ceva nu a mers bine.';
  }
}
function safeParse(t) { try { return JSON.parse(t); } catch { return null; } }

async function authHeader(force = false) {
  const tok = await getIdToken(force);
  return tok ? { Authorization: `Bearer ${tok}` } : null;
}

async function req(path, { method = 'GET', body, headers, allowNoAuth = false, skipToast = false } = {}) {
  if (DEV_MOCK) return mock(path, method, body);
  const send = async (force) => {
    const ah = allowNoAuth ? {} : await authHeader(force);
    if (!ah) return { noSession: true };
    const opts = { method, headers: { ...ah, ...(headers || {}) } };
    if (body !== undefined && body !== null) {
      if (body instanceof FormData) opts.body = body;
      else { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    }
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), (body instanceof FormData) ? 300000 : 45000);
    try { return { r: await fetch(API_BASE + path, { ...opts, signal: ctl.signal }) }; }
    catch { return { netErr: true }; }
    finally { clearTimeout(to); }
  };
  let res = await send(false);
  if (res.noSession) { if (unauthorizedHandler) unauthorizedHandler(false); throw new ApiError('Autentificare necesară.', 401); }
  if (res.netErr) { if (!skipToast) toast('Nu mă pot conecta la server.', 'err'); throw new ApiError('Nu mă pot conecta la server.', 0); }
  if (res.r.status === 401 && !allowNoAuth) {            // token expirat? reîncercăm o dată cu token nou
    const retry = await send(true);
    if (retry.r) res = retry;
  }
  const r = res.r;
  if (r.status === 204) return null;
  const text = await r.text();
  const data = text ? safeParse(text) : null;
  if (!r.ok) {
    const detail = (data && data.detail) || defaultErr(r.status);
    if (r.status === 403 && detail === 'SUSPENDED') { if (suspendedHandler) suspendedHandler(); throw new ApiError('SUSPENDED', 403, data); }
    if (r.status === 403 && detail === 'PRELAUNCH') { if (prelaunchHandler) prelaunchHandler(); throw new ApiError('PRELAUNCH', 403, data); }
    if (r.status === 401) { if (unauthorizedHandler) unauthorizedHandler(true); }
    else if (!skipToast) toast(detail, 'err');
    throw new ApiError(detail, r.status, data);
  }
  return data;
}

/* ------------------------------------------------------------------ public */
// descărcare autentificată în memorie (PDF, copertă, atașament): întoarce un Blob
export async function fetchBlob(path, { method = 'GET', body } = {}) {
  if (DEV_MOCK) return new Blob(['mock'], { type: path.includes('pdf') ? 'application/pdf' : 'image/png' });
  const ah = await authHeader(false);
  if (!ah) throw new ApiError('Autentificare necesară.', 401);
  const opts = { method, headers: { ...ah } };
  if (body) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  const r = await fetch(API_BASE + path, opts);
  if (!r.ok) {
    const d = safeParse(await r.text());
    const detail = (d && d.detail) || defaultErr(r.status);
    if (r.status === 403 && detail === 'SUSPENDED' && suspendedHandler) suspendedHandler();
    throw new ApiError(detail, r.status);
  }
  return r.blob();
}
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.style.display = 'none';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const getConfig = () => req('/api/config', { allowNoAuth: true });
export const health = () => req('/api/health', { allowNoAuth: true });
export const session = () => req('/api/session', { method: 'POST' });
export const me = () => req('/api/me');
export const updateMe = (body) => req('/api/me', { method: 'PATCH', body });
export const listFiles = (limit = 50) => req(`/api/files?limit=${limit}`);
export const myFiles = () => req('/api/me/files');
export const editFile = (share_id, body) => req(`/api/files/${share_id}`, { method: 'PATCH', body });
export const deleteFile = (share_id) => req(`/api/files/${share_id}`, { method: 'DELETE' });
export const changePin = (share_id, action, pin) => req(`/api/files/${share_id}/pin`, { method: 'POST', body: pin ? { action, pin } : { action } });
export const downloadDirect = (ref) => req('/api/download/direct', { method: 'POST', body: { ref } });
export const downloadCode = (share_id, pin) => req('/api/download/code', { method: 'POST', body: { share_id, pin }, skipToast: true });
export const profile = (username) => req(`/api/users/${encodeURIComponent(username)}`, { skipToast: true });
export const searchFiles = (params) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v != null && v !== '') q.set(k, v);
  return req('/api/search?' + q.toString(), { skipToast: true });
};
export const requestVerification = (body) => req('/api/verification', { method: 'POST', body });
export const myVerification = () => req('/api/me/verification');
export const notifications = () => req('/api/me/notifications');
export const readNotification = (id) => req(`/api/me/notifications/${id}/read`, { method: 'POST' });
export const readAllNotifications = () => req('/api/me/notifications/read-all', { method: 'POST' });
export const ping = (openConv) => req('/api/ping', { method: 'POST', skipToast: true, body: openConv ? { open_conv: openConv } : {} });
export const directory = (q = '', limit = 8) => req(`/api/directory?q=${encodeURIComponent(q)}&limit=${limit}`, { skipToast: true });
export const stats = () => req('/api/stats', { skipToast: true });
export const suspension = () => req('/api/suspension', { skipToast: true });
export const sendAppeal = (message, phone = '') => req('/api/suspension/appeal', { method: 'POST', body: { message, phone }, skipToast: true });
export const suspensionPdf = () => fetchBlob('/api/suspension/pdf');
export const adminBlockPdf = (bid) => fetchBlob(`/api/admin/blocks/${bid}/pdf`);
export const adminAppeals = () => req('/api/admin/appeals');
export const adminResolveAppeal = (id, note = '') => req(`/api/admin/appeals/${id}/resolve`, { method: 'POST', body: { note } });
export const coverByRef = (ref) => fetchBlob(`/api/cover/${encodeURIComponent(ref)}`);
// Coperțile se descarcă o singură dată pe sesiune și se refolosesc pe toate ecranele (carduri, pagina fișierului).
const coverMemo = new Map();
const memo = (k, make) => { if (!coverMemo.has(k)) coverMemo.set(k, make().then(b => URL.createObjectURL(b)).catch(e => { coverMemo.delete(k); throw e; })); return coverMemo.get(k); };
export const coverUrl = (ref) => memo('r:' + ref, () => coverByRef(ref));
export const coverCodeUrl = (share_id, pin) => memo('c:' + share_id + ':' + (pin || ''), () => coverByCode(share_id, pin));
export const warmCovers = (files, n = 8) => (files || []).slice(0, n).forEach(f => { if (f && f.has_cover && f.ref) coverUrl(f.ref).catch(() => {}); });
export const coverByCode = (share_id, pin) => fetchBlob('/api/share/cover', { method: 'POST', body: { share_id, pin } });
export const previewTicket = (share_id, pin) => req('/api/download/code', { method: 'POST', body: { share_id, pin, preview: true }, skipToast: true });
export const fetchTicket = async (url) => { const r = await fetch(API_BASE + url); if (!r.ok) throw new ApiError('Nu am putut încărca fișierul.', r.status); return r.blob(); };
// mesaje
export const conversations = () => req('/api/messages/conversations', { skipToast: true });
export const thread = (username) => req(`/api/messages/with/${encodeURIComponent(username)}`, { skipToast: true });
export const sendMessage = (to, text, file) => { const fd = new FormData(); fd.append('to', to); fd.append('text', text || ''); if (file) fd.append('file', file); return req('/api/messages/send', { method: 'POST', body: fd, skipToast: true }); };
export const deleteMessage = (id) => req(`/api/messages/${id}`, { method: 'DELETE' });
export const messageFile = (id) => fetchBlob(`/api/messages/file/${id}`);
export const blockUser = (username) => req('/api/messages/block', { method: 'POST', body: { username } });
export const unblockUser = (username) => req(`/api/messages/block/${encodeURIComponent(username)}`, { method: 'DELETE' });
export const shareOpen = (share_id, pin = '') => req('/api/share/open', { method: 'POST', body: { share_id, pin }, skipToast: true });
export const probeCode = (share_id) => req('/api/download/probe', { method: 'POST', body: { share_id }, skipToast: true });
/* grupuri (serverul le primește după redeploy; până atunci, groupsStore cade pe modul local) */
export const groupList = () => req('/api/groups', { skipToast: true });
export const groupCreate = (body) => req('/api/groups', { method: 'POST', body, skipToast: true });
export const groupGet = (id) => req(`/api/groups/${encodeURIComponent(id)}`, { skipToast: true });
export const groupUpdate = (id, body) => req(`/api/groups/${encodeURIComponent(id)}`, { method: 'PATCH', body, skipToast: true });
export const groupDelete = (id) => req(`/api/groups/${encodeURIComponent(id)}`, { method: 'DELETE', skipToast: true });
export const groupAddMember = (id, username) => req(`/api/groups/${encodeURIComponent(id)}/members`, { method: 'POST', body: { username }, skipToast: true });
export const groupRemoveMember = (id, username) => req(`/api/groups/${encodeURIComponent(id)}/members/${encodeURIComponent(username)}`, { method: 'DELETE', skipToast: true });
export const groupMessages = (id, limit = 100) => req(`/api/groups/${encodeURIComponent(id)}/messages?limit=${limit}`, { skipToast: true });
export const groupSend = (id, text) => req(`/api/groups/${encodeURIComponent(id)}/messages`, { method: 'POST', body: { text }, skipToast: true });

/* admin */
export const adminUsers = (online_only = false) => req(`/api/admin/users?online_only=${online_only}`);
export const verifyUser = (uid, verified) => req(`/api/admin/users/${uid}/verify`, { method: 'POST', body: { verified } });
export const adminFiles = () => req('/api/admin/files');
export const adminFileDetail = (share_id) => req(`/api/admin/files/${share_id}`);
export const adminFilePin = (share_id) => req(`/api/admin/files/${share_id}/pin`);
export const adminBlocks = () => req('/api/admin/blocks');
export const addBlock = (body) => req('/api/admin/blocks', { method: 'POST', body });
export const removeBlock = (id) => req(`/api/admin/blocks/${id}`, { method: 'DELETE' });
export const adminHistory = (type = '', limit = 100) => req(`/api/admin/history?type=${type}&limit=${limit}`);
export const adminHistoryDetail = (id) => req(`/api/admin/history/${id}`);
export const adminVerifications = (status = 'pending') => req(`/api/admin/verifications?status=${status}`);
export const decideVerification = (id, action, message = '') => req(`/api/admin/verifications/${id}`, { method: 'POST', body: { action, message } });
export const adminPageGet = () => req('/api/admin/pages/downloads');
export const adminPageSave = (html) => req('/api/admin/pages/downloads', { method: 'PUT', body: { html } });
export const adminPageVersions = () => req('/api/admin/pages/downloads/versions');
export const adminPageVersion = (id) => req(`/api/admin/pages/downloads/versions/${encodeURIComponent(id)}`);
export const downloadsPageUrl = () => API_BASE + '/page/downloads';
export const adminAssets = () => req('/api/admin/pages/assets');
export const adminAssetUpload = (file) => { const fd = new FormData(); fd.append('file', file); return req('/api/admin/pages/assets', { method: 'POST', body: fd }); };
export const adminAssetDelete = (id) => req(`/api/admin/pages/assets/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const assetUrl = (u) => (/^(https?:|data:|blob:)/.test(u) ? u : API_BASE + u);
export const addAdmin = (email) => req('/api/admin/admins', { method: 'POST', body: { email } });
export const removeAdmin = (email) => req('/api/admin/admins', { method: 'DELETE', body: { email } });

/* ------------------------------------------------------------------ upload (XHR pentru progres real) */
export function uploadFile({ file, fields, onProgress, signal }) {
  return new Promise((resolve, reject) => {
    if (DEV_MOCK) { mockUpload(file, fields, onProgress, resolve); return; }
    const fd = new FormData();
    fd.append('file', file);
    const send = (k, v) => { if (v !== undefined && v !== null && v !== '') fd.append(k, v); };
    // booleans — mereu trimise
    fd.append('direct', fields.direct ? 'true' : 'false');
    fd.append('use_pin', fields.use_pin ? 'true' : 'false');
    fd.append('anonymous', fields.anonymous ? 'true' : 'false');
    // display_name doar dacă a fost editat
    if (fields.display_name && fields.display_name.trim()) send('display_name', fields.display_name.trim());
    send('description', fields.description);
    send('comment', fields.comment);
    send('notes', fields.notes);
    send('recipients', fields.recipients);
    if (fields.cover) fd.append('cover', fields.cover);
    if (fields.expires_hours) send('expires_hours', String(fields.expires_hours));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', API_BASE + '/api/files');
    getIdToken().then(tok => {
      if (!tok) { if (unauthorizedHandler) unauthorizedHandler(false); reject(new ApiError('Autentificare necesară.', 401)); return; }
      xhr.setRequestHeader('Authorization', 'Bearer ' + tok);
      xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(Math.round(e.loaded / e.total * 100)); };
      xhr.onload = () => {
        const data = safeParse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else {
          const detail = (data && data.detail) || defaultErr(xhr.status);
          if (xhr.status === 401) { if (unauthorizedHandler) unauthorizedHandler(true); }
          else toast(detail, 'err');
          reject(new ApiError(detail, xhr.status, data));
        }
      };
      xhr.onerror = () => { toast('Nu mă pot conecta la server.', 'err'); reject(new ApiError('Nu mă pot conecta la server.', 0)); };
      if (signal) signal.addEventListener('abort', () => { xhr.abort(); reject(new ApiError('Încărcare anulată.', 0)); });
      xhr.send(fd);
    }).catch(() => reject(new ApiError('Autentificare necesară.', 401)));
  });
}

/* ============================================================ DEV_MOCK */
function nowISO(daysAgo = 0, hoursAgo = 0) {
  const d = new Date(Date.now() - daysAgo * 86400000 - hoursAgo * 3600000);
  return d.toISOString();
}
const MOCK_ME = {
  public_id: '#7KQ2XM', username: 'victor', email: 'victor@exemplu.ro', first_name: 'Victor', last_name: 'Roșca',
  role: 'super_admin', badges: ['admin', 'verified'], verified: true,
  bio: 'Construiesc Cloudify. Îmi place simplicitatea.', hide_ip: false, hide_downloads: false, can_bio: true,
  permissions: ['*'],
};
const MOCK_ME_USER = { ...MOCK_ME, role: 'user', badges: ['verified'], permissions: [], can_bio: true, public_id: '#3AB9KP', username: 'andrei' };
const MOCK_FILES = [
  { name: 'Raport trimestrial', created_at: nowISO(0, 2), status: 'active', size: 1843200, description: 'Bilanțul Q3 cu note.', comment: 'Vezi fila 12.', direct: true, uploader: { username: 'victor', public_id: '#7KQ2XM' }, ref: 'AbCde12XyZ' },
  { name: 'Prezentare produs', created_at: nowISO(1, 5), status: 'active', size: 52428800, description: 'Slide-uri pentru echipa de vânzări.', comment: '', direct: false, uploader: { username: 'cristi', public_id: '#1ADM' } },
  { name: 'Facturi noiembrie', created_at: nowISO(3), status: 'inexistent', size: 24576, description: 'Arhiva cu facturi.', comment: '', direct: true, uploader: null, ref: null },
  { name: 'Contract tip', created_at: nowISO(6), status: 'active', size: 921600, description: 'Model de contract de colaborare.', comment: 'Aprobat legal.', direct: true, uploader: { username: 'andrei', public_id: '#3AB9KP' }, ref: 'QwErTy99As' },
];
const MOCK_MY_FILES = MOCK_FILES.map((f, i) => ({
  ...f, share_id: String(100000000 + i * 111111111).slice(0, 9),
  sha256: 'a3f5c9' + (i * 7) + 'b21e8d0' + i, notes: 'Notițe private pentru acest fișier.', pin: ['482913', null, '778120', ''][i] || null,
  anonymous: i === 2, recipients: i === 1 ? ['ana@exemplu.ro'] : [], expires_at: i === 1 ? nowISO(0, -20) : null, download_count: [12, 4, 0, 7][i],
}));
const mockSearchUsers = [
  { username: 'victor', public_id: '#7KQ2XM', badges: ['admin', 'verified'] },
  { username: 'andrei', public_id: '#3AB9KP', badges: ['verified'] },
  { username: 'cristi', public_id: '#1ADM', badges: ['admin', 'verified'] },
];
const MOCK_ADMINS = [
  { uid: 'u0', public_id: '#0ADM', username: 'victor', email: 'victor@exemplu.ro', first_name: 'Victor', last_name: 'Roșca', role: 'super_admin', verified: true, online: true, last_seen: nowISO(0, 0), last_ip: 'ascuns', ips: [], blocked_email: false, blocked_ip: false, created_at: nowISO(120) },
  { uid: 'u1', public_id: '#1ADM', username: 'cristi', email: 'cristi@exemplu.ro', first_name: 'Cristi', last_name: 'Rot', role: 'admin', verified: true, online: true, last_seen: nowISO(0, 0), last_ip: '188.21.5.10', ips: ['188.21.5.10', '188.21.5.11'], blocked_email: false, blocked_ip: false, created_at: nowISO(90) },
  { uid: 'u2', public_id: '#3AB9KP', username: 'andrei', email: 'andrei@exemplu.ro', first_name: 'Andrei', last_name: 'Pop', role: 'user', verified: true, online: false, last_seen: nowISO(0, 2), last_ip: '92.10.0.4', ips: ['92.10.0.4'], blocked_email: false, blocked_ip: false, created_at: nowISO(40) },
  { uid: 'u3', public_id: '#9ZZ2AB', username: 'mihai', email: 'mihai@exemplu.ro', first_name: 'Mihai', last_name: '', role: 'user', verified: false, online: false, last_seen: nowISO(5), last_ip: 'ascuns', ips: [], blocked_email: true, blocked_ip: false, created_at: nowISO(20) },
];
const MOCK_BLOCKS = [
  { id: 'b1', kind: 'ip', value: '45.12.8.9', reason: 'Abuz de descărcare', created_at: nowISO(2), by: '#1ADM' },
  { id: 'b2', kind: 'email', value: 'spam@exemplu.ro', reason: 'Spam în căutări', created_at: nowISO(8), by: '#0ADM' },
];
const MOCK_HISTORY = [
  { id: 'h1', type: 'download', ts: nowISO(0, 0), actor: { username: 'andrei', public_id: '#3AB9KP' }, file_name: 'Raport trimestrial', meta: { via: 'direct' } },
  { id: 'h2', type: 'upload', ts: nowISO(0, 2), actor: { username: 'victor', public_id: '#7KQ2XM' }, file_name: 'Raport trimestrial', meta: { size: 1843200, anonymous: false, direct: true, pin: false } },
  { id: 'h3', type: 'verification_request', ts: nowISO(1), actor: { username: 'mihai', public_id: '#9ZZ2AB' }, file_name: null, meta: { request_id: 'v1', attempt: 1 } },
  { id: 'h4', type: 'pin_regenerate', ts: nowISO(2), actor: { username: 'cristi', public_id: '#1ADM' }, file_name: 'Prezentare produs', meta: {} },
  { id: 'h5', type: 'block', ts: nowISO(2), actor: { username: 'cristi', public_id: '#1ADM' }, file_name: null, meta: { kind: 'ip', value: '45.12.8.9' } },
  { id: 'h6', type: 'integrity_error', ts: nowISO(3), actor: {}, file_name: 'Facturi noiembrie', meta: { reason: 'missing_on_disk' } },
];

function mock(path, method, body) {
  return new Promise((resolve, reject) => setTimeout(() => { try { resolve(mockData(path, method, body)); } catch (e) { reject(e); } }, 250 + Math.random() * 250));
}
const mockPage = { html: '', updated_at: null, updated_by: null, versions: [], assets: [] };
function mockData(path, method, body) {
  if (path === '/api/admin/pages/downloads') {
    if (method === 'PUT') { if (mockPage.html) mockPage.versions.unshift({ id: String(Date.now()), ts: mockPage.updated_at, by: mockPage.updated_by, size: mockPage.html.length, html: mockPage.html }); mockPage.html = body.html; mockPage.updated_at = new Date().toISOString(); mockPage.updated_by = 'victor'; return { ok: true, updated_at: mockPage.updated_at, updated_by: 'victor', size: body.html.length }; }
    return { html: mockPage.html, updated_at: mockPage.updated_at, updated_by: mockPage.updated_by, max_bytes: 900000 };
  }
  if (path === '/api/admin/pages/assets') {
    if (method === 'POST') { const f = body.get('file'); const a = { id: 'mock' + Date.now() + Math.floor(Math.random() * 99), name: f.name, ctype: f.type || 'image/png', size: f.size, ts: new Date().toISOString(), by: 'victor', url: URL.createObjectURL(f) }; mockPage.assets.unshift(a); return a; }
    return { assets: mockPage.assets, max_bytes: 900000, limit: 80 };
  }
  if (path.startsWith('/api/admin/pages/assets/') && method === 'DELETE') { const id = decodeURIComponent(path.split('/').pop()); mockPage.assets = mockPage.assets.filter(a => a.id !== id); return { ok: true }; }
  if (path === '/api/admin/pages/downloads/versions') return { versions: mockPage.versions.map(v => ({ id: v.id, ts: v.ts, by: v.by, size: v.size })) };
  if (path.startsWith('/api/admin/pages/downloads/versions/')) { const v = mockPage.versions.find(x => x.id === decodeURIComponent(path.split('/').pop())); return { html: v ? v.html : '' }; }
  if (path === '/api/config') return { apiKey: 'mock', authDomain: 'mock.firebaseapp.com', projectId: 'mock', appId: 'mock', messagingSenderId: 'mock', storageBucket: 'mock.appspot.com' };
  if (path === '/api/health') return { status: 'ok', service: 'cloudify' };
  if (path === '/api/me' && method === 'PATCH') return { ...MOCK_ME, ...(body || {}) };
  if (path === '/api/session' || path === '/api/me') return MOCK_ME;
  if (path === '/api/ping') return { online: 3, messages_unread: 2, unread: 2, latest: { title: 'Fișierul tău a fost descărcat', message: '@andrei a descărcat «Raport trimestrial».' } };
  if (path.startsWith('/api/directory')) return { users: mockSearchUsers.map(u => ({ ...u, online: u.username !== 'andrei' })) };
  if (path === '/api/stats') return { online: 3 + (Date.now() % 4), users: 128, files_active: 41, uploads_24h: 17, downloads_24h: 96 };
  if (path === '/api/messages/conversations') return { conversations: [{ username: 'andrei', public_id: '#3AB9KP', badges: ['verified'], last: 'Mulțumesc pentru fișier!', last_mine: false, updated_at: nowISO(0, 1), unread: 2 }, { username: 'cristi', public_id: '#1ADM', badges: ['admin', 'verified'], last: '📎 contract.pdf', last_mine: true, updated_at: nowISO(1), unread: 0 }] };
  if (path.startsWith('/api/messages/with/')) return { with: { username: decodeURIComponent(path.split('/').pop()), public_id: '#3AB9KP', badges: ['verified'] }, can_send: true, blocked_by_me: false, messages: [{ id: 'm1', mine: false, ts: nowISO(0, 2), text: 'Salut! Ai primit raportul?', deleted: false, attachment: null }, { id: 'm2', mine: true, ts: nowISO(0, 1), text: 'Da, mulțumesc!', deleted: false, attachment: { name: 'raport.pdf', size: 20480, expired: false } }] };
  if (path === '/api/messages/send') return { id: 'm' + Date.now(), mine: true, ts: new Date().toISOString(), text: (body && body.get && body.get('text')) || '', deleted: false, attachment: null };
  if (path === '/api/suspension') return { suspended: true, since: nowISO(1), ref: 'CFY-7A3K', username: 'victor', appeal: null };
  if (path === '/api/suspension/appeal') return { ok: true };
  if (path === '/api/admin/appeals') return { appeals: [{ id: 'a1', username: 'mihai', public_id: '#9MH2QW', email: 'mihai@exemplu.ro', message: 'Cred că e o greșeală.', phone: '+40 712 345 678', fast: true, ip: '45.12.8.9', ts: nowISO(0, 3), status: 'open', note: '' }] };
  if (path.match(/\/api\/admin\/appeals\/[^/]+\/resolve$/)) return { ok: true };
  if (path === '/api/admin/blocks' && method === 'POST') return { id: 'b' + Date.now(), username: 'mihai' };
  if (path === '/api/download/probe') return { pin_required: !(body && body.share_id === '555555555') };
  if (path === '/api/share/open') {
    const sid = body && body.share_id, pin = body && body.pin;
    if (sid === '555555555' || (sid === '100000000' && pin === '482913')) return mockShareInfo(sid);
    const e = new ApiError('Cod invalid.', 403); throw e;
  }
  if (path.match(/\/api\/admin\/files\/\d{9}$/)) return { ...mockShareInfo(path.split('/').pop()), sha256: 'a3f5c9b21e8d0', notes: 'Notiță privată.', recipients: [], uploader_real: { username: 'victor', public_id: '#7KQ2XM', email: 'victor@exemplu.ro' } };
  if (path === '/api/me/notifications/read-all') return { ok: true };
  if (path.startsWith('/api/files?')) return { files: MOCK_FILES };
  if (path === '/api/me/files') return { files: MOCK_MY_FILES };
  if (path === '/api/download/direct') return { url: '#mock-direct', expires_in: 60 };
  if (path === '/api/download/code') {
    if (body && body.share_id === '100000000' && body.pin === '482913') return { url: '#mock-code', expires_in: 60 };
    const e = new ApiError('Cod invalid.', 403); throw e;
  }
  if (path.startsWith('/api/users/')) {
    const u = path.split('/').pop();
    return {
      username: u, public_id: '#3AB9KP', badges: ['verified'],
      bio: 'Designer și pasionat de lucruri bine făcute.',
      files: [{ name: 'Portofoliu', created_at: nowISO(2), status: 'active', description: 'Lucrări recente.', direct: true, ref: 'PrtF1o22' }],
      downloaded: [{ file_name: 'Raport trimestrial', ts: nowISO(0, 1), from: { username: 'victor', public_id: '#7KQ2XM' } }, { file_name: 'Contract tip', ts: nowISO(4), from: 'Anonim' }],
    };
  }
  if (path.startsWith('/api/search')) {
    const q = path.split('?')[1] || ''; const hasQ = q.includes('q=') && !q.endsWith('q=');
    return { files: hasQ ? MOCK_FILES.slice(0, 2) : MOCK_FILES, users: hasQ ? mockSearchUsers.slice(0, 2) : mockSearchUsers };
  }
  if (path === '/api/verification') return { id: 'v1', status: 'pending' };
  if (path === '/api/me/verification') return { verified: false, last_status: 'pending' };
  if (path === '/api/me/notifications') return { notifications: [
    { id: 'n4', type: 'mention', title: 'Ai fost menționat', message: '@andrei te-a menționat într-un fișier («Contract tip»).', link: '#/u/andrei', ts: nowISO(0, 1), read: false },
    { id: 'n1', type: 'verification_approved', title: 'Cont verificat', message: 'Cererea ta a fost aprobată.', ts: nowISO(0, 3), read: false },
    { id: 'n2', type: 'download', title: 'Fișier descărcat', message: 'Cineva a descărcat Raport trimestrial.', ts: nowISO(1), read: false },
    { id: 'n3', type: 'system', title: 'Bun venit', message: 'Contul tău e gata.', ts: nowISO(10), read: true },
  ] };
  if (path.endsWith('/read') && path.startsWith('/api/me/notifications')) return { ok: true };
  if (path.startsWith('/api/admin/users')) return { users: MOCK_ADMINS };
  if (path === '/api/admin/users') return { users: MOCK_ADMINS };
  if (path.match(/\/api\/admin\/users\/[^/]+\/verify$/)) return { ok: true };
  if (path === '/api/admin/files') return { files: MOCK_MY_FILES.map((f, i) => ({ ...f, has_pin: !!f.pin, anonymous: f.anonymous, recipients: f.recipients, uploader_real: f.uploader || { username: null, public_id: null }, expires_at: f.expires_at, inexistent_reason: f.status === 'inexistent' ? 'missing_on_disk' : null, download_count: f.download_count, sha256: f.sha256, notes: f.notes })) };
  if (path.match(/\/api\/admin\/files\/[^/]+\/pin$/)) return { share_id: '100000000', pin: '482913' };
  if (path === '/api/admin/blocks') return { blocks: MOCK_BLOCKS };
  if (path === '/api/admin/blocks' && method === 'POST') return { id: 'b9' };
  if (path.match(/\/api\/admin\/blocks\/[^/]+$/) && method === 'DELETE') return { ok: true };
  if (path.match(/\/api\/admin\/history\/[^/]+$/)) {
    const id = path.split('/').pop(); const e = MOCK_HISTORY.find(x => x.id === id) || MOCK_HISTORY[0];
    return { ...e, ip: '188.21.5.10', ua: 'Mozilla/5.0 ...', actor: e.actor, file_id: e.file_name ? '100000000' : null, verification: e.type === 'verification_request' ? { id: 'v1', phone: '+40712123456', message: 'Vreau verificare.', status: 'pending', created_at: nowISO(1) } : undefined };
  }
  if (path.startsWith('/api/admin/history')) {
    const t = (path.match(/type=([^&]+)/) || [])[1];
    return { events: t ? MOCK_HISTORY.filter(e => e.type === t) : MOCK_HISTORY };
  }
  if (path.startsWith('/api/admin/verifications')) return { requests: [{ id: 'v1', uid: 'u3', username: 'mihai', public_id: '#9ZZ2AB', phone: '+40712123456', message: 'Vreau verificare.', status: 'pending', created_at: nowISO(1), attempt: 1 }] };
  if (path.match(/\/api\/admin\/verifications\/[^/]+$/)) return { id: 'v1', status: body && body.action === 'approve' ? 'approved' : body && body.action === 'reject' ? 'rejected' : 'ignored' };
  if (path === '/api/admin/admins' && method === 'POST') return { email: (body && body.email) || 'nou@exemplu.ro', public_id: '#2ADM' };
  if (path === '/api/admin/admins' && method === 'DELETE') return { ok: true };
  if (path === '/api/files' && method === 'POST') return null; // handled by mockUpload
  if (path.match(/\/api\/files\/[^/]+$/) && method === 'PATCH') return MOCK_MY_FILES[0];
  if (path.match(/\/api\/files\/[^/]+$/) && method === 'DELETE') return { ok: true };
  if (path.match(/\/api\/files\/[^/]+\/pin$/)) return { share_id: '100000000', pin: body && body.action === 'set' ? body.pin : '482913' };
  return {};
}
function mockShareInfo(sid) {
  return {
    share_id: sid, name: 'Raport trimestrial', size: 1843200, created_at: nowISO(0, 2), expires_at: nowISO(0, -46),
    status: 'active', direct: sid === '555555555', has_pin: sid !== '555555555',
    description: 'Bilanțul Q3 cu note. Spune-mi dacă @andrei are nevoie de el.', comment: 'Vezi fila 12.', anonymous: false,
    uploader: { username: 'victor', public_id: '#7KQ2XM', badges: ['admin', 'verified'] }, download_count: 2,
    downloads: [{ username: 'andrei', public_id: '#3AB9KP', badges: ['verified'], ts: nowISO(0, 1) }, { username: 'cristi', public_id: '#1ADM', badges: ['admin', 'verified'], ts: nowISO(1) }],
    downloads_hidden: 1, is_owner: false,
  };
}
function mockUpload(file, fields, onProgress, resolve) {
  let p = 0;
  const tick = () => { p += Math.random() * 22; if (p >= 100) { p = 100; onProgress && onProgress(100); resolve({ ...MOCK_MY_FILES[0], name: fields.display_name || (file.name || 'fișier'), share_id: '731840295', pin: fields.use_pin || !fields.direct ? '482913' : null, direct: fields.direct, expires_at: new Date(Date.now() + 48 * 3600000).toISOString(), size: file.size || 102400, created_at: new Date().toISOString() }); }
    else { onProgress && onProgress(Math.round(p)); setTimeout(tick, 180); } };
  tick();
}
