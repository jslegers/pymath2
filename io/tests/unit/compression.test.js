/** Decompression checked against output from independent compressors (pyarrow and node:zlib). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { compressors, decompress, detectCompression } from '../../src/compression.js';
import * as files from '../../src/files.js';
import * as nodeIO from '../../src/node/io.js';
import { asyncBufferFromBytes } from '../../src/parquet.js';
import { parquetMetadataAsync, parquetReadObjects } from '../../src/parquet/hy/index.js';
import { decompressPage } from '../../src/parquet/hy/datapage.js';

const fixture = (name) => new Uint8Array(readFileSync(new URL(`../fixtures/${name}`, import.meta.url)));
const text = Buffer.from(Array.from({ length: 200 },
  (_, i) => `${i},row-${String(i).padStart(3, '0')},the quick brown fox jumps over the lazy dog\n`).join(''));
const streams = { SNAPPY: 'snappy', LZ4_RAW: 'lz4raw', ZSTD: 'zst', GZIP: 'gz', BROTLI: 'br' };
const same = (actual, expected) => assert.ok(Buffer.from(actual).equals(Buffer.from(expected)), 'bytes differ');

/** Deterministic mix of repetitive and random-looking bytes. */
function sample(length) {
  let seed = 7;
  return Buffer.from(Array.from({ length }, (_, i) => {
    seed = (seed * 48271) % 2147483647;
    return (i >> 10) % 2 ? seed & 255 : 'compressible data '.charCodeAt(i % 18);
  }));
}

for (const [codec, file] of Object.entries({ SNAPPY: 'snappy', GZIP: 'gzip', BROTLI: 'brotli', ZSTD: 'zstd', LZ4_RAW: 'lz4' })) {
  test(`parquet ${codec} pages decode`, async () => {
    const source = asyncBufferFromBytes(fixture(`py-codec-${file}.parquet`));
    const metadata = await parquetMetadataAsync(source);
    assert.equal(metadata.row_groups[0].columns[0].meta_data.codec, codec);
    const rows = await parquetReadObjects({ file: source });
    assert.equal(rows.length, 200);
    for (const [i, row] of rows.entries()) {
      assert.equal(row.id, BigInt(i));
      assert.equal(row.name, `row-${String(i).padStart(3, '0')}`);
      assert.equal(row.score, i / 4);
    }
  });
}

test('legacy Hadoop-framed and bare LZ4 both decode', () => {
  const block = fixture('py-text.lz4raw');
  const header = Buffer.alloc(8);
  header.writeUInt32BE(text.length, 0);
  header.writeUInt32BE(block.length, 4);
  const framed = Buffer.concat([header, block, header, block]);
  same(decompressPage(framed, text.length * 2, 'LZ4'), Buffer.concat([text, text]));
  same(decompressPage(block, text.length, 'LZ4'), text);
});

test('every codec decodes a bare stream, with and without a known size', () => {
  for (const [codec, suffix] of Object.entries(streams)) {
    const input = fixture(`py-text.${suffix}`);
    same(decompress(input, codec, { outputLength: text.length }), text);
    if (codec !== 'LZ4_RAW') same(decompress(input, codec.toLowerCase()), text);
  }
});

test('gzip and brotli round-trip against node:zlib', () => {
  for (const length of [0, 1, 1000, 300_000]) {
    const data = sample(length);
    for (const level of [1, 6, 9]) {
      const gz = zlib.gzipSync(data, { level });
      same(decompress(gz), data);
      // the pure-JS inflater used where node:zlib is unavailable (raw deflate skips the zlib path)
      same(decompress(zlib.deflateRawSync(data, { level }), 'gzip'), data);
    }
    for (const quality of [0, 5, 11]) {
      const br = zlib.brotliCompressSync(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: quality } });
      same(decompress(br, 'br'), data);
    }
  }
});

test('bad input and wrong sizes are rejected', () => {
  for (const [codec, suffix] of Object.entries(streams)) {
    const input = fixture(`py-text.${suffix}`);
    const half = input.subarray(0, input.length >> 1);
    assert.throws(() => decompress(half, codec, { outputLength: text.length }), codec);
    assert.throws(() => decompress(input, codec, { outputLength: text.length + 1 }), codec);
    assert.throws(() => decompress(input, codec, { outputLength: text.length - 1 }), codec);
  }
  assert.throws(() => decompress(fixture('py-text.lz4raw'), 'lz4'), /outputLength/);
  assert.throws(() => decompress(text, 'lzo'), /unsupported compression codec/);
  assert.throws(() => decompress('text'), /Uint8Array/);
  assert.throws(() => decompress(new Uint8Array([0x80]), 'snappy'), /length header/);
  assert.throws(() => decompressPage(text, 1, 'LZO'), /unsupported compression codec/);
});

test('auto detection leaves other input untouched and callers can override codecs', () => {
  assert.equal(detectCompression(fixture('py-text.gz')), 'GZIP');
  assert.equal(detectCompression(fixture('py-text.zst')), 'ZSTD');
  assert.equal(decompress(text), text);
  assert.equal(decompress(text.buffer.slice(0, 4)).length, 4);
  assert.deepEqual(Object.keys(compressors), ['SNAPPY', 'GZIP', 'BROTLI', 'ZSTD', 'LZ4', 'LZ4_RAW']);
  const custom = new Uint8Array([9]);
  assert.equal(decompressPage(text, 1, 'GZIP', { GZIP: () => custom }), custom);
});

test('file loaders read compressed input', async () => {
  const csv = Buffer.from('a,b\n1,2\n');
  const gz = zlib.gzipSync(csv);
  const br = zlib.brotliCompressSync(csv);
  for (const source of [gz, new Blob([gz])]) {
    assert.equal(await files.readText(source), 'a,b\n1,2\n');
    assert.equal((await files.loadCSV(source)).length, 1);
  }
  assert.equal(await files.readText(new Blob([br]), { compression: 'brotli' }), 'a,b\n1,2\n');
  assert.equal(await files.readText(new Blob([csv])), 'a,b\n1,2\n');
  same(await files.readBytes(gz), gz); // raw by default
  assert.deepEqual(await files.loadJSON(zlib.gzipSync('{"x":1}')), { x: 1 });
  const npy = files.saveNPY([1, 2, 3]);
  assert.deepEqual((await files.loadNPY(zlib.gzipSync(npy))).toArray(), [1, 2, 3]);

  const dir = await mkdtemp(path.join(tmpdir(), 'io-compression-'));
  try {
    const at = async (name, bytes) => {
      const file = path.join(dir, name);
      await writeFile(file, bytes);
      return file;
    };
    assert.equal((await nodeIO.loadCSVFile(await at('a.csv.gz', gz))).length, 1);
    assert.equal((await nodeIO.loadCSVFile(await at('a.csv.br', br), { compression: 'brotli' })).length, 1);
    assert.deepEqual(await nodeIO.loadJSONFile(await at('a.json.gz', zlib.gzipSync('[1]'))), [1]);
    assert.deepEqual((await nodeIO.loadNPYFile(await at('a.npy.gz', zlib.gzipSync(npy)))).toArray(), [1, 2, 3]);
    same(await nodeIO.readBytesFile(path.join(dir, 'a.csv.gz')), gz);
    assert.equal(await nodeIO.readTextFile(await at('plain.txt', 'é'), { encoding: 'utf-8' }), 'é');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('output far larger than the input is returned complete', () => {
  // several metablocks / blocks, forcing the Brotli output buffer to grow repeatedly
  const data = Buffer.concat([Buffer.alloc(20_000_000, 'a'), sample(500_000)]);
  const br = zlib.brotliCompressSync(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } });
  same(decompress(br, 'brotli'), data);
  same(decompress(br, 'brotli', { outputLength: data.length }), data);
  assert.throws(() => decompressPage(br, 1000, 'BROTLI'), /expected 1000/);
  same(decompress(zlib.gzipSync(data)), data);
  same(decompress(zlib.deflateRawSync(data), 'gzip'), data);
});

test('concatenated gzip members and zstd frames decode, empty input does not', () => {
  for (const suffix of ['gz', 'zst']) {
    const stream = fixture(`py-text.${suffix}`);
    same(decompress(Buffer.concat([stream, stream])), Buffer.concat([text, text]));
  }
  for (const codec of Object.keys(streams)) {
    assert.throws(() => decompress(new Uint8Array(0), codec, { outputLength: 1 }), /empty/);
  }
});
