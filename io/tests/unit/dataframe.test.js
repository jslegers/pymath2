import test from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame } from '@pymath/pandas/dataframe';
import np from '@pymath/numpy/ndarray';

test('JSON serialization preserves dates and NaN in numeric arrays', async () => {
  const { encodeDataFrameJSON, decodeDataFrameJSON, encodeArrayJSON, decodeArrayJSON } = await import('@pymath/io/serialization');
  const frame = new DataFrame([{ at: new Date('2026-03-04T00:00:00Z'), x: 1 }]);
  const restored = decodeDataFrameJSON(encodeDataFrameJSON(frame));
  assert.ok(restored.get('at').at(0) instanceof Date);
  const values = decodeArrayJSON(encodeArrayJSON(np.array([NaN, Infinity, -Infinity])));
  assert.ok(Number.isNaN(values.get(0)));
  assert.equal(values.get(1), Infinity);
  assert.equal(values.get(2), -Infinity);
});
