import test from 'node:test';
import assert from 'node:assert/strict';
import { seriesToNDArray, dataframeToNDArray, ndarrayToDataFrame, apiParity } from '@pymath/interop/compat';
import { DataFrame, Series } from '@pymath/pandas/dataframe';

test("DataFrame <-> NDArray parity conversions", () => {
  const df = new DataFrame([
    { a: 1, b: 2 },
    { a: 3, b: 4 },
  ]);
  const arr = dataframeToNDArray(df);
  assert.deepEqual(arr.shape, [2, 2]);
  assert.deepEqual(arr.toArray(), [[1, 2], [3, 4]]);
  const roundTrip = ndarrayToDataFrame(arr, ["a", "b"]);
  assert.deepEqual(roundTrip.toRecords(), [{ a: 1, b: 2 }, { a: 3, b: 4 }]);
  const s = new Series([5, 6, 7], "vals");
  assert.deepEqual(seriesToNDArray(s).toArray(), [5, 6, 7]);
  assert.ok(Array.isArray(apiParity.namespaces));
});
