// pptx.js — randare PPTX în browser, fără librării: forme, text formatat, imagini, tabele, culori din temă.
// Fișierul nu pleacă nicăieri: se citește local. Nu e PowerPoint 1:1, dar păstrează aranjarea, culorile și textul.
import { readZip } from './zip.js';

const EMU = 9525;                                        // 1px = 9525 EMU
const px = (v) => (v || 0) / EMU;
const parse = (s) => new DOMParser().parseFromString(s, 'application/xml');
const kids = (n, l) => (n ? Array.from(n.children).filter(c => c.localName === l) : []);
const kid = (n, l) => kids(n, l)[0] || null;
const deep = (n, l) => (n ? Array.from(n.getElementsByTagNameNS('*', l)) : []);
const at = (n, a) => (n ? n.getAttribute(a) : null);
const num = (n, a, d = 0) => { const v = at(n, a); return v == null || v === '' ? d : Number(v); };
const relAttr = (n, name) => { if (!n) return null; for (const a of Array.from(n.attributes)) if (a.localName === name) return a.value; return null; };

/* ---------- culori ---------- */
const SYS = { windowText: '000000', window: 'FFFFFF' };
const PRESET = { black: '000000', white: 'FFFFFF', red: 'FF0000', green: '008000', blue: '0000FF', yellow: 'FFFF00', gray: '808080', orange: 'FFA500' };
function hex2rgb(h) { return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function rgb2hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
  return [h, s, l];
}
function hsl2rgb([h, s, l]) {
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
}

export async function loadPptx(buf) {
  const z = await readZip(buf);
  const urls = [];
  const cache = {};
  const xmlOf = async (name) => { if (!name) return null; if (cache[name] === undefined) { const t = await z.read(name); cache[name] = t ? parse(t) : null; } return cache[name]; };
  const dirOf = (p) => p.slice(0, p.lastIndexOf('/') + 1);
  const resolve = (base, target) => { // ../media/x.png relativ la base
    if (target.startsWith('/')) return target.slice(1);
    const parts = (dirOf(base) + target).split('/'); const out = [];
    for (const p of parts) { if (p === '..') out.pop(); else if (p !== '.') out.push(p); }
    return out.join('/');
  };
  const relsOf = async (part) => {
    const rp = dirOf(part) + '_rels/' + part.split('/').pop() + '.rels'; const d = await xmlOf(rp); const m = {};
    if (d) deep(d, 'Relationship').forEach(r => { m[r.getAttribute('Id')] = { type: r.getAttribute('Type') || '', target: resolve(part, r.getAttribute('Target')), ext: r.getAttribute('TargetMode') === 'External' }; });
    return m;
  };

  // dimensiune + ordinea slide-urilor
  const pres = await xmlOf('ppt/presentation.xml');
  if (!pres) throw new Error('PPTX invalid');
  const sz = deep(pres, 'sldSz')[0];
  const W = px(num(sz, 'cx', 9144000)), H = px(num(sz, 'cy', 5143500));
  const presRels = await relsOf('ppt/presentation.xml');
  let slideParts = deep(pres, 'sldId').map(s => presRels[relAttr(s, 'id')]).filter(Boolean).map(r => r.target);
  if (!slideParts.length) slideParts = z.names.filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/(\d+)\.xml/)[1], 10) - parseInt(b.match(/(\d+)\.xml/)[1], 10));

  // temă
  const themeName = z.names.find(n => /^ppt\/theme\/theme\d+\.xml$/.test(n));
  const theme = themeName ? await xmlOf(themeName) : null;
  const scheme = {};
  if (theme) {
    const cs = deep(theme, 'clrScheme')[0];
    Array.from(cs ? cs.children : []).forEach(c => { const v = c.firstElementChild; if (v) scheme[c.localName] = v.localName === 'sysClr' ? (at(v, 'lastClr') || SYS[at(v, 'val')] || '000000') : at(v, 'val'); });
  }
  const fonts = { major: 'Georgia', minor: 'Arial' };
  if (theme) { const mj = deep(theme, 'majorFont')[0], mn = deep(theme, 'minorFont')[0]; const lat = (n) => n && at(kid(n, 'latin'), 'typeface'); fonts.major = lat(mj) || fonts.major; fonts.minor = lat(mn) || fonts.minor; }

  // master (hartă de culori, stiluri de text)
  const masterName = z.names.find(n => /^ppt\/slideMasters\/slideMaster\d+\.xml$/.test(n));
  const masterDoc = masterName ? await xmlOf(masterName) : null;
  const clrMap = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
  const cm = masterDoc && deep(masterDoc, 'clrMap')[0];
  if (cm) ['bg1', 'tx1', 'bg2', 'tx2'].forEach(k => { if (at(cm, k)) clrMap[k] = at(cm, k); });

  function color(holder) { // holder = element cu copil srgbClr/schemeClr/...
    const c = holder && Array.from(holder.children).find(k => ['srgbClr', 'schemeClr', 'sysClr', 'prstClr'].includes(k.localName));
    if (!c) return null;
    let hex = null;
    if (c.localName === 'srgbClr') hex = at(c, 'val');
    else if (c.localName === 'sysClr') hex = at(c, 'lastClr') || SYS[at(c, 'val')] || '000000';
    else if (c.localName === 'prstClr') hex = PRESET[at(c, 'val')] || '000000';
    else { const n = at(c, 'val'); hex = scheme[clrMap[n] || n] || scheme[n] || null; }
    if (!hex) return null;
    let rgb = hex2rgb(hex), alpha = 1;
    Array.from(c.children).forEach(m => {
      const v = num(m, 'val', 100000) / 100000;
      if (m.localName === 'lumMod' || m.localName === 'lumOff' || m.localName === 'satMod') {
        const hsl = rgb2hsl(rgb);
        if (m.localName === 'lumMod') hsl[2] *= v; else if (m.localName === 'lumOff') hsl[2] += v; else hsl[1] *= v;
        hsl[2] = Math.max(0, Math.min(1, hsl[2])); hsl[1] = Math.max(0, Math.min(1, hsl[1])); rgb = hsl2rgb(hsl);
      } else if (m.localName === 'tint') rgb = rgb.map(x => Math.round(255 - (255 - x) * v));
      else if (m.localName === 'shade') rgb = rgb.map(x => Math.round(x * v));
      else if (m.localName === 'alpha') alpha = v;
    });
    return alpha < 1 ? `rgba(${rgb.join(',')},${alpha})` : `rgb(${rgb.join(',')})`;
  }

  async function mediaUrl(part) {
    const b = await z.readBytes(part); if (!b) return null;
    const ext = part.split('.').pop().toLowerCase();
    const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp' }[ext];
    if (!mime) return null;                               // emf/wmf/tiff nu se pot afișa în browser
    const u = URL.createObjectURL(new Blob([b], { type: mime })); urls.push(u); return u;
  }

  /* ---------- moștenire: layout → master ---------- */
  const inh = {};                                         // cache pe slide
  async function chainFor(slidePart) {
    if (inh[slidePart]) return inh[slidePart];
    const rels = await relsOf(slidePart);
    const lay = Object.values(rels).find(r => /slideLayout$/.test(r.type));
    const layDoc = lay ? await xmlOf(lay.target) : null;
    let masDoc = masterDoc;
    if (lay) { const lr = await relsOf(lay.target); const m = Object.values(lr).find(r => /slideMaster$/.test(r.type)); if (m) masDoc = await xmlOf(m.target) || masDoc; }
    return (inh[slidePart] = { rels, layDoc, masDoc, layPart: lay && lay.target });
  }
  const phOf = (sp) => { const nv = kid(sp, 'nvSpPr') || sp; const ph = deep(nv, 'ph')[0]; return ph ? { type: at(ph, 'type') || 'body', idx: at(ph, 'idx') } : null; };
  function findPh(doc, ph) {
    if (!doc || !ph) return null;
    const all = deep(doc, 'sp').filter(sp => phOf(sp));
    return all.find(sp => ph.idx != null && phOf(sp).idx === ph.idx) || all.find(sp => { const t = phOf(sp).type; return t === ph.type || (ph.type === 'ctrTitle' && t === 'title') || (ph.type === 'subTitle' && t === 'body'); }) || null;
  }
  const xfrmOf = (sp) => { const sppr = kid(sp, 'spPr'); return sppr ? kid(sppr, 'xfrm') : null; };
  function readXfrm(x) {
    if (!x) return null; const off = kid(x, 'off'), ext = kid(x, 'ext');
    if (!off || !ext) return null;
    return { x: num(off, 'x'), y: num(off, 'y'), w: num(ext, 'cx'), h: num(ext, 'cy'), rot: num(x, 'rot'), flipH: at(x, 'flipH') === '1', flipV: at(x, 'flipV') === '1' };
  }

  // dimensiune/stil de text implicit
  function levelStyle(txStyles, kind, lvl) {
    const root = txStyles && kid(txStyles, kind); return root ? kid(root, 'lvl' + (lvl + 1) + 'pPr') : null;
  }
  function defRPrOf(lst, lvl) { const l = lst && kid(lst, 'lvl' + (lvl + 1) + 'pPr'); return l ? kid(l, 'defRPr') : null; }

  /* ---------- text ---------- */
  function fontFamily(face) {
    if (!face) return null;
    const f = face === '+mj-lt' ? fonts.major : face === '+mn-lt' ? fonts.minor : face;
    return `"${f}", system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
  }
  function pick(chain, getter) { for (const c of chain) { if (!c) continue; const v = getter(c); if (v != null && v !== '') return v; } return null; }

  function renderText(txBody, ctx) { // ctx: { styleChain: [lstStyle…], txKind, scale, defColor, fontDefault }
    const box = document.createElement('div'); box.className = 'pp-text';
    const bp = kid(txBody, 'bodyPr');
    const anchor = at(bp, 'anchor') || (ctx.anchor || 't');
    box.style.justifyContent = anchor === 'ctr' ? 'center' : anchor === 'b' ? 'flex-end' : 'flex-start';
    box.style.padding = [num(bp, 'tIns', 45720), num(bp, 'rIns', 91440), num(bp, 'bIns', 45720), num(bp, 'lIns', 91440)].map(v => px(v) + 'px').join(' ');
    if (at(bp, 'wrap') === 'none') box.style.whiteSpace = 'nowrap';
    const fs = kid(bp, 'normAutofit'); const fontScale = fs && at(fs, 'fontScale') ? Number(at(fs, 'fontScale')) / 100000 : 1;
    const ownLst = kid(txBody, 'lstStyle');
    let autoNum = {};
    kids(txBody, 'p').forEach(p => {
      const ppr = kid(p, 'pPr'); const lvl = num(ppr, 'lvl', 0);
      const lvlP = (lst) => (lst ? kid(lst, 'lvl' + (lvl + 1) + 'pPr') : null);
      const pChain = [ppr, lvlP(ownLst), ...ctx.styleChain.map(lvlP), levelStyle(ctx.txStyles, ctx.txKind, lvl)];
      const defR = [ ...[ownLst, ...ctx.styleChain].map(l => defRPrOf(l, lvl)), levelStyle(ctx.txStyles, ctx.txKind, lvl) && kid(levelStyle(ctx.txStyles, ctx.txKind, lvl), 'defRPr') ];
      const d = document.createElement('div'); d.className = 'pp-p';
      const algn = pick(pChain, c => at(c, 'algn'));
      d.style.textAlign = { l: 'left', ctr: 'center', r: 'right', just: 'justify' }[algn] || 'left';
      const marL = px(pick(pChain, c => at(c, 'marL')) ?? 0), indent = px(pick(pChain, c => at(c, 'indent')) ?? 0);
      const spc = (tag) => { const n = pick(pChain, c => kid(c, tag)); if (!n) return null; const pts = kid(n, 'spcPts'), pct = kid(n, 'spcPct'); return pts ? { pts: num(pts, 'val') / 100 } : pct ? { pct: num(pct, 'val') / 100000 } : null; };
      const lnS = spc('lnSpc'), bef = spc('spcBef'), aft = spc('spcAft');
      // mărimea de bază a paragrafului (pentru procente)
      const baseSz = (pick(defR, c => at(c, 'sz')) ?? ctx.fontDefault) / 100 * fontScale;
      if (lnS) d.style.lineHeight = lnS.pct ? String(lnS.pct * 1.2) : (lnS.pts * 1.3333) + 'px'; else d.style.lineHeight = '1.2';
      if (bef) d.style.marginTop = (bef.pts != null ? bef.pts * 1.3333 : baseSz * 1.3333 * bef.pct) + 'px';
      if (aft) d.style.marginBottom = (aft.pts != null ? aft.pts * 1.3333 : baseSz * 1.3333 * aft.pct) + 'px';
      d.style.paddingLeft = marL + 'px'; d.style.textIndent = indent + 'px';
      // buline
      const buNone = pick(pChain, c => kid(c, 'buNone')), buChar = pick(pChain, c => kid(c, 'buChar')), buNum = pick(pChain, c => kid(c, 'buAutoNum'));
      const runs = kids(p, 'r').concat(kids(p, 'fld'));
      const hasText = Array.from(p.children).some(c => ['r', 'fld'].includes(c.localName) && (deep(c, 't')[0] || {}).textContent);
      if (hasText && !buNone && (buChar || buNum)) {
        const bu = document.createElement('span'); bu.className = 'pp-bu';
        bu.style.display = 'inline-block'; bu.style.width = Math.max(Math.abs(indent), 14) + 'px'; bu.style.textIndent = '0';
        autoNum[lvl] = (buNum ? (autoNum[lvl] || 0) + 1 : 0);
        Object.keys(autoNum).forEach(k => { if (Number(k) > lvl) delete autoNum[k]; });
        bu.textContent = buNum ? autoNum[lvl] + '.' : (at(buChar, 'char') || '•');
        const bc = pick(pChain, c => kid(c, 'buClr')); const bcol = bc && color(bc); if (bcol) bu.style.color = bcol;
        d.appendChild(bu);
      } else if (!buNone && !hasText) { /* paragraf gol */ }
      Array.from(p.children).forEach(ch => {
        if (ch.localName === 'br') { d.appendChild(document.createElement('br')); return; }
        if (ch.localName !== 'r' && ch.localName !== 'fld') return;
        const t = (deep(ch, 't')[0] || {}).textContent; if (t == null) return;
        const rpr = kid(ch, 'rPr'); const chain = [rpr, ...defR];
        const sp = document.createElement('span'); sp.textContent = t;
        const size = pick(chain, c => at(c, 'sz')); sp.style.fontSize = ((size != null ? Number(size) : ctx.fontDefault) / 100 * fontScale * 1.3333) + 'px';
        if (pick(chain, c => at(c, 'b')) === '1') sp.style.fontWeight = '700';
        if (pick(chain, c => at(c, 'i')) === '1') sp.style.fontStyle = 'italic';
        const u = pick(chain, c => at(c, 'u')); const st = pick(chain, c => at(c, 'strike'));
        const deco = [(u && u !== 'none') ? 'underline' : '', (st && st !== 'noStrike') ? 'line-through' : ''].filter(Boolean).join(' '); if (deco) sp.style.textDecoration = deco;
        const fill = pick(chain, c => kid(c, 'solidFill')); const col = (fill && color(fill)) || ctx.defColor; if (col) sp.style.color = col;
        const face = pick(chain, c => at(kid(c, 'latin'), 'typeface')); const ff = fontFamily(face || (ctx.txKind === 'titleStyle' ? '+mj-lt' : '+mn-lt')); if (ff) sp.style.fontFamily = ff;
        const bl = pick(chain, c => at(c, 'baseline')); if (bl && Number(bl) !== 0) { sp.style.verticalAlign = Number(bl) > 0 ? 'super' : 'sub'; sp.style.fontSize = (parseFloat(sp.style.fontSize) * .7) + 'px'; }
        d.appendChild(sp);
      });
      const firstRun = d.querySelector('span:not(.pp-bu)'); const bu0 = d.querySelector('.pp-bu');
      if (bu0) { bu0.style.fontSize = (firstRun ? firstRun.style.fontSize : (baseSz * 1.3333) + 'px'); if (firstRun && firstRun.style.fontFamily) bu0.style.fontFamily = firstRun.style.fontFamily; }
      if (!d.textContent) { d.style.minHeight = (baseSz * 1.3333 * 1.2) + 'px'; }
      box.appendChild(d);
    });
    return box;
  }

  /* ---------- fundal, umplere, contur ---------- */
  async function fillCss(sppr, node) { // întoarce { css } pentru solid/gradient/imagine
    if (!sppr) return null;
    if (kid(sppr, 'noFill')) return { none: true };
    const sf = kid(sppr, 'solidFill'); if (sf) return { bg: color(sf) };
    const gf = kid(sppr, 'gradFill');
    if (gf) {
      const stops = deep(gf, 'gs').map(g => `${color(g)} ${num(g, 'pos') / 1000}%`).filter(s => !s.startsWith('null'));
      const lin = kid(gf, 'lin'); const ang = lin ? num(lin, 'ang') / 60000 + 90 : 180;
      if (stops.length > 1) return { bg: `linear-gradient(${ang}deg, ${stops.join(',')})` };
      if (stops.length === 1) return { bg: stops[0].split(' ')[0] };
    }
    return null;
  }
  function lineCss(sppr) {
    const ln = sppr && kid(sppr, 'ln'); if (!ln || kid(ln, 'noFill')) return null;
    const sf = kid(ln, 'solidFill'); const col = sf && color(sf); if (!col) return null;
    const w = Math.max(1, px(num(ln, 'w', 12700))); const dash = kid(ln, 'prstDash');
    return { w, col, dash: dash && at(dash, 'val') !== 'solid' ? 'dashed' : 'solid' };
  }
  const CLIP = {
    triangle: 'polygon(50% 0,100% 100%,0 100%)', rtTriangle: 'polygon(0 0,100% 100%,0 100%)', diamond: 'polygon(50% 0,100% 50%,50% 100%,0 50%)',
    parallelogram: 'polygon(25% 0,100% 0,75% 100%,0 100%)', trapezoid: 'polygon(20% 0,80% 0,100% 100%,0 100%)', pentagon: 'polygon(50% 0,100% 38%,82% 100%,18% 100%,0 38%)',
    hexagon: 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)', rightArrow: 'polygon(0 25%,60% 25%,60% 0,100% 50%,60% 100%,60% 75%,0 75%)',
    leftArrow: 'polygon(100% 25%,40% 25%,40% 0,0 50%,40% 100%,40% 75%,100% 75%)', chevron: 'polygon(0 0,70% 0,100% 50%,70% 100%,0 100%,30% 50%)',
    homePlate: 'polygon(0 0,75% 0,100% 50%,75% 100%,0 100%)', star5: 'polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)',
  };

  /* ---------- randare element ---------- */
  async function renderNode(node, slide, chain, T, parent) {
    const name = node.localName;
    if (name === 'grpSp') {
      const gp = kid(node, 'grpSpPr'); const x = gp && kid(gp, 'xfrm'); const off = kid(x, 'off'), ext = kid(x, 'ext'), co = kid(x, 'chOff'), ce = kid(x, 'chExt');
      let T2 = T;
      if (off && ext && co && ce && num(ce, 'cx') && num(ce, 'cy')) {
        const sx = num(ext, 'cx') / num(ce, 'cx'), sy = num(ext, 'cy') / num(ce, 'cy');
        T2 = { sx: T.sx * sx, sy: T.sy * sy, ox: T.ox + (num(off, 'x') - num(co, 'x') * sx) * T.sx, oy: T.oy + (num(off, 'y') - num(co, 'y') * sy) * T.sy };
      }
      for (const c of Array.from(node.children)) await renderNode(c, slide, chain, T2, parent);
      return;
    }
    if (!['sp', 'pic', 'graphicFrame', 'cxnSp'].includes(name)) return;
    const nv = kid(node, 'nvSpPr') || kid(node, 'nvPicPr') || kid(node, 'nvGraphicFramePr') || kid(node, 'nvCxnSpPr');
    if (nv && at(kid(nv, 'cNvPr'), 'hidden') === '1') return;
    const sppr = kid(node, 'spPr');
    const ph = name === 'sp' ? phOf(node) : null;
    // poziție: a lui → layout → master
    let xf = name === 'graphicFrame' ? readXfrm(kid(node, 'xfrm')) : readXfrm(xfrmOf(node));
    let layPh = null, masPh = null;
    if (ph) { layPh = findPh(chain.layDoc, ph); masPh = findPh(chain.masDoc, ph); if (!xf) xf = readXfrm(layPh && xfrmOf(layPh)) || readXfrm(masPh && xfrmOf(masPh)); }
    if (!xf) return;
    const el = document.createElement('div'); el.className = 'pp-el';
    const L = T.ox + xf.x * T.sx, Tp = T.oy + xf.y * T.sy, Wd = xf.w * T.sx, Ht = xf.h * T.sy;
    el.style.cssText = `left:${px(L)}px;top:${px(Tp)}px;width:${px(Wd)}px;height:${px(Ht)}px;`;
    const tf = []; if (xf.rot) tf.push(`rotate(${xf.rot / 60000}deg)`); if (xf.flipH && name !== 'sp') tf.push('scaleX(-1)'); if (xf.flipV && name !== 'sp') tf.push('scaleY(-1)');
    if (tf.length) el.style.transform = tf.join(' ');

    if (name === 'pic') {
      const bf = kid(node, 'blipFill'); const blip = bf && kid(bf, 'blip'); const rid = relAttr(blip, 'embed');
      const rel = rid && chain.rels[rid]; const url = rel && await mediaUrl(rel.target);
      if (url) {
        const img = document.createElement('img'); img.src = url; img.alt = ''; img.draggable = false;
        const sr = bf && kid(bf, 'srcRect');
        if (sr) {
          const l = num(sr, 'l') / 1000, t = num(sr, 't') / 1000, r = num(sr, 'r') / 1000, b = num(sr, 'b') / 1000;
          const wPct = 100 / Math.max(1, 100 - l - r) * 100, hPct = 100 / Math.max(1, 100 - t - b) * 100;
          img.style.cssText = `position:absolute;width:${wPct}%;height:${hPct}%;left:${-l * wPct / 100}%;top:${-t * hPct / 100}%;max-width:none`;
        } else img.style.cssText = 'width:100%;height:100%;object-fit:fill';
        el.style.overflow = 'hidden'; el.appendChild(img);
      } else { el.classList.add('pp-missing'); el.textContent = 'Imagine'; }
      const lc = lineCss(sppr); if (lc) el.style.outline = `${lc.w}px ${lc.dash} ${lc.col}`;
      parent.appendChild(el); return;
    }

    if (name === 'graphicFrame') {
      const tbl = deep(node, 'tbl')[0];
      if (tbl) {
        const t = document.createElement('table'); t.className = 'pp-table';
        const cols = deep(kid(tbl, 'tblGrid'), 'gridCol').map(g => px(num(g, 'w') * T.sx));
        const cg = document.createElement('colgroup'); cols.forEach(w => { const c = document.createElement('col'); c.style.width = w + 'px'; cg.appendChild(c); }); t.appendChild(cg);
        kids(tbl, 'tr').forEach((tr, ri) => {
          const r = document.createElement('tr'); r.style.height = px(num(tr, 'h') * T.sy) + 'px';
          kids(tr, 'tc').forEach(tc => {
            if (at(tc, 'hMerge') === '1' || at(tc, 'vMerge') === '1') return;
            const c = document.createElement('td'); if (at(tc, 'gridSpan')) c.colSpan = Number(at(tc, 'gridSpan')); if (at(tc, 'rowSpan')) c.rowSpan = Number(at(tc, 'rowSpan'));
            const tcpr = kid(tc, 'tcPr'); const f = tcpr && kid(tcpr, 'solidFill'); if (f) c.style.background = color(f);
            const tb = kid(tc, 'txBody'); if (tb) c.appendChild(renderText(tb, { styleChain: [], txKind: 'otherStyle', txStyles: null, fontDefault: 1800, defColor: null }));
            r.appendChild(c);
          });
          t.appendChild(r);
        });
        el.appendChild(t);
      } else { el.classList.add('pp-missing'); el.textContent = 'Grafic / obiect (neafișat în previzualizare)'; }
      parent.appendChild(el); return;
    }

    // sp / cxnSp
    const geom = sppr && kid(sppr, 'prstGeom'); const prst = geom ? at(geom, 'prst') : 'rect';
    const isLine = name === 'cxnSp' || prst === 'line' || /Connector/.test(prst || '');
    let fill = await fillCss(sppr);
    if (!fill && ph) { const lp = layPh && kid(layPh, 'spPr'), mp = masPh && kid(masPh, 'spPr'); fill = await fillCss(lp) || await fillCss(mp); }
    if (!fill && !ph && name === 'sp') { const st = kid(node, 'style'); const fr = st && kid(st, 'fillRef'); const c = fr && color(fr); if (c && at(fr, 'idx') !== '0') fill = { bg: c }; }
    let lc = lineCss(sppr);
    if (!lc && name !== 'pic') { const st = kid(node, 'style'); const lr = st && kid(st, 'lnRef'); const c = lr && color(lr); if (c && at(lr, 'idx') !== '0' && !(sppr && kid(kid(sppr, 'ln'), 'noFill'))) lc = { w: 1.3, col: c, dash: 'solid' }; }
    if (isLine) {
      const c = lc || { w: 1, col: '#888', dash: 'solid' };
      el.style.height = '0'; el.style.borderTop = `${c.w}px ${c.dash} ${c.col}`;
      if (Ht > Wd * 3) { el.style.width = '0'; el.style.height = px(Ht) + 'px'; el.style.borderTop = '0'; el.style.borderLeft = `${c.w}px ${c.dash} ${c.col}`; }
      parent.appendChild(el); return;
    }
    if (fill && fill.bg) el.style.background = fill.bg;
    if (lc) el.style.border = `${lc.w}px ${lc.dash} ${lc.col}`;
    if (prst === 'ellipse') el.style.borderRadius = '50%';
    else if (prst === 'roundRect') { const av = geom && deep(geom, 'gd')[0]; const adj = av ? Number((at(av, 'fmla') || '').replace(/\D/g, '')) || 16667 : 16667; el.style.borderRadius = (Math.min(px(Wd), px(Ht)) * adj / 100000) + 'px'; }
    else if (CLIP[prst]) { el.style.clipPath = CLIP[prst]; if (lc) el.style.border = '0'; }

    const tb = kid(node, 'txBody');
    if (tb) {
      // lanț de stiluri: layout ph → master ph
      const styleChain = [layPh && kid(kid(layPh, 'txBody'), 'lstStyle'), masPh && kid(kid(masPh, 'txBody'), 'lstStyle')];
      const type = ph ? ph.type : null;
      const isTitle = type === 'title' || type === 'ctrTitle';
      const txKind = isTitle ? 'titleStyle' : (ph && type !== 'sldNum' && type !== 'dt' && type !== 'ftr' ? 'bodyStyle' : 'otherStyle');
      const st = kid(node, 'style'); const fr = st && kid(st, 'fontRef'); const refCol = fr && color(fr);
      const anchorDef = (ph && (kid(kid(layPh, 'txBody'), 'bodyPr') || kid(kid(masPh, 'txBody'), 'bodyPr'))) ? at(kid(kid(layPh, 'txBody'), 'bodyPr') || kid(kid(masPh, 'txBody'), 'bodyPr'), 'anchor') : null;
      const defCol = refCol || (scheme[clrMap.tx1] ? '#' + scheme[clrMap.tx1] : '#000');
      const t = renderText(tb, { styleChain, txKind, txStyles: chain.txStyles, fontDefault: 1800, defColor: defCol, anchor: anchorDef || (isTitle ? 'ctr' : 't') });
      el.appendChild(t);
    }
    parent.appendChild(el);
  }

  async function renderSlide(i) {
    const part = slideParts[i];
    const doc = await xmlOf(part); const chain = await chainFor(part);
    chain.txStyles = chain.txStyles || (chain.masDoc && deep(chain.masDoc, 'txStyles')[0]) || null;
    const root = document.createElement('div'); root.className = 'pp-slide'; root.style.width = W + 'px'; root.style.height = H + 'px';
    // fundal: slide → layout → master
    for (const d of [doc, chain.layDoc, chain.masDoc]) {
      const bg = d && deep(d, 'bg')[0]; if (!bg) continue;
      const bgPr = kid(bg, 'bgPr'); let f = bgPr && await fillCss(bgPr);
      if (!f && bgPr && kid(bgPr, 'blipFill')) {
        const blip = deep(bgPr, 'blip')[0]; const rid = relAttr(blip, 'embed');
        const rels = d === doc ? chain.rels : d === chain.layDoc ? await relsOf(chain.layPart) : null; const rel = rels && rid && rels[rid]; const url = rel && await mediaUrl(rel.target);
        if (url) { root.style.backgroundImage = `url(${url})`; root.style.backgroundSize = '100% 100%'; break; }
      }
      if (!f) { const bref = kid(bg, 'bgRef'); const c = bref && color(bref); if (c) f = { bg: c }; }
      if (f && f.bg) { root.style.background = f.bg; break; }
    }
    if (!root.style.background && !root.style.backgroundImage) root.style.background = '#fff';
    const tree = deep(doc, 'spTree')[0];
    const T = { sx: 1, sy: 1, ox: 0, oy: 0 };
    if (tree) for (const n of Array.from(tree.children)) { try { await renderNode(n, doc, chain, T, root); } catch (e) { console.warn('pptx element', e); } }
    return root;
  }

  return { width: W, height: H, count: slideParts.length, renderSlide, dispose: () => urls.forEach(u => URL.revokeObjectURL(u)) };
}

// Pune un slide randat într-o „scenă” scalată să încapă în gazdă (lățime / „contain”).
export function mountScaled(host, slideEl, W, H, mode = 'width') {
  const stage = document.createElement('div'); stage.className = 'pp-stage';
  const inner = document.createElement('div'); inner.className = 'pp-inner'; inner.appendChild(slideEl); stage.appendChild(inner);
  host.appendChild(stage);
  const fit = () => {
    const bw = host.clientWidth, bh = host.clientHeight;
    const s = mode === 'contain' ? Math.min(bw / W, bh / H) : bw / W;
    if (!isFinite(s) || s <= 0) return;
    inner.style.transform = `scale(${s})`; stage.style.width = (W * s) + 'px'; stage.style.height = (H * s) + 'px';
  };
  fit();
  const ro = new ResizeObserver(fit); ro.observe(host);
  return { stage, fit, destroy: () => { ro.disconnect(); stage.remove(); } };
}
