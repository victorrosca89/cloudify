// zip.js — cititor ZIP minimal (DOCX/XLSX/PPTX sunt arhive ZIP). Folosește DecompressionStream (nativ în browser).
export async function readZip(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Arhivă invalidă');
  const total = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const entries = {};
  for (let n = 0; n < total; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nlen));
    entries[name] = { method, csize, off };
    p += 46 + nlen + elen + clen;
  }
  const readBytes = async (name) => {
    const e = entries[name]; if (!e) return null;
    const lnlen = dv.getUint16(e.off + 26, true), lelen = dv.getUint16(e.off + 28, true);
    const start = e.off + 30 + lnlen + lelen, data = u8.subarray(start, start + e.csize);
    if (e.method === 0) return data.slice();
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  };
  const read = async (name) => { const b = await readBytes(name); return b ? new TextDecoder().decode(b) : null; };
  return { names: Object.keys(entries), read, readBytes };
}
