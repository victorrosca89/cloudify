// scan.js — scanare QR din site (cameră sau poză).
// Merge pe telefon și pe PC: BarcodeDetector când browserul îl are, altfel cititorul QR propriu (qrdecode.js).
import * as ui from './ui.js';

// QR-ul Cloudify conține linkul de partajare (…/shrid=123456789). Acceptăm și un ShareID gol de 9 cifre.
export function shareIdFromText(txt) {
  const t = String(txt || '');
  let m = t.match(/shrid=(\d{9})(?!\d)/);
  if (m) return m[1];
  m = t.trim().match(/^(\d{9})$/);
  return m ? m[1] : null;
}

// Decodorul: BarcodeDetector nativ când există, altfel cititorul propriu (qrdecode.js) — merge și pe PC (Windows/Linux).
let decoderPromise = null;
export function getDecoder() {
  if (!decoderPromise) decoderPromise = (async () => {
    let native = null;
    if ('BarcodeDetector' in window) {
      try {
        const formats = BarcodeDetector.getSupportedFormats ? await BarcodeDetector.getSupportedFormats() : ['qr_code'];
        if (formats.includes('qr_code')) native = new BarcodeDetector({ formats: ['qr_code'] });
      } catch { native = null; }
    }
    const { decodeQr } = await import('./qrdecode.js');
    const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    const builtin = (src) => {
      const w = src.videoWidth || src.naturalWidth || src.width, h = src.videoHeight || src.naturalHeight || src.height;
      if (!w || !h) return null;
      const k = Math.min(1, 960 / Math.max(w, h));
      cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      g.drawImage(src, 0, 0, cv.width, cv.height);
      return decodeQr(g.getImageData(0, 0, cv.width, cv.height));
    };
    return {
      name: native ? 'native+builtin' : 'builtin',
      decode: async (src) => {
        if (native) { try { const r = await native.detect(src); if (r.length) return r[0].rawValue; } catch { /* trecem la cititorul propriu */ } }
        return builtin(src);
      },
    };
  })();
  return decoderPromise;
}

// Deschide scanerul. onResult(shareId) se apelează o singură dată, după care fereastra se închide.
export async function openScanner({ onResult }) {
  const body = ui.el('div', { class: 'stack scan-body' });
  const status = ui.el('p', { class: 'muted', style: 'text-align:center;margin:0', text: 'Pornesc camera…' });
  const videoWrap = ui.el('div', { class: 'scan-video' });
  const video = ui.el('video', { attrs: { playsinline: 'true', muted: 'true', autoplay: 'true' } });
  video.muted = true;
  videoWrap.appendChild(video);
  videoWrap.appendChild(ui.el('i', { class: 'scan-frame' }));
  body.append(videoWrap, status);

  let stream = null, stopped = false, timer = null;
  const stop = () => {
    stopped = true; clearTimeout(timer);
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null;
  };
  const modal = ui.openModal({ title: 'Scanează codul QR', body, onClose: stop });

  const found = (text) => {
    const sid = shareIdFromText(text);
    if (!sid) { status.textContent = 'Acesta nu e un cod QR Cloudify. Mai încearcă.'; return false; }
    stop(); modal.close(); onResult(sid); return true;
  };

  const decoder = await getDecoder();

  // scanare dintr-o poză (ex. captură de ecran)
  const pick = ui.el('input', { attrs: { type: 'file', accept: 'image/*', hidden: 'true' } });
  const pickBtn = ui.el('button', { class: 'btn btn-sm', type: 'button', onclick: () => pick.click() }, [ui.icon('upload', { size: 16 }), document.createTextNode('Alege o poză cu QR')]);
  pick.addEventListener('change', async () => {
    const file = pick.files && pick.files[0]; pick.value = '';
    if (!file) return;
    try {
      const bmp = await createImageBitmap(file);
      const text = await decoder.decode(bmp);
      if (!text) { status.textContent = 'N-am găsit niciun cod QR în poză.'; return; }
      found(text);
    } catch { status.textContent = 'Nu am putut citi poza.'; }
  });
  body.append(ui.el('div', { style: 'text-align:center' }, [pickBtn, pick]));

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    videoWrap.remove(); status.textContent = 'Camera nu e disponibilă aici. Poți alege o poză cu codul QR.';
    return modal;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    if (stopped) { stream.getTracks().forEach(t => t.stop()); return modal; }
    video.srcObject = stream;
    await video.play().catch(() => {});
    status.textContent = 'Îndreaptă camera spre codul QR.';
    const tick = async () => {
      if (stopped) return;
      try { if (video.readyState >= 2) { const text = await decoder.decode(video); if (text && found(text)) return; } } catch { /* următorul cadru */ }
      timer = setTimeout(tick, 220);
    };
    tick();
  } catch (e) {
    videoWrap.remove();
    status.textContent = (e && e.name === 'NotAllowedError')
      ? 'Nu am acces la cameră. Permite camera în browser sau alege o poză cu codul QR.'
      : 'Nu am putut porni camera. Poți alege o poză cu codul QR.';
  }
  return modal;
}
