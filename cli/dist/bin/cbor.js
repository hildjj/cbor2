#!/usr/bin/env node
import { CborCLI } from './cbor-cli.js';
const program = new CborCLI();
try {
    await program.parseAsync();
}
catch (e) {
    if (!program.opts().verbose &&
        Object.prototype.hasOwnProperty.call(e, 'message')) {
        console.log(e.message);
    }
    else {
        console.log(e);
    }
}
