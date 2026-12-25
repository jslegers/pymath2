import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DataArray } from '@pymath/xarray/xarray';

describe('xarray DataArray', () => {
  it('coords sel mean', () => {
    const da = new DataArray([1, 2, 3, 4], {
      dims: ['x', 'y'],
      coords: { x: ['a', 'b'], y: [10, 20] },
    });
    // shape inference: 4 elements with 2 dims needs explicit shape — use 2x2
    const da2 = new DataArray({ data: [1, 2, 3, 4], shape: [2, 2] }, {
      dims: ['x', 'y'],
      coords: { x: ['a', 'b'], y: [10, 20] },
    });
    assert.equal(da2.dims.length, 2);
    const m = da2.mean('y');
    assert.equal(m.values[0], 1.5);
    const s = da2.sel({ x: 'b' });
    assert.ok(s.size >= 1);
  });
});
