// preview.js — previzualizare în browser, fără librării: imagini, PDF, text/CSV, DOCX, XLSX, PPTX.
// DOCX/XLSX/PPTX sunt arhive ZIP cu XML: le citim cu un cititor ZIP minimal + DecompressionStream (nativ).
// Fișierul nu pleacă nicăieri: se deschide local, din memoria browserului.
import * as ui from './ui.js';
import { readZip } from './zip.js';
import { loadPptx, mountScaled } from './pptx.js';

export const PREVIEW_MAX = 40 * 1024 * 1024;
export const VIDEO_MAX = 400 * 1024 * 1024;
const VIDEO = ['mp4', 'webm', 'mov', 'm4v', 'ogv', 'ogg', '3gp'];
const IMG = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif', 'svg'];
const TEXT = ['txt', 'md', 'csv', 'tsv', 'json', 'log', 'xml', 'yml', 'yaml', 'ini', 'js', 'css', 'html', 'py'];

export function kindOf(name = '', mime = '') {
  const ext = String(name).split('.').pop().toLowerCase();
  if (IMG.includes(ext) || mime.startsWith('image/')) return 'image';
  if (VIDEO.includes(ext) && !(ext === 'ogg' && mime.startsWith('audio/'))) return 'video';
  if (mime.startsWith('video/')) return 'video';
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  if (ext === 'xlsx') return 'xlsx';
  if (ext === 'pptx') return 'pptx';
  if (TEXT.includes(ext) || mime.startsWith('text/')) return 'text';
  return null;
}
export const canPreview = (name, mime) => !!kindOf(name, mime);

const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
const tag = (node, local) => Array.from(node.getElementsByTagNameNS('*', local));

/* ---------- DOCX / XLSX / PPTX ---------- */
async function docxView(buf) {
  const z = await readZip(buf);
  const d = xml(await z.read('word/document.xml'));
  const box = ui.el('div', { class: 'pv-doc' });
  let n = 0;
  for (const p of tag(d, 'p')) {
    const txt = tag(p, 't').map(t => t.textContent).join('');
    if (!txt.trim()) continue;
    const style = tag(p, 'pStyle')[0];
    const sv = style ? (style.getAttribute('w:val') || style.getAttribute('val') || '') : '';
    box.appendChild(ui.el(/^(Heading|Titlu|Title)/i.test(sv) ? 'h4' : 'p', { text: txt }));
    if (++n >= 300) { box.appendChild(ui.el('p', { class: 'muted', text: '… (restul documentului nu e afișat în previzualizare)' })); break; }
  }
  if (!n) box.appendChild(ui.el('p', { class: 'muted', text: 'Documentul nu conține text de afișat.' }));
  return box;
}
function colIndex(ref) { const m = /^([A-Z]+)/.exec(ref || ''); if (!m) return 0; return m[1].split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1; }
async function xlsxView(buf) {
  const z = await readZip(buf);
  const shared = z.names.includes('xl/sharedStrings.xml') ? tag(xml(await z.read('xl/sharedStrings.xml')), 'si').map(si => tag(si, 't').map(t => t.textContent).join('')) : [];
  const sheet = z.names.filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0];
  if (!sheet) throw new Error('Foaie lipsă');
  const rows = tag(xml(await z.read(sheet)), 'row').slice(0, 40);
  const table = ui.el('table', { class: 'tbl pv-table' }), tb = ui.el('tbody');
  let maxC = 0;
  const data = rows.map(r => { const row = []; tag(r, 'c').forEach(c => {
    const i = colIndex(c.getAttribute('r')); const v = tag(c, 'v')[0]; const is = tag(c, 't')[0];
    let val = v ? v.textContent : (is ? is.textContent : '');
    if (c.getAttribute('t') === 's' && v) val = shared[parseInt(v.textContent, 10)] || '';
    row[i] = val; maxC = Math.max(maxC, i + 1); }); return row; });
  data.forEach(row => { const tr = ui.el('tr'); for (let i = 0; i < Math.min(maxC, 14); i++) tr.appendChild(ui.el('td', { text: row[i] == null ? '' : String(row[i]) })); tb.appendChild(tr); });
  table.appendChild(tb);
  const wrap = ui.el('div', { class: 'table-wrap' }, [table]);
  if (!data.length) return ui.el('p', { class: 'muted', text: 'Foaia este goală.' });
  return wrap;
}
async function pptxTextView(buf) {
  const z = await readZip(buf);
  const slides = z.names.filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/(\d+)\.xml/)[1], 10) - parseInt(b.match(/(\d+)\.xml/)[1], 10));
  const box = ui.el('div', { class: 'pv-slides' });
  for (const [i, name] of slides.slice(0, 30).entries()) {
    const d = xml(await z.read(name));
    const paras = tag(d, 'p').map(p => tag(p, 't').map(t => t.textContent).join('')).filter(t => t.trim());
    const card = ui.el('div', { class: 'pv-slide' }, [ui.el('div', { class: 'hint', text: 'Slide ' + (i + 1) })]);
    paras.forEach((t, k) => card.appendChild(ui.el(k === 0 ? 'strong' : 'div', { text: t })));
    if (!paras.length) card.appendChild(ui.el('div', { class: 'muted', text: '(fără text)' }));
    box.appendChild(card);
  }
  if (!slides.length) return ui.el('p', { class: 'muted', text: 'Prezentarea nu conține slide-uri de afișat.' });
  return box;
}

/* ---------- Mod prezentare: pagina nouă primește fișierul de la această pagină ---------- */
const presFiles = new Map(); let presListening = false;
export function openPresentation(blob, name) {
  if (!presListening) {
    presListening = true;
    window.addEventListener('message', (e) => {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'cfy-pres-ready') return;
      const it = presFiles.get(e.data.id);
      if (it && e.source) e.source.postMessage({ type: 'cfy-pres-file', id: e.data.id, blob: it.blob, name: it.name }, location.origin);
    });
  }
  const id = Math.random().toString(36).slice(2, 10);
  presFiles.set(id, { blob, name });
  const w = window.open(new URL('../../present.html', import.meta.url).href + '#' + id, '_blank');
  if (!w) ui.toast('Browserul a blocat fereastra nouă. Permite ferestrele pop-up pentru acest site.', 'err');
}

// Previzualizare PPTX: slide-uri randate (nu doar text) + buton „Mod prezentare”
async function pptxView(buf, blob, name) {
  let deck;
  try { deck = await loadPptx(buf); } catch { return pptxTextView(buf); }
  if (!deck.count) return ui.el('p', { class: 'muted', text: 'Prezentarea nu conține slide-uri de afișat.' });
  const box = ui.el('div', { class: 'pv-deck' });
  box.appendChild(ui.el('div', { class: 'pv-deck-bar' }, [
    ui.el('strong', { text: deck.count + (deck.count === 1 ? ' slide' : ' slide-uri') }),
    ui.el('button', { class: 'btn btn-primary btn-sm', type: 'button', attrs: { 'data-testid': 'present-btn' }, onclick: () => openPresentation(blob, name) }, [ui.icon('eye', { size: 14 }), document.createTextNode('Mod prezentare')]),
  ]));
  const grid = ui.el('div', { class: 'pv-slides-grid' });
  box.appendChild(grid);
  const cells = [];
  for (let i = 0; i < Math.min(deck.count, 60); i++) {
    const th = ui.el('div', { class: 'pv-thumb' }); th.style.aspectRatio = deck.width + ' / ' + deck.height;
    th.appendChild(ui.el('span', { class: 'pv-n', text: String(i + 1) })); grid.appendChild(th); cells.push(th);
  }
  (async () => { for (let i = 0; i < cells.length; i++) { try { mountScaled(cells[i], await deck.renderSlide(i), deck.width, deck.height, 'width'); } catch (e) { console.warn(e); } } })();
  return box;
}

/* ---------- API public ---------- */
// Pune previzualizarea în `host`. Întoarce { dispose } ca să eliberăm URL-ul blob.
export async function previewInto(host, blob, name) {
  ui.clear(host);
  const kind = kindOf(name, blob.type || '');
  let url = null;
  const dispose = () => { if (url) URL.revokeObjectURL(url); url = null; };
  if (!kind) { host.appendChild(ui.el('p', { class: 'muted', text: 'Pentru acest tip de fișier nu există previzualizare.' })); return { dispose }; }
  if (blob.size > (kind === 'video' ? VIDEO_MAX : PREVIEW_MAX)) { host.appendChild(ui.el('p', { class: 'muted', text: kind === 'video' ? 'Videoclipul e prea mare pentru previzualizare (peste 400 MB). Descarcă-l.' : 'Fișierul e prea mare pentru previzualizare (peste 40 MB).' })); return { dispose }; }
  try {
    if (kind === 'image') {
      url = URL.createObjectURL(blob);
      host.appendChild(ui.el('img', { class: 'pv-img', attrs: { src: url, alt: 'Previzualizare ' + name } }));
    } else if (kind === 'pdf') {
      url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      host.appendChild(ui.el('iframe', { class: 'pv-pdf', attrs: { src: url, title: 'Previzualizare PDF' } }));
      host.appendChild(ui.el('p', { class: 'hint', text: 'Dacă PDF-ul nu se vede, browserul tău nu îl poate afișa aici; descarcă fișierul.' }));
    } else if (kind === 'video') {
      const ext = String(name).split('.').pop().toLowerCase();
      const type = blob.type && blob.type.startsWith('video/') ? blob.type : ({ mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', ogv: 'video/ogg', ogg: 'video/ogg', '3gp': 'video/3gpp' }[ext] || 'video/mp4');
      url = URL.createObjectURL(new Blob([blob], { type }));
      const v = ui.el('video', { class: 'pv-video', attrs: { src: url, controls: 'true', playsinline: 'true', preload: 'metadata', 'aria-label': 'Previzualizare video ' + name, 'data-testid': 'video-preview' } });
      const note = ui.el('p', { class: 'hint', text: 'Dacă videoclipul nu pornește, formatul nu e acceptat de browserul tău; descarcă fișierul.' });
      v.addEventListener('error', () => { note.textContent = 'Acest format video nu poate fi redat în browser. Descarcă fișierul ca să-l vezi.'; note.style.color = 'var(--orange)'; });
      host.appendChild(v); host.appendChild(note);
    } else if (kind === 'text') {
      const txt = await blob.slice(0, 20000).text();
      host.appendChild(ui.el('pre', { class: 'pv-text', text: txt + (blob.size > 20000 ? '\n…' : '') }));
    } else {
      const buf = await blob.arrayBuffer();
      host.appendChild(kind === 'docx' ? await docxView(buf) : kind === 'xlsx' ? await xlsxView(buf) : await pptxView(buf, blob, name));
    }
  } catch (e) {
    host.appendChild(ui.el('p', { class: 'muted', text: 'Nu am putut crea previzualizarea (fișier protejat sau deteriorat).' }));
  }
  return { dispose };
}
