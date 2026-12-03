import {Buffer} from 'node:buffer';
import {Transform} from 'node:stream';

export class Buf extends Transform {
  constructor(opts = {}) {
    const {errorToThrow, ...others} = opts;
    super(others);
    this.errorToThrow = errorToThrow;
  }

  _transform(chunk, encoding, cb) {
    if (this.errorToThrow) {
      cb(this.errorToThrow);
    } else {
      this.push(chunk, encoding);
      cb();
    }
  }

  /**
   * Read all pending buffers.
   *
   * @returns {Buffer} The data.
   */
  readAll() {
    /** @type {Buffer[]} */
    const bufs = [];
    let buf = undefined;
    while ((buf = this.read())) {
      bufs.push(buf);
    }
    return Buffer.concat(bufs);
  }

  toString(enc = 'utf8') {
    return this.readAll().toString(enc);
  }

  static fromString(str) {
    return new Buf().end(str);
  }

  static fromHex(hex) {
    return new Buf().end(hex, 'hex');
  }
}
