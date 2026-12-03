import {
  base64UrlToU8,
  u8toBase64url,
} from 'cbor2/utils';

/**
 * Compress a string using DEFLATE.
 *
 * @param {string} txt Input.
 * @returns {string} Compressed.
 */
export async function compressString(txt) {
  const te = new TextEncoderStream();
  const rd = te.readable.pipeThrough(new CompressionStream('deflate'));
  const w = te.writable.getWriter();
  await w.write(txt);
  await w.close();
  const r = new Response(rd);
  return u8toBase64url(await r.arrayBuffer());
}

/**
 * Decompress a string using DEFLATE.
 *
 * @param {string} compressed Compressed string.
 * @returns {string} Uncompressed string.
 */
export async function decompressString(compressed) {
  let b64 = compressed.replace(/[_-]/g, s => (base64UrlToU8[s] ?? s));
  while (b64.length % 4) {
    b64 += '=';
  }
  const resp = await fetch(`data:text/javascript;base64,${b64}`);
  const dec = resp.body?.pipeThrough(new DecompressionStream('deflate'));
  const res = new Response(dec);
  return res.text();
}
