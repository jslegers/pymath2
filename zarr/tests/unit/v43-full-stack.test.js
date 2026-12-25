import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { encodePipeline, decodePipeline, DeltaFilter } from '@pymath/zarr/zarr-codecs';
import { zarr } from '@pymath/zarr/zarr';

describe('Zarr codecs', () => {
  it('delta filter roundtrip', async () => {
    const data = Float64Array.from([1, 3, 6, 10]);
    const enc = DeltaFilter.encode(data);
    const dec = DeltaFilter.decode(enc);
    assert.deepEqual(Array.from(dec), [1, 3, 6, 10]);
  });
  it('pipeline raw', async () => {
    const data = [1, 2, 3, 4];
    const enc = await encodePipeline(data, { compressor: 'bytes' });
    const dec = await decodePipeline(enc, { compressor: 'bytes' });
    assert.deepEqual(Array.from(dec), data);
  });
  it('zarr with compressor metadata', () => {
    const z = zarr.create([4], { chunks: [2], compressor: 'bytes', filters: [] });
    z.fromArray([1, 2, 3, 4]);
    assert.deepEqual(Array.from(z.toArray()), [1, 2, 3, 4]);
  });
});
