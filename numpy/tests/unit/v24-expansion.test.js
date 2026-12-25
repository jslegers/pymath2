import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { unique, convolve, moving_average } from '@pymath/numpy/ndarray';
import { periodogram, fft, ifft } from '@pymath/numpy/fft';

describe('numpy unique / convolve / moving_average', () => {
  it('unique with counts', () => {
    const r = unique([1, 2, 1, 3], { return_counts: true });
    assert.deepEqual(r.values.toArray(), [1, 2, 3]);
    assert.deepEqual(r.counts.toArray(), [2, 1, 1]);
  });
  it('unique bare still returns array', () => {
    assert.deepEqual(unique([3, 1, 2]).toArray(), [1, 2, 3]);
  });
  it('convolve full', () => {
    assert.deepEqual(convolve([1, 2, 3], [0, 1]).toArray(), [0, 1, 2, 3]);
  });
  it('moving_average length preserved', () => {
    const m = moving_average([1, 2, 3, 4], 2);
    assert.equal(m.size, 4);
  });
});

describe('fft periodogram roundtrip', () => {
  it('ifft(fft(x)) ≈ x for power-of-two', () => {
    const x = [1, 0, -1, 0, 0.5, 0, -0.5, 0];
    const y = ifft(fft(x)).map((z) => z.re);
    for (let i = 0; i < x.length; i++) assert.ok(Math.abs(y[i] - x[i]) < 1e-10);
  });
  it('periodogram positive', () => {
    const p = periodogram([1, 2, 3, 4]);
    assert.ok(p.every((v) => v >= 0));
  });
});
