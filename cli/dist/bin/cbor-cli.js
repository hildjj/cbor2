import * as utils from 'cbor2/utils';
import { Command, Option } from 'commander';
import { comment, decode, diagnose, encode } from 'cbor2';
import { Buffer } from 'node:buffer';
import fs from 'node:fs/promises';
import { inspect } from 'node:util';
import path from 'node:path';
import { version } from './version.js';
function readStream(inputStream) {
    return new Promise((resolve, reject) => {
        const input = [];
        inputStream.on('data', data => input.push(data));
        inputStream.on('end', () => resolve(Buffer.concat(input)));
        inputStream.on('error', reject);
    });
}
let count = 0;
function fileName(inp, inputs) {
    let out = '';
    if (inputs.length > 1) {
        if (count > 0) {
            out += '\n';
        }
        out += `# ${inp}\n`;
        count++;
    }
    return out;
}
export class CborCLI extends Command {
    std;
    constructor(options) {
        super('cbor');
        this.std = {
            in: process.stdin,
            out: process.stdout,
            err: process.stderr,
            ...options,
        };
        this.configureOutput({
            writeOut: c => this.std.out.write(c),
            writeErr: c => this.std.err.write(c),
        });
        const helpWidth = options?.helpWidth ?? process.stdout.columns;
        this
            .configureHelp({
            helpWidth,
            showGlobalOptions: true,
            sortOptions: true,
            sortSubcommands: true,
        })
            .option('-o, --output <file>', 'Output file')
            .option('-v, --verbose', 'Verbose output')
            .version(version);
        this
            .command('comment')
            .description('Output the commented version of the CBOR input.')
            .argument('[file...]', 'Input CBOR file', '-')
            .option('-x, --hex <hex bytes>', 'Convert the hex to bytes, then decode.')
            .action(async (inputs, _opts, cmd) => {
            const opts = cmd.optsWithGlobals();
            let out = '';
            for (const inp of inputs) {
                const bytes = await this.#readFile(inp, opts);
                out += fileName(inp, inputs);
                out += comment(bytes);
            }
            await this.#writeFile(out, opts);
        });
        this
            .command('decode')
            .description('Decode the inputs as CBOR.')
            .argument('[file...]', 'Input CBOR file', '-')
            .option('-x, --hex <hex bytes>', 'Convert the hex to bytes, then decode.')
            .option('-j, --json', 'Output as JSON instead of JS.  Loses information.')
            .action(async (inputs, _opts, cmd) => {
            const opts = cmd.optsWithGlobals();
            let out = '';
            for (const inp of inputs) {
                const bytes = await this.#readFile(inp, opts);
                out += fileName(inp, inputs);
                const dec = decode(bytes);
                if (opts.json) {
                    out += JSON.stringify(dec);
                }
                else {
                    out += inspect(dec, {
                        colors: !opts.output && this.std.out.isTTY,
                        depth: Infinity,
                        maxArrayLength: Infinity,
                        maxStringLength: Infinity,
                    });
                }
                out += '\n';
            }
            await this.#writeFile(out, opts);
        });
        this
            .command('diagnose')
            .description('Output the diagnositc version of the CBOR input.')
            .argument('[file...]', 'Input CBOR file', '-')
            .option('-x, --hex <hex bytes>', 'Convert the hex to bytes, then decode.')
            .addOption(new Option('-b, --base64 <string>', 'Convert the base64 to bytes, then decode.').conflicts('hex'))
            .option('-p, --pretty', 'Pretty-print the output')
            .action(async (inputs, _opts, cmd) => {
            const opts = cmd.optsWithGlobals();
            let out = '';
            for (const inp of inputs) {
                const bytes = await this.#readFile(inp, opts);
                out += fileName(inp, inputs);
                out += diagnose(bytes, { pretty: Boolean(opts.pretty) });
                out += '\n';
            }
            await this.#writeFile(out, opts);
        });
        this
            .command('encode')
            .description('Encode to CBOR')
            .argument('[file...]', 'Input JS or JSON file', '-')
            .option('-j, --json <json value>')
            .option('-b, --base64', 'Output as base64 instead of binary')
            .addOption(new Option('-x, --hex', 'Output as hex instead of binary')
            .conflicts('base64'))
            .action(async (inputs, _opts, cmd) => {
            const opts = cmd.optsWithGlobals();
            let obj = undefined;
            if (opts.json) {
                obj = JSON.parse(opts.json);
                inputs = [''];
            }
            for (const inp of inputs) {
                if (inp) {
                    if (inp.endsWith('.json')) {
                        const src = await fs.readFile(inp, 'utf8');
                        obj = JSON.parse(src);
                    }
                    else if (inp.match(/\.[cm]?js$/)) {
                        obj = await import(path.resolve(inp));
                    }
                    else {
                        throw new Error(`Unknown file type for "${inp}"`);
                    }
                }
                let enc = encode(obj);
                if (opts.hex) {
                    enc = utils.u8toHex(enc);
                    enc += '\n';
                }
                else if (opts.base64) {
                    enc = utils.u8toBase64(enc);
                    enc += '\n';
                }
                if (opts.output) {
                    await fs.writeFile(opts.output, enc);
                }
                else {
                    this.std.out.write(enc);
                }
            }
        });
    }
    async #readFile(inp, opts) {
        if (opts.hex) {
            return utils.hexToU8(opts.hex.replaceAll(/\s+/g, ''));
        }
        else if (opts.base64) {
            return utils.base64ToU8(opts.base64.replaceAll(/\s+/g, ''));
        }
        else if (inp === '-') {
            return readStream(this.std.in);
        }
        return fs.readFile(inp);
    }
    async #writeFile(out, opts, enc = 'utf8') {
        if (opts?.output) {
            await fs.writeFile(opts.output, out, enc);
        }
        else {
            this.std.out.write(out);
        }
    }
}
