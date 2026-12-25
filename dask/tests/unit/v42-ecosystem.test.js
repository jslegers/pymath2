import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { from_array, delayed } from '@pymath/dask/dask';

describe('dask lazy arrays', () => {
  it('map sum compute', () => {
    const a = from_array([1, 2, 3, 4], [2]);
    const b = a.map((x) => x * 2);
    assert.deepEqual(Array.from(b.compute()), [2, 4, 6, 8]);
    assert.equal(a.sum().compute(), 10);
  });
  it('delayed', () => {
    const d = delayed((x, y) => x + y, 2, 3);
    assert.equal(d.compute(), 5);
  });
});
