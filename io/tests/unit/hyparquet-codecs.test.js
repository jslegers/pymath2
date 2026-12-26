/** Byte-level tests for decoders that the fixture files do not exercise. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { alpDecode } from '../../src/parquet/hy/alp.js';
import { snappyUncompress } from '../../src/parquet/hy/snappy.js';
import { decodeVariantColumn } from '../../src/parquet/hy/variant.js';
import {
  asyncBufferFromBlob, asyncBufferFromUrl, byteLengthFromUrl, cachedAsyncBuffer, equals, flatten, toJson,
} from '../../src/parquet/hy/utils.js';

const le = (size, set) => {
  const view = new DataView(new ArrayBuffer(size));
  set(view);
  return [...new Uint8Array(view.buffer)];
};
const u32 = (v) => le(4, (d) => d.setUint32(0, v, true));
const i64 = (v) => le(8, (d) => d.setBigInt64(0, v, true));
const text = (s) => [...new TextEncoder().encode(s)];
const reader = (bytes) => ({ view: new DataView(new Uint8Array(bytes).buffer), offset: 0 });

/** One-vector ALP page: header, offset array, AlpInfo, ForInfo, packed deltas, exceptions. */
function alpPage({ count, forBytes, bitWidth, packed = [], exceptions = [], exponent = 1 }) {
  return [0, 0, 3, ...u32(count), ...u32(4), exponent, 0,
    ...le(2, (d) => d.setUint16(0, exceptions.length, true)), ...forBytes, bitWidth, ...packed,
    ...exceptions.flatMap(([position]) => le(2, (d) => d.setUint16(0, position, true))),
    ...exceptions.flatMap(([, bytes]) => bytes)];
}

test('ALP decodes doubles and floats, including exceptions', () => {
  const doubles = alpPage({
    count: 4, forBytes: i64(10n), bitWidth: 8, packed: [0, 1, 2, 3],
    exceptions: [[2, le(8, (d) => d.setFloat64(0, Math.PI, true))]],
  });
  assert.deepEqual([...alpDecode(reader(doubles), 4, 'DOUBLE')], [1, 11 * 0.1, Math.PI, 13 * 0.1]);

  // FOR beyond the safe integer range takes the BigInt path
  const wide = alpPage({ count: 2, forBytes: i64(1n << 60n), bitWidth: 4, packed: [0x10], exponent: 0 });
  assert.deepEqual([...alpDecode(reader(wide), 2, 'DOUBLE')], [2 ** 60, 2 ** 60]);

  const floats = alpPage({ count: 3, forBytes: u32(5), bitWidth: 0, exponent: 0 });
  assert.deepEqual([...alpDecode(reader(floats), 3, 'FLOAT')], [5, 5, 5]);
});

test('ALP rejects malformed pages', () => {
  assert.throws(() => alpDecode(reader([]), 1, 'INT32'), /unsupported type/);
  assert.throws(() => alpDecode(reader([1]), 1, 'FLOAT'), /compression mode/);
  assert.throws(() => alpDecode(reader([0, 1]), 1, 'FLOAT'), /integer encoding/);
  assert.throws(() => alpDecode(reader([0, 0, 2]), 1, 'DOUBLE'), /log_vector_size/);
  assert.throws(() => alpDecode(reader([0, 0, 3, ...u32(2)]), 1, 'DOUBLE'), /num_elements/);
  assert.throws(() => alpDecode(reader([0, 0, 3, ...u32(2)]), 1, 'FLOAT'), /num_elements/);
});

test('snappy handles literals, all copy widths and corrupt input', () => {
  const run = (input, size) => {
    const out = new Uint8Array(size);
    snappyUncompress(new Uint8Array(input), out);
    return out;
  };
  const abcd = [3 << 2, ...text('abcd')];
  assert.equal(new TextDecoder().decode(run([16, ...abcd, 0x01, 4, 0x0e, 4, 0, 0x0f, 4, 0, 0, 0], 16)), 'abcd'.repeat(4));
  const long = Array.from({ length: 100 }, (_, i) => i);
  assert.deepEqual([...run([100, 60 << 2, 99, ...long], 100)], long);

  assert.throws(() => run([0x80], 1), /length header/);
  assert.throws(() => run([1, 0], 1), /eof marker/);
  assert.throws(() => run([1, 60 << 2, 0], 1), /literal pos/);
  assert.throws(() => run([9, 8 << 2, 1], 9), /exceeds input/);
  assert.throws(() => run([4, 0x02, 1], 4), /end of input/);
  assert.throws(() => run([4, 0x03, 1], 4), /end of input/);
  assert.throws(() => run([4, 0x01, 0], 4), /invalid offset/);
  assert.throws(() => run([4, 0x01, 9], 4), /before start/);
  assert.throws(() => run([9, ...abcd], 9), /premature end/);
});

test('variant values decode by type', () => {
  const metadata = new Uint8Array([0x01, 2, 0, 1, 2, ...text('ab')]);
  const decode = (bytes) => decodeVariantColumn({ metadata, value: new Uint8Array(bytes) });
  const prim = (id, ...bytes) => [id << 2, ...bytes];
  assert.equal(decode(prim(0)), null);
  assert.equal(decode(prim(1)), true);
  assert.equal(decode(prim(2)), false);
  assert.equal(decode(prim(3, 0xff)), -1);
  assert.equal(decode(prim(4, 2, 1)), 258);
  assert.equal(decode(prim(5, ...u32(70000))), 70000);
  assert.equal(decode(prim(6, ...i64(-5n))), -5n);
  assert.equal(decode(prim(7, ...le(8, (d) => d.setFloat64(0, 2.5, true)))), 2.5);
  assert.equal(decode(prim(8, 2, ...u32(1234))), 12.34);
  assert.equal(decode(prim(9, 1, ...i64(55n))), 5.5);
  assert.equal(decode(prim(10, 0, ...i64(7n), ...i64(0n))), 7);
  assert.equal(decode(prim(11, ...u32(1))).getTime(), 86400000);
  assert.equal(decode(prim(12, ...i64(1000n))).getTime(), 1);
  assert.equal(decode(prim(14, ...le(4, (d) => d.setFloat32(0, 1.5, true)))), 1.5);
  assert.deepEqual([...decode(prim(15, ...u32(2), 7, 8))], [7, 8]);
  assert.equal(decode(prim(16, ...u32(2), ...text('hi'))), 'hi');
  assert.equal(decode(prim(17, ...i64(3n))), 3n);
  assert.equal(decode(prim(18, ...i64(2000000n))).getTime(), 2);
  assert.equal(decode(prim(20, ...Array(16).fill(0xab))), 'abababab-abab-abab-abab-abababababab');
  assert.equal(decode([(2 << 2) | 1, ...text('yo')]), 'yo'); // short string
  assert.deepEqual(decode([0x02, 2, 0, 1, 0, 1, 2, ...prim(1), ...prim(2)]), { a: true, b: false });
  assert.deepEqual(decode([0x03, 2, 0, 1, 2, ...prim(1), ...prim(0)]), [true, null]);
  assert.throws(() => decode(prim(63)), /unsupported variant primitive/);
  assert.throws(() => decodeVariantColumn({ metadata: new Uint8Array([2]) }), /metadata version/);
});

test('shredded variant fields merge with the binary remainder', () => {
  const metadata = new Uint8Array([0x01, 2, 0, 1, 2, ...text('ab')]);
  const value = new Uint8Array([0x02, 1, 1, 0, 1, 2 << 2]); // { b: false }
  const flag = new Uint8Array([1 << 2]);
  const decode = (typed_value, extra) => decodeVariantColumn({ metadata, typed_value, value: extra });
  assert.deepEqual(decode({ a: { typed_value: 1 }, ignored: {} }, value), { b: false, a: 1 });
  assert.deepEqual(decode({ a: { value: flag }, b: { typed_value: null, value: null } }), { a: true, b: null });
  assert.deepEqual(decode([flag, { typed_value: 2 }, new Date(0)]), [true, 2, new Date(0)]);
  assert.deepEqual(decodeVariantColumn([5, { plain: 1 }]), [5, { plain: 1 }]);
});

test('JSON conversion, equality and flattening', () => {
  assert.deepEqual(toJson({ a: 1n, b: -0, c: new Uint8Array([1]), d: new Date(0), e: undefined, f: [undefined] }),
    { a: 1, b: 0, c: [1], d: '1970-01-01T00:00:00.000Z', f: [null] });
  assert.ok(equals(new Uint8Array([1]), new Uint8Array([1])));
  assert.ok(!equals(new Uint8Array([1]), new Uint8Array([2])));
  assert.ok(!equals(new Uint8Array([1]), new Uint8Array([])));
  assert.ok(equals(new Date(1), new Date(1)));
  assert.ok(!equals(new Date(1), {}));
  assert.ok(equals([1, { a: 2 }], [1, { a: 2 }]));
  assert.ok(!equals([1], [2]));
  assert.ok(!equals([1], [1, 2]));
  assert.ok(!equals({ a: 1 }, { a: 1, b: 2 }));
  assert.ok(!equals({ a: 1 }, { a: 2 }));
  assert.ok(equals(1, '1', false));
  assert.deepEqual(flatten(), []);
  assert.deepEqual(flatten([[1], [2]]), [1, 2]);
});

const bytes = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
const read = async (buffer, start, end) => [...new Uint8Array(await buffer.slice(start, end))];

test('URL buffers use range requests and fall back when unsupported', async () => {
  const ranged = async (url, init) => {
    if (init.method === 'HEAD') return new Response(null, { status: 403 });
    const [, start, end] = init.headers.get('Range').match(/(\d+)-(\d*)/);
    return new Response(bytes.slice(+start, end ? +end + 1 : undefined), {
      status: 206, headers: { 'Content-Range': `bytes ${start}-${end}/10` },
    });
  };
  const remote = await asyncBufferFromUrl({ url: 'http://x', fetch: ranged });
  assert.equal(remote.byteLength, 10);
  assert.deepEqual(await read(remote, 2, 4), [2, 3]);

  let calls = 0;
  const whole = await asyncBufferFromUrl({ url: 'http://x', byteLength: 10, fetch: async () => { calls++; return new Response(bytes); } });
  assert.deepEqual(await read(whole, 1, 3), [1, 2]);
  assert.deepEqual(await read(whole, 8), [8, 9]);
  assert.equal(calls, 1);

  await assert.rejects(asyncBufferFromUrl({}), /missing url/);
  const failing = await asyncBufferFromUrl({ url: 'http://x', byteLength: 1, fetch: async () => new Response('no', { status: 500 }) });
  await assert.rejects(failing.slice(0, 1), /fetch failed 500/);
});

test('byte length discovery handles HEAD and GET responses', async () => {
  const fake = (head, get) => async (url, init) => (init.method === 'HEAD' ? head : get)();
  const response = (status, headers) => () => new Response(null, { status, headers });
  const length = (head, get) => byteLengthFromUrl('http://x', {}, fake(head, get));
  assert.equal(await length(response(200, { 'Content-Length': '42' })), 42);
  assert.equal(await length(response(200), response(200, { 'Content-Length': '7' })), 7);
  await assert.rejects(length(response(404)), /head failed 404/);
  await assert.rejects(length(response(403), response(500)), /range failed 500/);
  await assert.rejects(length(response(403), response(206)), /missing content-range/);
  await assert.rejects(length(response(403), response(206, { 'Content-Range': 'bad' })), /invalid content-range/);
  await assert.rejects(length(response(403), response(200)), /does not support range/);
});

test('blob and cached buffers return the requested bytes', async () => {
  assert.deepEqual(await read(asyncBufferFromBlob(new Blob([bytes])), 3, 5), [3, 4]);
  assert.deepEqual(await read(cachedAsyncBuffer(asyncBufferFromBlob(new Blob([bytes]))), 3, 5), [3, 4]);

  let reads = 0;
  const source = { byteLength: 10, slice: async (s, e) => { reads++; return bytes.slice(s, e).buffer; } };
  const cache = cachedAsyncBuffer(source, { minSize: 0 });
  const [a, b] = await Promise.all([read(cache, 2, 8), read(cache, 2, 8)]);
  assert.deepEqual(a, b);
  assert.deepEqual(await read(cache, 3, 5), [3, 4]);
  assert.deepEqual(await read(cache, 2, 8), [2, 3, 4, 5, 6, 7]);
  assert.equal(reads, 1);
  assert.deepEqual(await read(cache, -2), [8, 9]);
  assert.throws(() => cache.slice(-2, 5), /suffix range/);
  assert.throws(() => cache.slice(5, 2), /empty range/);
});
