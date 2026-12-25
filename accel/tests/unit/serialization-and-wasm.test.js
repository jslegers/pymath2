import test from 'node:test';
import assert from 'node:assert/strict';
import { hypotBatch, polynomialBatch, matmulBatch } from '@pymath/accel/wasm';

test("WASM/JS fallback batch kernels", async () => {
  assert.equal(await hypotBatch([3, 4]), 5);
  const poly = await polynomialBatch([1, 2, 3], [0, 1, 2]);
  assert.deepEqual(Array.from(poly), [1, 6, 17]);
  const mm = await matmulBatch([1, 2, 3, 4], [2, 0, 1, 2], 2, 2, 2);
  assert.deepEqual(Array.from(mm), [4, 4, 10, 8]);
});
