import * as T from '../../vendor/three.module.js';
/**
 * Reads the sculpted figures (tools/figure, tools/whale): a few facts, then columns of differences to the vertex before; the wide ones keep their low and high bytes apart. That packs well.
 * columns: how many narrow ones there are. The first three are the normal, what the others mean is known to whoever asks.
 */
export async function unpack(answer, columns) {
  if (!answer.ok) throw new Error(`${answer.status} ${answer.url}`); const data = await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), bytes = new Uint8Array(data), n = new DataView(data).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n))), { count, low, size } = info; let at = 4 + n;
  const wide = (columns, rows) => { const all = columns * rows, out = new Uint16Array(all); for (let c = 0, i = 0; c < columns; c++) for (let r = 0, sum = 0; r < rows; r++, i++) out[i] = sum = (sum + bytes[at + i] + (bytes[at + all + i] << 8)) & 65535; at += all * 2; return out; };
  const narrow = (columns, rows) => { const out = new Uint8Array(columns * rows); for (let c = 0, i = 0; c < columns; c++) for (let r = 0, sum = 0; r < rows; r++, i++) out[i] = sum = (sum + bytes[at + i]) & 255; at += out.length; return out; };
  const a = wide(5, count), b = narrow(columns, count), geometry = new T.BufferGeometry(), put = (name, array, items, normal, fill) => { for (let r = 0; r < count; r++) for (let c = 0; c < items; c++) array[r * items + c] = fill(c, r); geometry.setAttribute(name, new T.BufferAttribute(array, items, normal)); };
  put('position', new Float32Array(count * 3), 3, false, (c, r) => low[c] + a[c * count + r] / 65535 * size[c]); put('uv', new Float32Array(count * 2), 2, false, (c, r) => a[(3 + c) * count + r] / 65535); put('normal', new Float32Array(count * 3), 3, false, (c, r) => (b[c * count + r] << 24 >> 24) / 127); geometry.setIndex(new T.BufferAttribute(wide(1, info.index), 1));
  return { info, geometry, count, b, put };
}
