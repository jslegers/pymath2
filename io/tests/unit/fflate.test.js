/** The fflate API and compressed writing, checked against node:zlib. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import * as fflate from '../../src/fflate.js';
import { compress, decompress } from '../../src/compression.js';
import * as files from '../../src/files.js';
import * as nodeIO from '../../src/node/io.js';

/** Larger than fflate's in-thread shortcuts (512 kB for streams of work), so async uses workers. */
const data = new Uint8Array(Buffer.from(Array.from({ length: 60_000 }, (_, i) => `${i},value ${(i * 7919) % 1009}\n`).join('')));
const same = (actual, expected = data) => assert.ok(Buffer.from(actual).equals(Buffer.from(expected)), 'bytes differ');
const kinds = [
  // [fflate compress name, fflate decompress name, node compress, node decompress]
  ['deflate', 'inflate', zlib.deflateRawSync, zlib.inflateRawSync, 'Deflate', 'Inflate'],
  ['gzip', 'gunzip', zlib.gzipSync, zlib.gunzipSync, 'Gzip', 'Gunzip'],
  ['zlib', 'unzlib', zlib.deflateSync, zlib.inflateSync, 'Zlib', 'Unzlib'],
];
const join = (chunks) => Buffer.concat(chunks);
const pieces = () => [data.slice(0, 100_000), data.slice(100_000, 400_000), data.slice(400_000)];

test('sync functions interoperate with node:zlib at several levels', () => {
  for (const [pack, unpack, nodePack, nodeUnpack] of kinds) {
    for (const level of [0, 1, 6, 9]) {
      same(nodeUnpack(fflate[`${pack}Sync`](data, { level })));
      same(fflate[`${unpack}Sync`](new Uint8Array(nodePack(data, { level }))));
      same(fflate.decompressSync(fflate[`${pack}Sync`](data, { level })));
    }
  }
  same(zlib.gunzipSync(fflate.compressSync(data, { mtime: 0, filename: 'data.csv', mem: 4 })));
});

test('streaming classes accept data in chunks', () => {
  for (const [, , , nodeUnpack, Pack, Unpack] of kinds) {
    for (const Reader of [fflate[Unpack], fflate.Decompress]) {
      const packed = [];
      const writer = new fflate[Pack]({ level: 6 }, (chunk) => packed.push(chunk));
      pieces().forEach((piece, i) => writer.push(piece, i === 2));
      same(nodeUnpack(join(packed)));

      const out = [];
      const reader = new Reader((chunk) => out.push(chunk));
      const compressed = new Uint8Array(join(packed));
      reader.push(compressed.slice(0, 1000));
      reader.push(compressed.slice(1000), true);
      same(join(out));
    }
  }
});

test('async functions run in worker threads', async () => {
  for (const [pack, unpack, , nodeUnpack] of kinds) {
    const packed = await promisify(fflate[pack])(data.slice(), { level: 6, consume: true });
    same(nodeUnpack(packed));
    same(await promisify(fflate[unpack])(packed.slice()));
    same(await promisify(fflate.decompress)(packed));
  }
  same(zlib.gunzipSync(await promisify(fflate.compress)(data.slice())));
  await assert.rejects(promisify(fflate.gunzip)(new Uint8Array([1, 2, 3, 4])), /invalid gzip/);
});

/** Feed an async stream and collect everything it emits. */
function drain(Stream, chunks, options) {
  return new Promise((resolve, reject) => {
    const out = [];
    const done = (error, chunk, final) => {
      if (error) return reject(error);
      out.push(chunk);
      if (final) resolve(new Uint8Array(join(out)));
    };
    const stream = options ? new Stream(options, done) : new Stream(done);
    chunks.forEach((chunk, i) => stream.push(chunk, i === chunks.length - 1));
  });
}

test('async streaming classes run in worker threads', async () => {
  for (const [, , , nodeUnpack, Pack, Unpack] of kinds) {
    const packed = await drain(fflate[`Async${Pack}`], pieces(), { level: 6 });
    same(nodeUnpack(packed));
    same(await drain(fflate[`Async${Unpack}`], [packed.slice()]));
    same(await drain(fflate.AsyncDecompress, [packed]));
  }
});

const tree = () => ({ 'readme.txt': fflate.strToU8('hello'), data: { 'big.csv': data.slice(), 'raw.bin': [data.slice(0, 50), { level: 0 }] } });

function checkEntries(entries) {
  assert.equal(fflate.strFromU8(entries['readme.txt']), 'hello');
  same(entries['data/big.csv']);
  same(entries['data/raw.bin'], data.slice(0, 50));
}

test('zip archives, sync and async', async () => {
  checkEntries(fflate.unzipSync(fflate.zipSync(tree(), { comment: 'io' })));
  checkEntries(await promisify(fflate.unzip)(await promisify(fflate.zip)(tree(), {})));
  const only = fflate.unzipSync(fflate.zipSync(tree()), { filter: (file) => file.name.endsWith('.txt') });
  assert.deepEqual(Object.keys(only), ['readme.txt']);
  assert.throws(() => fflate.unzipSync(data.slice(0, 100)), /invalid zip/);
});

test('zip archives, streaming', async () => {
  const chunks = [];
  await new Promise((resolve, reject) => {
    const archive = new fflate.Zip((error, chunk, final) => {
      if (error) return reject(error);
      chunks.push(chunk);
      if (final) resolve();
    });
    for (const [name, Entry] of [['a', fflate.ZipPassThrough], ['b', fflate.ZipDeflate], ['c', fflate.AsyncZipDeflate]]) {
      const entry = new Entry(name);
      archive.add(entry);
      entry.push(data.slice(), true);
    }
    archive.end();
  });
  const bytes = new Uint8Array(join(chunks));
  for (const entry of Object.values(fflate.unzipSync(bytes))) same(entry);

  for (const Decoder of [fflate.UnzipInflate, fflate.AsyncUnzipInflate]) {
    const seen = {};
    await new Promise((resolve, reject) => {
      let pending = 3;
      const unzip = new fflate.Unzip((file) => {
        const out = [];
        file.ondata = (error, chunk, final) => {
          if (error) return reject(error);
          out.push(chunk);
          if (final) {
            seen[file.name] = join(out);
            if (!--pending) resolve();
          }
        };
        file.start();
      });
      unzip.register(fflate.UnzipPassThrough);
      unzip.register(Decoder);
      unzip.push(bytes, true);
    });
    assert.deepEqual(Object.keys(seen).sort(), ['a', 'b', 'c']);
    Object.values(seen).forEach((entry) => same(entry));
  }
});

test('UTF-8 and Latin-1 helpers, including streams', () => {
  const text = 'héllo € 𝄞';
  same(fflate.strToU8(text), Buffer.from(text));
  assert.equal(fflate.strFromU8(fflate.strToU8(text)), text);
  assert.equal(fflate.strFromU8(fflate.strToU8('é', true), true), 'é');
  const bytes = [];
  const encoder = new fflate.EncodeUTF8((chunk) => bytes.push(chunk));
  encoder.push(text.slice(0, 3));
  encoder.push(text.slice(3), true);
  let decoded = '';
  const decoder = new fflate.DecodeUTF8((chunk) => { decoded += chunk; });
  for (const byte of join(bytes)) decoder.push(new Uint8Array([byte]));
  decoder.push(new Uint8Array(0), true);
  assert.equal(decoded, text);
});

test('compress and decompress round-trip with options', () => {
  const dictionary = fflate.strToU8('value 1,value 2,');
  for (const codec of ['gzip', 'zlib', 'deflate']) {
    same(decompress(compress(data, codec, { level: 1 }), codec));
    same(decompress(compress(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), codec), codec, { outputLength: data.length }));
  }
  for (const codec of ['zlib', 'deflate']) {
    same(decompress(compress(data, codec, { dictionary }), codec, { dictionary }));
  }
  same(zlib.gunzipSync(compress(data)));
  const corrupt = compress(data, 'zlib');
  corrupt[corrupt.length - 1] ^= 1; // checksum
  assert.throws(() => decompress(corrupt, 'zlib'), /check/);
  assert.throws(() => compress(data, 'brotli'), /unsupported compression codec for writing/);
  assert.throws(() => compress('text'), /Uint8Array/);
});

test('without node:zlib, Zlib and DEFLATE still decode', (t) => {
  const inputs = { zlib: compress(data, 'zlib'), deflate: compress(data, 'deflate') };
  t.mock.method(process, 'getBuiltinModule', () => undefined); // as in a browser
  for (const [codec, input] of Object.entries(inputs)) same(decompress(input, codec));
});

test('savers write compressed output that the loaders read back', async () => {
  const gzip = { compression: 'gzip', level: 9 };
  assert.deepEqual(await files.loadJSON(files.dumpJSON({ a: 1 }, gzip)), { a: 1 });
  assert.equal((await files.loadCSV(files.saveCSV([{ a: 1 }], gzip))).length, 1);
  assert.deepEqual((await files.loadNPY(files.saveNPY([1, 2], gzip))).toArray(), [1, 2]);
  assert.deepEqual((await files.loadArrayJSON(files.saveArrayJSON([1, 2], gzip))).toArray(), [1, 2]);
  assert.equal((await files.loadDataFrameJSON(files.saveDataFrameJSON(files.loadCSV ? await files.loadCSV('a\n1\n') : [], gzip))).length, 1);
  assert.equal(typeof files.dumpJSON(1), 'string'); // unchanged without compression

  const dir = await mkdtemp(path.join(tmpdir(), 'io-write-'));
  try {
    const at = (name) => path.join(dir, name);
    const frame = await files.loadCSV('a\n1\n');
    await nodeIO.saveJSONFile(at('j'), [1], gzip);
    await nodeIO.saveCSVFile(at('c'), frame, gzip);
    await nodeIO.saveNPYFile(at('n'), [1], gzip);
    await nodeIO.saveArrayJSONFile(at('a'), [1], gzip);
    await nodeIO.saveDataFrameJSONFile(at('d'), frame, gzip);
    for (const name of ['j', 'c', 'n', 'a', 'd']) assert.equal((await readFile(at(name)))[0], 0x1f, name);
    assert.deepEqual(await nodeIO.loadJSONFile(at('j')), [1]);
    assert.equal((await nodeIO.loadCSVFile(at('c'))).length, 1);
    assert.equal((await nodeIO.loadDataFrameJSONFile(at('d'))).length, 1);
    await nodeIO.writeTextFile(at('t'), 'héllo', { compression: 'deflate' });
    assert.equal(await nodeIO.readTextFile(at('t'), { compression: 'deflate' }), 'héllo');
    await nodeIO.writeTextFile(at('plain'), 'é', { encoding: 'latin1' });
    assert.equal((await readFile(at('plain'))).length, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
