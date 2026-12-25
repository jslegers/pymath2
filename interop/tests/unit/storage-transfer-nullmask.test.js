import test from 'node:test';
import assert from 'node:assert/strict';
import { SharedStorage } from '@pymath/storage/storage';
import { dataFrameFromSharedColumns } from '@pymath/interop/table-ops';

test("DataFrame mean() and dropna() respect nullMasks", () => {
  const df = dataFrameFromSharedColumns(
    {
      a: SharedStorage.fromValues([10, 20, 30], "float64"),
      b: SharedStorage.fromValues([1, 2, 3], "float64"),
    },
    { nullMasks: { b: [0, 1, 0] } }
  );

  const means = df.mean();
  assert.equal(means.a, 20);
  assert.equal(means.b, 2);

  const cleaned = df.dropna();
  assert.deepEqual(cleaned.toRecords(), [
    { a: 10, b: 1 },
    { a: 30, b: 3 },
  ]);
});
