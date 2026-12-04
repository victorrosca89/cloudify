// groupsStore.js — grupuri cu membri și mesaje.
// Încearcă întâi API-ul serverului (după redeploy au toate endpoint-urile /api/groups*).
// Dacă serverul nu le are încă, trece automat pe mod local (date în localStorage pe acest dispozitiv).
import * as api from './api.js';

const LS_KEY = 'cfy-groups-v1';
let mode = null; // 'api' | 'local'

/* ---------------------------------------------------------------- utilitare locale */
function readLocal() {
  try {
    const d = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    if (d && Array.isArray(d.groups)) return d;
  } catch { /* corupt → resimănțăm */ }
  return null;
}
function writeLocal(data) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch { /* fără storage */ }
}
const uid = () => 'g-' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const hoursAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();

function seed(me) {
  const my = (me && me.username) || 'tu';
  return {
    groups: [
      {
        id: 'demo-1', name: 'Echipa Cloudify', description: 'Știri, decizii și countdown pentru lansare.',
        color: '#D9541E', owner: my, created_at: hoursAgo(30),
        members: [my, 'andrei', 'cristi'],
        messages: [
          { id: 'm1', by: 'cristi', text: 'Bună, echipă! Cronometrul aleargă — mai puțin de un an până la lansare.', ts: hoursAgo(26) },
          { id: 'm2', by: 'andrei', text: 'Am testat descărcarea cu ShareID + PIN. Merge perfect, pe telefon și pe calculator.', ts: hoursAgo(25) },
          { id: 'm3', by: my, text: 'Excelent. Grupul ăsta e exemplu: creați-l pe al vostru cu „Grup nou”.', ts: hoursAgo(2) },
        ],
      },
      {
        id: 'demo-2', name: 'Proiecte 2026', description: 'Planuri, fișiere și idee pentru tot ce urmează.',
        color: '#2456C4', owner: my, created_at: hoursAgo(9),
        members: [my, 'andrei'],
        messages: [
          { id: 'm4', by: 'andrei', text: 'Am pus aici schițele pentru proiectul nou. Spune-mi ce crezi.', ts: hoursAgo(8) },
        ],
      },
    ],
  };
}

/* ---------------------------------------------------------------- mod: api sau local */
async function detectMode() {
  if (mode) return mode;
  try {
    const r = await api.groupList();
    mode = (r && Array.isArray(r.groups)) ? 'api' : 'local';
  } catch { mode = 'local'; }
  return mode;
}

/* ---------------------------------------------------------------- API public (aceeași formă în ambele moduri) */
export async function list(me) {
  if (await detectMode() === 'api') {
    try { return await api.groupList(); } catch { /* cadem pe local */ }
  }
  const d = readLocal() || seed(me);
  if (!readLocal()) writeLocal(d);
  const groups = [...d.groups].sort((a, b) => {
    const ta = a.messages.length ? a.messages[a.messages.length - 1].ts : a.created_at;
    const tb = b.messages.length ? b.messages[b.messages.length - 1].ts : b.created_at;
    return new Date(tb) - new Date(ta);
  });
  return {
    groups: groups.map(g => ({
      ...g,
      last: g.messages.length ? g.messages[g.messages.length - 1] : null,
    })),
  };
}

export async function get(id, me) {
  if (await detectMode() === 'api') {
    try { return await api.groupGet(id); } catch (e) { if (e && e.status === 404) throw e; }
  }
  const d = readLocal() || seed(me);
  const g = d.groups.find(x => x.id === id);
  if (!g) { const err = new Error('Grupul nu există.'); err.status = 404; throw err; }
  return g;
}

export async function create(body, me) {
  const clean = {
    name: String(body.name || '').trim().slice(0, 60),
    description: String(body.description || '').trim().slice(0, 200),
    color: body.color || '#D9541E',
    members: (body.members || []).map(m => String(m).trim().replace(/^@/, '')).filter(Boolean),
  };
  if (await detectMode() === 'api') {
    try { return await api.groupCreate(clean); } catch (e) { if (e && e.status && e.status !== 404) throw e; }
  }
  const d = readLocal() || seed(me);
  const my = (me && me.username) || 'tu';
  const g = {
    id: uid(), name: clean.name || 'Grup nou', description: clean.description,
    color: clean.color, owner: my, created_at: new Date().toISOString(),
    members: [...new Set([my, ...clean.members])], messages: [],
  };
  d.groups.unshift(g); writeLocal(d);
  return g;
}

export async function update(id, body, me) {
  if (await detectMode() === 'api') {
    try { return await api.groupUpdate(id, body); } catch (e) { if (e && e.status && e.status !== 404) throw e; }
  }
  const d = readLocal(); if (!d) { const err = new Error('Grupul nu există.'); err.status = 404; throw err; }
  const g = d.groups.find(x => x.id === id);
  if (!g) { const err = new Error('Grupul nu există.'); err.status = 404; throw err; }
  if (body.name != null) g.name = String(body.name).trim().slice(0, 60) || g.name;
  if (body.description != null) g.description = String(body.description).trim().slice(0, 200);
  if (body.color) g.color = body.color;
  writeLocal(d);
  return g;
}

export async function remove(id, me) {
  if (await detectMode() === 'api') {
    try { return await api.groupDelete(id); } catch (e) { if (e && e.status && e.status !== 404) throw e; }
  }
  const d = readLocal(); if (!d) return { ok: true };
  d.groups = d.groups.filter(x => x.id !== id);
  writeLocal(d);
  return { ok: true };
}

export async function addMember(id, username, me) {
  const un = String(username || '').trim().replace(/^@/, '').toLowerCase();
  if (!un) { const err = new Error('Scrie un nume de utilizator.'); err.status = 400; throw err; }
  if (await detectMode() === 'api') {
    try { return await api.groupAddMember(id, un); } catch (e) { if (e && e.status && e.status !== 404) throw e; }
  }
  const d = readLocal(); if (!d) { const err = new Error('Grupul nu există.'); err.status = 404; throw err; }
  const g = d.groups.find(x => x.id === id);
  if (!g) { const err = new Error('Grupul nu există.'); err.status = 404; throw err; }
  if (g.members.includes(un)) { const err = new Error('@' + un + ' e deja în grup.'); err.status = 409; throw err; }
  g.members.push(un); writeLocal(d);
  return g;
}

export async function removeMember(id, username, me) {
  if (await detectMode() === 'api') {
    try { return await api.groupRemoveMember(id, username); } catch (e) { if (e && e.status && e.status !== 404) throw e; }
  }
  const d = readLocal(); if (!d) return { ok: true };
  const g = d.groups.find(x => x.id === id);
  if (g) { g.members = g.members.filter(m => m !== username); writeLocal(d); }
  return { ok: true };
}

export async function messages(id, me) {
  if (await detectMode() === 'api') {
    try { return await api.groupMessages(id); } catch (e) { if (e && e.status === 404) throw e; }
  }
  const g = await get(id, me);
  return { messages: g.messages || [] };
}

export async function send(id, text, me) {
  const txt = String(text || '').trim().slice(0, 2000);
  if (!txt) { const err = new Error('Scrie un mesaj.'); err.status = 400; throw err; }
  if (await detectMode() === 'api') {
    try { return await api.groupSend(id, txt); } catch (e) { if (e && e.status && e.status !== 404) throw e; }
  }
  const d = readLocal(); if (!d) { const err = new Error('Grupul nu există.'); err.status = 404; throw err; }
  const g = d.groups.find(x => x.id === id);
  if (!g) { const err = new Error('Grupul nu există.'); err.status = 404; throw err; }
  const m = { id: 'm' + Date.now(), by: (me && me.username) || 'tu', text: txt, ts: new Date().toISOString() };
  g.messages.push(m); writeLocal(d);
  return m;
}
