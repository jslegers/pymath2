import test from 'node:test';
import assert from 'node:assert/strict';
import { NDArray, asarray, encodeNPY, decodeNPY } from '../../src/ndarray.js';

test('uint8 and bool stay distinct, including through NPY', () => {
  for (const dtype of ['uint8', 'bool']) {
    const array = asarray([1, 0, 1], dtype);
    for (const copy of [array, array.copy(), array.reshape(3, 1), decodeNPY(encodeNPY(array))]) {
      assert.equal(copy.dtype, dtype);
    }
  }
  assert.equal(new NDArray(new Uint8Array([2]), [1]).dtype, 'uint8');
});
