// live.js — date „live”: arată pe loc ce are în cache, aduce versiunea nouă în fundal și o reîmprospătează singur
// la intervale (doar cât ecranul e vizibil). Se redesenează DOAR dacă s-a schimbat ceva (fără „clipiri”).
const store = new Map();
export const peek = (key) => store.get(key);
export const put = (key, value) => { store.set(key, value); };
export const forget = (prefix) => { for (const k of Array.from(store.keys())) if (k.startsWith(prefix)) store.delete(k); };

export function live({ key, load, render, every = 0, host = null, onError = null }) {
  let last = null, stopped = false, busy = false, timer = null;
  const alive = () => !host || host.isConnected;
  const apply = (data, fromCache) => {
    const sig = JSON.stringify(data);
    if (sig === last) return;
    last = sig; render(data, fromCache);
  };
  async function run() {
    if (stopped || busy) return;
    busy = true;
    try { const d = await load(); store.set(key, d); if (!stopped) apply(d, false); }
    catch (e) { if (!stopped && last === null && onError) onError(e); }
    finally { busy = false; }
  }
  function stop() { stopped = true; clearInterval(timer); document.removeEventListener('visibilitychange', onVis); }
  function onVis() { if (stopped) return; if (!alive()) { stop(); return; } if (!document.hidden) run(); }
  const cached = store.get(key);
  if (cached !== undefined) apply(cached, true);
  run();
  if (every) timer = setInterval(() => { if (!alive() && host) { stop(); return; } if (!document.hidden) run(); }, every);
  document.addEventListener('visibilitychange', onVis);
  return { refresh: run, stop, hasCache: cached !== undefined };
}
