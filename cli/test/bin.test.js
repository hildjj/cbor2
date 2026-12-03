import {after, before, test} from 'node:test';
import {Buf} from './utils.js';
import {CborCLI} from '../dist/bin/cbor-cli.js';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';

let tmp = '';

before(async () => {
  tmp = await fs.mkdtemp(path.join(tmpdir(), 'cbor-cli-'));
});

after(async () => {
  await fs.rm(tmp, {
    force: true,
    recursive: true,
  });
});

function fix(fn) {
  return path.resolve(import.meta.dirname, 'fixtures', fn);
}

const a = [process.argv0, 'cbor'];

test('cli', () => {
  test('unknown opt', async t => {
    const out = new Buf();
    const err = new Buf();
    const cli = new CborCLI({out, err}).exitOverride();
    assert(cli);

    await t.assert.rejects(
      () => cli.parseAsync([...a, '--DOESNOTEXIST']),
      {code: 'commander.unknownOption'}
    );
    t.assert.equal(err.toString(), "error: unknown option '--DOESNOTEXIST'\n");
  });

  test('help', async t => {
    const out = new Buf();
    const err = new Buf();
    const cli = new CborCLI({out, err, helpWidth: 80});
    cli.exitOverride();
    assert(cli);

    await assert.rejects(() => cli.parseAsync([...a, '-h']), {code: 'commander.helpDisplayed'});

    t.assert.snapshot(out.toString());
    t.assert.snapshot(err.toString());
  });

  test('encode', async t => {
    const out = new Buf();
    const cli = new CborCLI({out});
    await cli.parseAsync([...a, 'encode', '-x', fix('test.js')]);
    t.assert.snapshot(out.toString());

    await cli.parseAsync([...a, 'encode', '-b', fix('test.json')]);
    t.assert.snapshot(out.toString());

    t.assert.rejects(
      () => cli.parseAsync([...a, 'encode', 'foo.NOT_UNDERSTOOD']),
      {message: 'Unknown file type for "foo.NOT_UNDERSTOOD"'}
    );

    const tmpEncode = path.resolve(tmp, 'encode.cbor');
    await cli.parseAsync([...a, 'encode', '-j', '{"a": null}', '-o', tmpEncode]);
  });

  test('decode stdin', async t => {
    const stdin = Buf.fromHex('a26764656661756c74a1636261726362617a63666f6f0c');
    const out = new Buf();
    const cli = new CborCLI({in: stdin, out});
    await cli.parseAsync([...a, 'decode']);
    t.assert.snapshot(out.toString());
  });

  test('decode files', async t => {
    const out = new Buf();
    const cli = new CborCLI({out});
    await cli.parseAsync([...a, 'decode', fix('test.cbor')]);
    t.assert.snapshot(out.toString());

    await cli.parseAsync([...a, 'decode', fix('test.cbor'), fix('foo.cbor')]);
    const expected = out.toString().replaceAll(import.meta.dirname, 'TEST_DIR');
    t.assert.snapshot(expected);

    const tmpDecode = path.resolve(tmp, 'decode.js');
    await cli.parseAsync([...a, 'decode', fix('test.cbor'), '--json', '-o', tmpDecode]);
    t.assert.snapshot(await fs.readFile(tmpDecode, 'utf8'));
  });

  test('comment', async t => {
    const out = new Buf();
    const cli = new CborCLI({out});
    await cli.parseAsync([...a, 'comment', fix('test.cbor')]);
    t.assert.snapshot(out.toString());
    const tmpComment = path.resolve(tmp, 'test.comment');
    await cli.parseAsync([...a, 'comment', fix('test.cbor'), '-o', tmpComment]);
    t.assert.snapshot(await fs.readFile(tmpComment, 'utf8'));
  });

  test('diagnose', async t => {
    const out = new Buf();
    const cli = new CborCLI({out});
    await cli.parseAsync([
      ...a,
      'diagnose',
      '-x',
      'a26764656661756c74a1636261726362617a63666f6f0c',
    ]);
    t.assert.snapshot(out.toString());

    await cli.parseAsync([
      ...a,
      'diagnose',
      '-b',
      'omdkZWZhdWx0oWNiYXJjYmF6Y2Zvbww=',
    ]);
    t.assert.snapshot(out.toString());
  });
});
