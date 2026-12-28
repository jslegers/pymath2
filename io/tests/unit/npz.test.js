/** .npz support, checked against archives written by NumPy (see ../fixtures/make-numpy-fixtures.py). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { loadNPZ, saveNPZ } from '../../src/files.js';
import { loadNPZFile, saveNPZFile } from '../../src/node/io.js';
import { strToU8, zipSync } from '../../src/fflate.js';

const expected = {
  f8: ['float64', [2, 3], [[0, 0.25, 0.5], [0.75, 1, 1.25]]],
  f4: ['float32', [2], [1.5, -2.5]],
  i4: ['int32', [3], [-1, 0, 1]],
  u1: ['uint8', [200], Array.from({ length: 200 }, (_, i) => i)],
  flag: ['bool', [3], [1, 0, 1]],
  fortran: ['int16', [2, 3], [[0, 1, 2], [3, 4, 5]]],
  scalar: ['float64', [], 7.5],
  empty: ['float64', [0], []],
};

function check(arrays) {
  assert.deepEqual(Object.keys(arrays).sort(), Object.keys(expected).sort());
  for (const [name, [dtype, shape, values]] of Object.entries(expected)) {
    assert.equal(arrays[name].dtype, dtype, name);
    assert.deepEqual([...arrays[name].shape], shape, name);
    assert.deepEqual(arrays[name].toArray(), values, name);
  }
}

for (const kind of ['stored', 'deflated']) {
  test(`reads ${kind} archives written by NumPy and round-trips them`, async () => {
    const arrays = await loadNPZ(readFileSync(new URL(`../fixtures/np-${kind}.npz`, import.meta.url)));
    check(arrays);
    for (const compressed of [false, true]) check(await loadNPZ(saveNPZ(arrays, { compressed })));
  });
}

test('names, compression levels and outer compression', async () => {
  assert.deepEqual(Object.keys(await loadNPZ(saveNPZ([[1], [2]]))), ['arr_0', 'arr_1']);
  const zeros = { z: new Array(1000).fill(0) };
  const stored = saveNPZ(zeros);
  assert.ok(saveNPZ(zeros, { compressed: true, level: 9 }).length < stored.length / 10);
  const gz = saveNPZ(zeros, { compression: 'gzip' });
  assert.ok(zlib.gunzipSync(gz).length === stored.length);
  assert.equal((await loadNPZ(new Blob([gz]))).z.size, 1000);
  assert.deepEqual(await loadNPZ(saveNPZ({})), {});
  const other = await loadNPZ(zipSync({ 'note.txt': strToU8('hi') }));
  assert.deepEqual([...other['note.txt']], [104, 105]);
});

test('rejects input that is not arrays or not an archive', async () => {
  assert.throws(() => saveNPZ(null), /expected an object/);
  assert.throws(() => saveNPZ(new Float64Array(2)), /expected an object/);
  await assert.rejects(loadNPZ(new Uint8Array(100)), /invalid zip/);
});

test('writes and reads .npz files', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'io-npz-'));
  try {
    const file = path.join(dir, 'nested', 'a.npz');
    await saveNPZFile(file, { a: [1, 2] }, { compressed: true });
    assert.deepEqual((await loadNPZFile(file)).a.toArray(), [1, 2]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
