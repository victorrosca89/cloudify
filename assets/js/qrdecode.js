// qrdecode.js — cititor de coduri QR fără dependențe (versiunile 1–10, byte/numeric/alfanumeric, corecție de erori Reed–Solomon).
// Folosit la scanarea din site când browserul nu are BarcodeDetector (ex. Chrome pe Windows).
// Intrare: ImageData ({data, width, height}). Ieșire: textul din cod sau null.
import { QR_TABLES } from './qr.js';

const { ECC_PER_BLOCK, NUM_BLOCKS, rawModules, MAX_VER } = QR_TABLES;

/* ---------- GF(256) ---------- */
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const inv = (a) => EXP[255 - LOG[a]];

function rsCorrect(msg, nsym) {
  const n = msg.length, syn = new Array(nsym).fill(0);
  let bad = false;
  for (let j = 0; j < nsym; j++) { let s = 0; for (let k = 0; k < n; k++) s = mul(s, EXP[j]) ^ msg[k]; syn[j] = s; if (s) bad = true; }
  if (!bad) return msg;
  // Berlekamp–Massey
  let C = [1], B = [1], L = 0, m = 1, b = 1;
  for (let i = 0; i < nsym; i++) {
    let d = syn[i];
    for (let k = 1; k <= L; k++) d ^= mul(C[k] || 0, syn[i - k]);
    if (!d) { m++; continue; }
    const T = C.slice(), coef = mul(d, inv(b));
    while (C.length < B.length + m) C.push(0);
    for (let k = 0; k < B.length; k++) C[k + m] ^= mul(coef, B[k]);
    if (2 * L <= i) { L = i + 1 - L; B = T; b = d; m = 1; } else m++;
  }
  if (L * 2 > nsym) return null;
  // Chien: pozițiile erorilor
  const pos = [];
  for (let k = 0; k < n; k++) {
    const x = EXP[(255 - ((n - 1 - k) % 255)) % 255];        // alpha^-(grad)
    let v = 0, xp = 1;
    for (let i = 0; i <= L; i++) { v ^= mul(C[i] || 0, xp); xp = mul(xp, x); }
    if (v === 0) pos.push(k);
  }
  if (pos.length !== L) return null;
  // Forney
  const omega = new Array(nsym).fill(0);
  for (let i = 0; i < nsym; i++) for (let k = 0; k <= Math.min(i, L); k++) omega[i] ^= mul(C[k] || 0, syn[i - k]);
  const out = msg.slice();
  for (const k of pos) {
    const deg = n - 1 - k, X = EXP[deg % 255], Xi = inv(X);
    let num = 0, xp = 1; for (let i = 0; i < nsym; i++) { num ^= mul(omega[i], xp); xp = mul(xp, Xi); }
    let den = 0; xp = 1; for (let i = 1; i <= L; i += 2) { den ^= mul(C[i] || 0, xp); xp = mul(xp, mul(Xi, Xi)); }
    if (!den) return null;
    out[k] ^= mul(X, mul(num, inv(den)));
  }
  for (let j = 0; j < nsym; j++) { let s = 0; for (let k = 0; k < n; k++) s = mul(s, EXP[j]) ^ out[k]; if (s) return null; }
  return out;
}

/* ---------- binarizare adaptivă ---------- */
function binarize(img) {
  const { data, width: w, height: h } = img;
  const lum = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < w * h; i++, j += 4) lum[i] = (data[j] * 299 + data[j + 1] * 587 + data[j + 2] * 114) / 1000;
  const W = w + 1, I = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += lum[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + row; } }
  const half = Math.max(8, Math.floor(Math.min(w, h) / 10));
  const bin = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - half), y1 = Math.min(h, y + half + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - half), x1 = Math.min(w, x + half + 1);
      const sum = I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      bin[y * w + x] = lum[y * w + x] < mean * 0.9 - 2 ? 1 : 0;
    }
  }
  return { bin, w, h };
}

/* ---------- finder patterns ---------- */
function findFinders({ bin, w, h }) {
  const cands = [];
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : bin[y * w + x]);
  const ok = (r, unit) => {
    const t = [1, 1, 3, 1, 1], tol = [0.7, 0.7, 1.3, 0.7, 0.7];
    for (let i = 0; i < 5; i++) if (Math.abs(r[i] - t[i] * unit) > tol[i] * unit) return false;
    return true;
  };
  // verificare pe o direcție (dx,dy) din centru; întoarce lungimile celor 5 run-uri sau null
  const line = (cx, cy, dx, dy) => {
    const r = [0, 0, 0, 0, 0];
    let x = cx, y = cy;
    while (at(x, y) === 1) { r[2]++; x -= dx; y -= dy; }
    while (at(x, y) === 0 && r[1] < 400) { r[1]++; x -= dx; y -= dy; }
    while (at(x, y) === 1 && r[0] < 400) { r[0]++; x -= dx; y -= dy; }
    x = cx + dx; y = cy + dy;
    while (at(x, y) === 1) { r[2]++; x += dx; y += dy; }
    while (at(x, y) === 0 && r[3] < 400) { r[3]++; x += dx; y += dy; }
    while (at(x, y) === 1 && r[4] < 400) { r[4]++; x += dx; y += dy; }
    return r;
  };
  for (let y = 0; y < h; y += 1) {
    const runs = []; let cur = bin[y * w], len = 0, start = 0;
    for (let x = 0; x <= w; x++) {
      const v = x < w ? bin[y * w + x] : 1 - cur;
      if (v === cur) len++; else { runs.push({ v: cur, len, start }); cur = v; start = x; len = 1; }
    }
    for (let i = 0; i + 4 < runs.length; i++) {
      if (runs[i].v !== 1) continue;
      const r = runs.slice(i, i + 5).map(q => q.len), total = r.reduce((a, b) => a + b, 0), unit = total / 7;
      if (unit < 1.2 || !ok(r, unit)) continue;
      const cx = Math.round(runs[i + 2].start + runs[i + 2].len / 2), cy = y;
      const vr = line(cx, cy, 0, 1), vt = vr.reduce((a, b) => a + b, 0), vu = vt / 7;
      if (!ok(vr, vu) || Math.abs(vu - unit) > unit * 0.6) continue;
      const hr = line(cx, cy, 1, 0), hu = hr.reduce((a, b) => a + b, 0) / 7;
      if (!ok(hr, hu)) continue;
      const m = (unit + vu + hu) / 3;
      // poziție precisă: mijlocul cutiei finder pe fiecare axă
      const left = cx - (hr[0] + hr[1] + Math.floor(hr[2] / 2)) , right = cx + (hr[3] + hr[4] + Math.floor(hr[2] / 2));
      const top = cy - (vr[0] + vr[1] + Math.floor(vr[2] / 2)), bottom = cy + (vr[3] + vr[4] + Math.floor(vr[2] / 2));
      const px = (left + right) / 2, py = (top + bottom) / 2;
      let merged = false;
      for (const c of cands) if (Math.hypot(c.x - px, c.y - py) < Math.max(m, c.m) * 3) { c.x = (c.x * c.n + px) / (c.n + 1); c.y = (c.y * c.n + py) / (c.n + 1); c.m = (c.m * c.n + m) / (c.n + 1); c.n++; merged = true; break; }
      if (!merged) cands.push({ x: px, y: py, m, n: 1 });
    }
  }
  return cands.filter(c => c.n >= 2).sort((a, b) => b.n - a.n).slice(0, 8);
}

/* ---------- transformare (omografie) ---------- */
function solveHomography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = src[i], [x, y] = dst[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y);
  }
  const n = 8;
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    if (Math.abs(A[p][i]) < 1e-12) return null;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
  }
  const hh = new Array(n);
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * hh[c]; hh[i] = s / A[i][i]; }
  return (u, v) => { const d = hh[6] * u + hh[7] * v + 1; return [(hh[0] * u + hh[1] * v + hh[2]) / d, (hh[3] * u + hh[4] * v + hh[5]) / d]; };
}

/* ---------- harta modulelor de funcție ---------- */
function functionMask(ver) {
  const size = ver * 4 + 17, fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y) => { if (x >= 0 && y >= 0 && x < size && y < size) fn[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i); set(i, 6); }
  const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) set(cx + dx, cy + dy); };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  if (ver > 1) {
    const n = Math.floor(ver / 7) + 2, step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2, al = [6];
    for (let pos = size - 7; al.length < n; pos -= step) al.splice(1, 0, pos);
    for (let i = 0; i < al.length; i++) for (let j = 0; j < al.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(al[i] + dx, al[j] + dy);
    }
  }
  for (let i = 0; i < 9; i++) { set(8, i); set(i, 8); }
  for (let i = 0; i < 8; i++) { set(size - 1 - i, 8); set(8, size - 1 - i); }
  if (ver >= 7) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { set(size - 11 + j, i); set(i, size - 11 + j); }
  return { size, fn };
}

const FORMATS = (() => { const out = []; for (let d = 0; d < 32; d++) { let rem = d; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537); out.push({ d, word: ((d << 10) | rem) ^ 0x5412 }); } return out; })();
const popcount = (x) => { let c = 0; while (x) { c += x & 1; x >>>= 1; } return c; };
function readFormat(get, size) {
  const a = [], b = [];
  for (let i = 0; i <= 5; i++) a.push(get(8, i));
  a.push(get(8, 7), get(8, 8), get(7, 8));
  for (let i = 9; i < 15; i++) a.push(get(14 - i, 8));
  for (let i = 0; i < 8; i++) b.push(get(size - 1 - i, 8));
  for (let i = 8; i < 15; i++) b.push(get(8, size - 15 + i));
  const toWord = (bits) => bits.reduce((acc, v, i) => acc | (v << i), 0);
  let best = null;
  for (const w of [toWord(a), toWord(b)]) for (const f of FORMATS) { const dist = popcount(w ^ f.word); if (dist <= 3 && (!best || dist < best.dist)) best = { dist, d: f.d }; }
  return best ? { eclBits: best.d >> 3, mask: best.d & 7 } : null;
}
const ECL_FROM_BITS = { 1: 0, 0: 1, 3: 2, 2: 3 };        // L=1, M=0, Q=3, H=2 -> index în tabele
const MASKS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/* ---------- decodare matrice -> text ---------- */
function decodeMatrix(get, ver) {
  const { size, fn } = functionMask(ver);
  const fmt = readFormat(get, size);
  if (!fmt) return null;
  const e = ECL_FROM_BITS[fmt.eclBits];
  const bits = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
      if (!fn[y][x]) bits.push(get(x, y) ^ (MASKS[fmt.mask](x, y) ? 1 : 0));
    }
  }
  const raw = Math.floor(rawModules(ver) / 8), cw = [];
  for (let i = 0; i < raw; i++) { let v = 0; for (let k = 0; k < 8; k++) v = (v << 1) | (bits[i * 8 + k] || 0); cw.push(v); }
  const nBlocks = NUM_BLOCKS[e][ver], eccLen = ECC_PER_BLOCK[e][ver];
  const nShort = nBlocks - (raw % nBlocks), shortLen = Math.floor(raw / nBlocks);
  const dataLens = Array.from({ length: nBlocks }, (_, i) => shortLen - eccLen + (i < nShort ? 0 : 1));
  const blocks = dataLens.map(() => ({ data: [], ecc: [] }));
  let k = 0;
  const maxData = Math.max(...dataLens);
  for (let i = 0; i < maxData; i++) blocks.forEach((b, j) => { if (i < dataLens[j]) b.data.push(cw[k++]); });
  for (let i = 0; i < eccLen; i++) blocks.forEach((b) => { b.ecc.push(cw[k++]); });
  const data = [];
  for (const b of blocks) {
    const fixed = rsCorrect(b.data.concat(b.ecc), eccLen);
    if (!fixed) return null;
    data.push(...fixed.slice(0, b.data.length));
  }
  return parseData(data, ver);
}

const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
function parseData(bytes, ver) {
  let pos = 0;
  const total = bytes.length * 8;
  const read = (n) => { let v = 0; for (let i = 0; i < n; i++) { const bit = (bytes[pos >> 3] >> (7 - (pos & 7))) & 1; v = (v << 1) | bit; pos++; } return v; };
  let out = '';
  const raw = [];
  while (pos + 4 <= total) {
    const mode = read(4);
    if (mode === 0) break;
    if (mode === 4) { const n = read(ver < 10 ? 8 : 16); for (let i = 0; i < n; i++) raw.push(read(8)); }
    else if (mode === 1) {
      let n = read(ver < 10 ? 10 : 12), s = '';
      while (n >= 3) { s += String(read(10)).padStart(3, '0'); n -= 3; }
      if (n === 2) s += String(read(7)).padStart(2, '0'); else if (n === 1) s += String(read(4));
      raw.push(...new TextEncoder().encode(s));
    } else if (mode === 2) {
      let n = read(ver < 10 ? 9 : 11), s = '';
      while (n >= 2) { const v = read(11); s += ALNUM[Math.floor(v / 45)] + ALNUM[v % 45]; n -= 2; }
      if (n === 1) s += ALNUM[read(6)];
      raw.push(...new TextEncoder().encode(s));
    } else if (mode === 7) { const f = read(8); if (f & 0x80) read(8); if ((f & 0xC0) === 0xC0) read(8); }
    else return null;
  }
  try { out = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(raw)); } catch { return null; }
  return out;
}

/* ---------- eșantionare + căutare ---------- */
function tryTriple(img, bw, A, P, Q, dbg) {
  // mai multe variante (cu/fără aliniere, eșantionare pe 5 puncte / 1 punct): prima care trece de corecția de erori câștigă
  for (const dv of [0, 1, -1]) for (const refine of [true, false]) for (const five of [true, false]) {
    const r = tryTripleWith(img, bw, A, P, Q, dbg, refine, five, dv);
    if (r) return r;
  }
  return null;
}

function tryTripleWith(img, bw, A, P, Q, dbg, refine, five, dv) {
  const cross = (P.x - A.x) * (Q.y - A.y) - (P.y - A.y) * (Q.x - A.x);
  const B = cross > 0 ? P : Q, C = cross > 0 ? Q : P;
  const dAB = Math.hypot(B.x - A.x, B.y - A.y), dAC = Math.hypot(C.x - A.x, C.y - A.y);
  // Mărimea reală a unui modul, măsurată pe axele codului (nu pe rânduri/coloane de pixeli), ca să meargă și rotit.
  const bwBin = (x, y) => { const xi = Math.round(x), yi = Math.round(y); return xi < 0 || yi < 0 || xi >= bw.w || yi >= bw.h ? 0 : bw.bin[yi * bw.w + xi]; };
  const rayModule = (F, ux, uy) => {
    let state = 1, trans = 0;
    for (let d = 0.25; d < F.m * 6; d += 0.25) {
      const v = bwBin(F.x + ux * d, F.y + uy * d);
      if (v !== state) { state = v; trans++; if (trans === 3) return d / 3.5; }
    }
    return null;
  };
  const uAB = [(B.x - A.x) / dAB, (B.y - A.y) / dAB], uAC = [(C.x - A.x) / dAC, (C.y - A.y) / dAC];
  const ests = [];
  for (const F of [A, B, C]) for (const u of [uAB, uAC]) for (const sg of [1, -1]) { const r = rayModule(F, u[0] * sg, u[1] * sg); if (r) ests.push(r); }
  ests.sort((a, b) => a - b);
  const m = ests.length >= 3 ? ests[Math.floor(ests.length / 2)] : (A.m + B.m + C.m) / 3 / 1.2;
  const est = (dAB + dAC) / 2 / m + 7;
  const ver = Math.round((est - 17) / 4) + dv;
  if (ver < 1 || ver > MAX_VER) return null;
  const dim = 17 + 4 * ver;
  const src3 = [[3.5, 3.5], [dim - 3.5, 3.5], [3.5, dim - 3.5]];
  const dst3 = [[A.x, A.y], [B.x, B.y], [C.x, C.y]];
  let T = solveHomography([...src3, [dim - 3.5, dim - 3.5]], [...dst3, [B.x + C.x - A.x, B.y + C.y - A.y]]);
  if (!T) return null;
  const sampleBin = (x, y) => { const xi = Math.round(x), yi = Math.round(y); return xi < 0 || yi < 0 || xi >= bw.w || yi >= bw.h ? 0 : bw.bin[yi * bw.w + xi]; };
  if (ver >= 2 && refine) {          // al patrulea punct: modelul de aliniere din colțul dreapta-jos (omografie, pentru perspectivă)
    const ac = dim - 6.5, [px, py] = T(ac, ac);
    const [ux, uy] = T(ac + 1, ac), [vx, vy] = T(ac, ac + 1);
    const eu = [ux - px, uy - py], ev = [vx - px, vy - py];
    const score = (cx, cy) => { let s = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const dark = Math.max(Math.abs(dx), Math.abs(dy)) !== 1; if (sampleBin(cx + dx * eu[0] + dy * ev[0], cy + dx * eu[1] + dy * ev[1]) === (dark ? 1 : 0)) s++; } return s; };
    let best = { s: -1, x: px, y: py };
    const R = Math.ceil(m * 3), st = Math.max(1, m / 3);
    for (let oy = -R; oy <= R; oy += st) for (let ox = -R; ox <= R; ox += st) { const s = score(px + ox, py + oy); if (s > best.s) best = { s, x: px + ox, y: py + oy }; }
    for (let oy = -st; oy <= st; oy += st / 3) for (let ox = -st; ox <= st; ox += st / 3) { const s = score(best.x + ox, best.y + oy); if (s > best.s) best = { s, x: best.x + ox, y: best.y + oy }; }
    if (best.s >= 21) { const T2 = solveHomography([...src3, [ac, ac]], [...dst3, [best.x, best.y]]); if (T2) T = T2; }
  }
  const get = (x, y) => {
    let sum = 0;
    for (const [ox, oy] of (five ? [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]] : [[0, 0], [0, 0], [0, 0]])) { const [px, py] = T(x + 0.5 + ox, y + 0.5 + oy); sum += sampleBin(px, py); }
    return sum >= 3 ? 1 : 0;
  };
  if (dbg) dbg.push({ ver, fmt: !!readFormat(get, dim) });
  return decodeMatrix(get, ver);
}

export function decodeQr(img, dbg) {
  const bw = binarize(img);
  const f = findFinders(bw);
  if (dbg) dbg.push({ finders: f.map(c => [Math.round(c.x), Math.round(c.y), +c.m.toFixed(1), c.n]) });
  if (f.length < 3) return null;
  const triples = [];
  for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) for (let k = j + 1; k < f.length; k++) {
    const pts = [f[i], f[j], f[k]];
    const d = [Math.hypot(pts[1].x - pts[2].x, pts[1].y - pts[2].y), Math.hypot(pts[0].x - pts[2].x, pts[0].y - pts[2].y), Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)];
    const longest = d.indexOf(Math.max(...d)), a = pts[longest], others = pts.filter((_, idx) => idx !== longest);
    const d1 = Math.hypot(others[0].x - a.x, others[0].y - a.y), d2 = Math.hypot(others[1].x - a.x, others[1].y - a.y);
    if (Math.abs(d1 - d2) / Math.max(d1, d2) > 0.4) continue;
    const dot = ((others[0].x - a.x) * (others[1].x - a.x) + (others[0].y - a.y) * (others[1].y - a.y)) / (d1 * d2);
    if (Math.abs(dot) > 0.45) continue;
    const ms = pts.map(p => p.m), mr = Math.max(...ms) / Math.min(...ms);
    if (mr > 1.8) continue;
    triples.push({ a, o: others, score: Math.abs(d1 - d2) / Math.max(d1, d2) + Math.abs(dot) + (mr - 1) });
  }
  triples.sort((x, y) => x.score - y.score);
  for (const t of triples.slice(0, 6)) {
    let r = null;
    try { r = tryTriple(img, bw, t.a, t.o[0], t.o[1], dbg); } catch (e) { r = null; if (dbg) dbg.push('ERR ' + e); }
    if (r) return r;
  }
  return null;
}
