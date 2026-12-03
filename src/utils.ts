declare function atob(encodedString: string): string;
declare function btoa(u8asString: string): string;

/**
 * These are all internal utility functions for cbor2.  They are only exported
 * so that the web playground can use them.
 *
 * NO API backward compatibility is promised for these functions.  They are
 * not a part of the public interface, and changes here will not affect the
 * semver status of a changeset.  Use at your own risk.
 * @module
 */

export const CBOR_RANGES = Symbol('CBOR_RANGES');
export type CborRange = [start: number, len: number, string?];
export type Range8Array = Uint8Array & {
  [CBOR_RANGES]?: CborRange[];
};

/**
 * Set the ranges as a hidden property.
 * @param u8 Buffer.
 * @param ranges Ranges.
 */
export function setRanges(u8: Range8Array, ranges: CborRange[]): void {
  Object.defineProperty(u8, CBOR_RANGES, {
    configurable: false,
    enumerable: false,
    writable: false,
    value: ranges,
  });
}

/**
 * Get the ranges.
 *
 * @param u8 Buffer.
 * @returns Ranges.
 * @private
 */
export function getRanges(u8: Range8Array): CborRange[] | undefined {
  return u8[CBOR_RANGES];
}

/**
 * Does this have ranges?
 *
 * @param u8 Buffer.
 * @returns True if so.
 * @private
 */
export function hasRanges(u8: Range8Array): boolean {
  return getRanges(u8) !== undefined;
}

/**
 * I *think* this is doing caching.  No idea what I was thinking, but don't
 * touch it until you understand it.
 *
 * @param u8 Original.
 * @param begin Offset.
 * @param end End of subarray.
 * @returns A subarray with some stuff set on it.
 * @private
 */
export function subarrayRanges(
  u8: Range8Array,
  begin = 0,
  end = u8.length - 1
): Range8Array {
  const ret = u8.subarray(begin, end);
  const ranges = getRanges(u8);
  if (ranges) {
    const rng: CborRange[] = [];
    for (const r of ranges) {
      if ((r[0] >= begin) && ((r[0] + r[1]) <= end)) {
        const s: CborRange = [...r];
        s[0] -= begin;
        rng.push(s);
      }
    }
    if (rng.length) {
      setRanges(ret, rng);
    }
  }
  return ret;
}

/**
 * Convert hex string to Uint8Array, using native implementation.
 *
 * @param str Hex string.
 * @returns Array with contents decoded as hex from str.
 */
export function hexToU8native(str: string): Uint8Array {
  return Uint8Array.fromHex(str);
}

/**
 * Convert hex string to Uint8Array, using polyfill.
 *
 * @param str Hex string.
 * @returns Array with contents decoded as hex from str.
 */
export function hexToU8fallback(str: string): Uint8Array {
  let len = Math.ceil(str.length / 2);
  const res = new Uint8Array(len);
  len--;
  for (let end = str.length, start = end - 2;
    end >= 0;
    end = start, start -= 2, len--
  ) {
    res[len] = parseInt(str.substring(start, end), 16);
  }

  return res;
}

/**
 * Convert hex string to Uint8Array.
 *
 * @param str Hex string.
 * @returns Array with contents decoded as hex from str.
 */
export const hexToU8 = (typeof Uint8Array.fromHex === 'function') ?
  /* c8 ignore next */ hexToU8native :
  /* c8 ignore next */ hexToU8fallback;

/**
 * Convert a Uint8Array to a hex string, using native implementation.
 *
 * @param u8 Array to convert.
 * @returns Hex string.
 */
export function u8toHexNative(u8: Uint8Array): string {
  return u8.toHex();
}

/**
 * Convert a Uint8Array to a hex string, using polyfill.
 *
 * @param u8 Array to convert.
 * @returns Hex string.
 */
export function u8toHexFallback(u8: Uint8Array): string {
  // Fallback for when toHex isn't available
  return u8.reduce((t, v) => t + v.toString(16).padStart(2, '0'), '');
}

/**
 * Convert a Uint8Array to a hex string.
 *
 * @param u8 Array to convert.
 * @returns Hex string.
 */
export const u8toHex = (typeof Uint8Array.prototype.toHex === 'function') ?
  /* c8 ignore next */ u8toHexNative :
  /* c8 ignore next */ u8toHexFallback;

/**
 * Concatenate multiple Uint8Arrays into a single buffer.
 *
 * @param u8s Zero or more arrays to concatenate.
 * @returns Combined array.
 * @throws If some of the u8s aren't Uint8Arrays.
 * @private
 */
export function u8concat(u8s: Range8Array[]): Range8Array {
  const sz = u8s.reduce((t, v) => t + v.length, 0);
  const ranged = u8s.some(v => hasRanges(v));
  const ranges: CborRange[] = [];
  const ret = new Uint8Array(sz);
  let len = 0;
  for (const u8 of u8s) {
    if (!(u8 instanceof Uint8Array)) {
      throw new TypeError(`Invalid array: ${u8}`);
    }
    ret.set(u8, len);
    if (ranged) {
      const rgs: CborRange[] = u8[CBOR_RANGES] ?? [[0, u8.length]];
      for (const r of rgs) {
        r[0] += len;
      }
      ranges.push(...rgs);
    }
    len += u8.length;
  }
  if (ranged) {
    setRanges(ret, ranges);
  }
  return ret;
}

/**
 * Convert from Base64 to bytes using native implementation.
 *
 * @param base64 Base64-encoded string.
 * @returns String decoded into bytes.
 */
export function base64ToU8Native(base64: string): Uint8Array {
  return Uint8Array.fromBase64(base64);
}

/**
 * Convert from Base64 to bytes in an unexciting way.
 * From https://developer.mozilla.org/en-US/docs/Glossary/Base64
 * which goes through an intermediate string form.  Bleh.
 *
 * @param base64 Base64-encoded string.
 * @returns String decoded into bytes.
 */
export function base64ToU8Fallback(base64: string): Uint8Array {
  const binString = atob(base64);
  return Uint8Array.from(
    binString,
    (m: string): number => m.codePointAt(0) as number
  );
}

/**
 * Convert from Base64 to bytes.
 *
 * @param base64 Base64-encoded string.
 * @returns String decoded into bytes.
 */
export const base64ToU8 = (typeof Uint8Array.fromBase64 === 'function') ?
  /* c8 ignore next */ base64ToU8Native :
  /* c8 ignore next */ base64ToU8Fallback;

export const base64UrlToBytes = base64ToU8;

/**
 * Convert bytes to base64, using the modern approach.
 *
 * @param u8 Array of bytes.
 * @returns Base64.
 */
export function u8toBase64Native(u8: Uint8Array): string {
  return u8.toBase64();
}

/**
 * Convert bytes to base64 using a slower fallback.
 *
 * @param u8 Array of bytes.
 * @returns Base64.
 */
export function u8toBase64Fallback(u8: Uint8Array): string {
  return btoa(String.fromCharCode(...u8));
}

/**
 * Convert bytes to base64, using the best available approach.
 *
 * @param u8 Array of bytes.
 * @returns Base64.
 */
export const u8toBase64 = (typeof Uint8Array.prototype.toBase64 === 'function') ?
  /* c8 ignore next */ u8toBase64Native :
  /* c8 ignore next */ u8toBase64Fallback;

const notUrlToUrl: {
  [key: string]: string;
} = {
  '+': '-',
  '/': '_',
};

/**
 * Convert bytes to base64URL.
 *
 * @param u8 Bytes to convert.
 * @returns Base64url.
 */
export function u8toBase64url(u8: Uint8Array): string {
  const bu = u8toBase64(u8)
    .replace(/[+/]/g, m => notUrlToUrl[m]);
  let i = bu.length - 1;
  while ((i >= 0) && (bu[i] === '=')) {
    i--;
  }
  return bu.slice(0, i + 1);
}

const urlToNotUrl: {
  [key: string]: string;
} = {
  '-': '+',
  '_': '/',
};

/**
 * Decode Base64url string to bytes.
 *
 * @param base64url Base64url-encoded string.
 * @returns Bytes.
 */
export function base64UrlToU8(base64url: string): Uint8Array {
  const s = base64url.replace(/[_-]/g, (m: string) => urlToNotUrl[m]);
  return base64ToU8(s.padEnd(Math.ceil(s.length / 4) * 4, '='));
}

/**
 * Is the current system big-endian?  Tested for, rather than using a node
 * built-in.
 *
 * @returns True if system is big-endian.
 */
export function isBigEndian(): boolean {
  const array = new Uint8Array(4);
  const view = new Uint32Array(array.buffer);
  return !((view[0] = 1) & array[0]);
}

/**
 * Convert a string to a U+xxxx notation for debugging.
 *
 * @param str String to convert.
 * @returns "U+0000 U+0001".
 */
export function stringToHex(str: string): string {
  let res = '';
  for (const c of str) {
    const cp = c
      .codePointAt(0)
      ?.toString(16)
      .padStart(4, '0');
    if (res) {
      res += ', ';
    }
    res += `U+${cp}`;
  }
  return res;
}

/**
 * Convert bigendian bytes to an unsigned bigint, using the surprisingly-fast
 * approach of converting to hex first.
 *
 * @param buf Buffer to convert.
 * @returns BigInt version of buf.
 */
export function u8toUBigIntHex(buf: Uint8Array): bigint {
  if (buf.length === 0) {
    return 0n;
  }
  // eslint-disable-next-line prefer-template
  return BigInt('0x' + buf.toHex());
}

/**
 * Convert bigendian bytes to a bigint, using a DataView, which is
 * faster than going a byte at a time, but a lot slower than the toHex
 * approach.
 *
 * @param buf Buffer to convert.
 * @returns BigInt version of buf.
 */
export function u8toUBigIntDV(buf: Uint8Array): bigint {
  const len = buf.byteLength;
  const fast = len - (len % 8);
  const dv = new DataView(buf.buffer, buf.byteOffset, len);
  let bi: number | bigint = 0n;
  let i = 0;

  for (; i < fast; i += 8) {
    bi = (bi << 64n) | dv.getBigUint64(i, false);
  }
  for (; i < len; i++) {
    bi = (bi << 8n) | BigInt(buf[i]);
  }
  return bi;
}

/**
 * Convert bigendian bytes to a bigint.
 *
 * @param buf Buffer to convert.
 * @returns BigInt version of buf.
 */
export const u8toUBigInt = (typeof Uint8Array.prototype.toHex === 'function') ?
  /* c8 ignore next */ u8toUBigIntHex :
  /* c8 ignore next */ u8toUBigIntDV;
