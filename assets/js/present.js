// present.js — pagina „Mod prezentare” pentru fișiere PPTX (se deschide într-o pagină nouă).
// Fișierul vine de la pagina care a deschis-o (același site) prin postMessage și nu pleacă nicăieri.
import { loadPptx, mountScaled } from './pptx.js';

const root = document.getElementById('pres');
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const id = location.hash.slice(1);
let deck = null, idx = 0, name = 'Prezentare', mounted = null, cache = [];

function message(text, withPicker) {
  root.replaceChildren();
  const box = h('div', 'pres-wait');
  box.appendChild(h('p', '', text));
  if (withPicker) {
    const b = h('button', 'btn btn-primary', 'Alege un fișier .pptx');
    const inp = h('input'); inp.type = 'file'; inp.accept = '.pptx'; inp.hidden = true;
    inp.onchange = () => { if (inp.files[0]) openFile(inp.files[0], inp.files[0].name); };
    b.onclick = () => inp.click(); box.append(b, inp);
  }
  root.appendChild(box);
}

// 1) cerem fișierul de la pagina părinte
function request() {
  if (!window.opener || !id) { message('Deschide o prezentare din Cloudify (buton „Mod prezentare”) sau alege un fișier de pe dispozitiv.', true); return; }
  const to = setTimeout(() => message('Nu am primit fișierul de la pagina Cloudify (poate a fost închisă). Deschide din nou prezentarea sau alege fișierul.', true), 6000);
  window.addEventListener('message', async (e) => {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'cfy-pres-file' || e.data.id !== id) return;
    clearTimeout(to); openFile(e.data.blob, e.data.name);
  });
  try { window.opener.postMessage({ type: 'cfy-pres-ready', id }, location.origin); } catch { /* fallback după timeout */ }
}

async function openFile(blob, fname) {
  name = fname || name; document.title = name + ' — Prezentare';
  message('Se pregătește prezentarea…');
  try {
    deck = await loadPptx(await blob.arrayBuffer());
    if (!deck.count) throw new Error('fără slide-uri');
  } catch (e) { console.error(e); message('Nu am putut deschide prezentarea (fișier protejat sau deteriorat).', true); return; }
  build(); await go(0, 0);
}

/* ---------- interfața ---------- */
let stageHost, counter, bar, progressFill, grid, hideT;
function build() {
  root.replaceChildren();
  const wrap = h('div', 'pres'); root.appendChild(wrap);
  stageHost = h('div', 'pres-stage'); wrap.appendChild(stageHost);
  const zl = h('button', 'pres-zone left'); zl.type = 'button'; zl.setAttribute('aria-label', 'Slide-ul anterior'); zl.onclick = () => go(idx - 1);
  const zr = h('button', 'pres-zone right'); zr.type = 'button'; zr.setAttribute('aria-label', 'Slide-ul următor'); zr.onclick = () => go(idx + 1);
  wrap.append(zl, zr);

  const top = h('div', 'pres-top');
  top.appendChild(h('div', 'pres-title', name));
  const close = h('button', 'pres-btn', '✕ Închide'); close.type = 'button'; close.onclick = quit; top.appendChild(close);

  bar = h('div', 'pres-bar');
  const prev = h('button', 'pres-btn', '←'); prev.type = 'button'; prev.setAttribute('aria-label', 'Înapoi'); prev.onclick = () => go(idx - 1);
  counter = h('div', 'pres-count');
  const next = h('button', 'pres-btn', '→'); next.type = 'button'; next.setAttribute('aria-label', 'Înainte'); next.onclick = () => go(idx + 1);
  const gridBtn = h('button', 'pres-btn', 'Grilă'); gridBtn.type = 'button'; gridBtn.onclick = toggleGrid;
  const fsBtn = h('button', 'pres-btn', 'Ecran complet'); fsBtn.type = 'button'; fsBtn.onclick = toggleFs;
  bar.append(prev, counter, next, gridBtn, fsBtn);
  const prog = h('div', 'pres-progress'); progressFill = h('div'); prog.appendChild(progressFill);
  wrap.append(top, bar, prog);

  grid = h('div', 'pres-grid'); grid.hidden = true; wrap.appendChild(grid);

  const poke = () => { wrap.classList.add('show-ui'); clearTimeout(hideT); hideT = setTimeout(() => wrap.classList.remove('show-ui'), 2600); };
  ['mousemove', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, poke, { passive: true })); poke();

  let sx = null;
  stageHost.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  stageHost.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) go(idx + (dx < 0 ? 1 : -1)); });
  window.addEventListener('keydown', onKey);
  new ResizeObserver(() => mounted && mounted.fit()).observe(stageHost);
}
function onKey(e) {
  if (!deck) return;
  const k = e.key;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); go(idx + 1); }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); go(idx - 1); }
  else if (k === 'Home') go(0); else if (k === 'End') go(deck.count - 1);
  else if (k === 'f' || k === 'F') toggleFs();
  else if (k === 'g' || k === 'G') toggleGrid();
  else if (k === 'Escape') { if (!grid.hidden) toggleGrid(); else if (!document.fullscreenElement) quit(); }
}
function toggleFs() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); }
function quit() { if (window.opener) window.close(); setTimeout(() => { if (!window.closed) location.href = './'; }, 150); }

async function slideEl(i) { if (!cache[i]) cache[i] = deck.renderSlide(i); return cache[i]; }
async function go(i, dir = 1) {
  if (!deck) return; i = Math.max(0, Math.min(deck.count - 1, i));
  if (i === idx && mounted) return;
  const el = await slideEl(i);
  const old = mounted; idx = i;
  const clone = el.cloneNode(true);
  const m = mountScaled(stageHost, clone, deck.width, deck.height, 'contain'); m.stage.classList.add('enter');
  mounted = m;
  if (old) { old.stage.classList.add('leave'); setTimeout(() => old.destroy(), 260); }
  counter.textContent = (i + 1) + ' / ' + deck.count;
  progressFill.style.width = ((i + 1) / deck.count * 100) + '%';
  if (i + 1 < deck.count) slideEl(i + 1);
}
async function toggleGrid() {
  if (!grid.hidden) { grid.hidden = true; return; }
  grid.replaceChildren(); grid.hidden = false;
  for (let i = 0; i < deck.count; i++) {
    const cell = h('button', 'pres-cell' + (i === idx ? ' on' : '')); cell.type = 'button'; cell.setAttribute('aria-label', 'Slide ' + (i + 1));
    cell.appendChild(h('span', 'pres-num', String(i + 1)));
    const th = h('div', 'pres-thumb'); th.style.aspectRatio = deck.width + ' / ' + deck.height; cell.appendChild(th);
    cell.onclick = () => { grid.hidden = true; go(i); };
    grid.appendChild(cell);
    slideEl(i).then(el => mountScaled(th, el.cloneNode(true), deck.width, deck.height, 'width'));
  }
}

request();
