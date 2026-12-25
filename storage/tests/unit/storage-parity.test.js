import test from 'node:test';
import assert from 'node:assert/strict';
import { SharedStorage, createSharedColumnView, normalizeDtype, promoteDtypes } from '@pymath/storage/storage';

test("SharedStorage supports typed buffers, cloning, and column views", () => {
  const storage = SharedStorage.fromValues([10, 20, 30, 40], "float64");
  assert.equal(storage.dtype, "float64");
  assert.equal(storage.length, 4);
  const view = createSharedColumnView(storage, { offset: 1, length: 2, nullMask: [0, 1] });
  assert.equal(view.get(0), 20);
  assert.equal(view.get(1), null);
  const cloned = storage.clone();
  assert.deepEqual(cloned.toArray(), [10, 20, 30, 40]);
});

test("dtype normalization and promotion rules", () => {
  assert.equal(normalizeDtype("FLOAT32"), "float32");
  assert.equal(promoteDtypes("int32", "float64"), "float64");
  assert.equal(promoteDtypes("int8", "uint8"), "int16");
});
