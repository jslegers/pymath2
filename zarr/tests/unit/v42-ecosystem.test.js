import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { zarr, MemoryStore } from '@pymath/zarr/zarr';

describe('zarr chunked store', () => {
  it('create write read', () => {
    const store = new MemoryStore();
    const z = zarr.create([4], { chunks: [2], store, path: 't' });
    z.fromArray([1, 2, 3, 4]);
    assert.equal(z.get(0), 1);
    assert.equal(z.get(3), 4);
    assert.deepEqual(Array.from(z.toArray()), [1, 2, 3, 4]);
    const z2 = zarr.open_array(store, 't');
    assert.deepEqual(Array.from(z2.toArray()), [1, 2, 3, 4]);
  });
});
