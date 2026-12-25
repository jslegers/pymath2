import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeArrayJSON, decodeArrayJSON, encodeDataFrameJSON, decodeDataFrameJSON, toArrowInterchange, fromArrowInterchange } from '@pymath/io/serialization';
import { DataFrame } from '@pymath/pandas/dataframe';
import { array } from '@pymath/numpy/ndarray';

test("serialization helpers round-trip arrays, DataFrames, and Arrow descriptors", () => {
  const arr = array([1, 2, 3], { dtype: "float64" });
  const restoredArr = decodeArrayJSON(encodeArrayJSON(arr));
  assert.deepEqual(restoredArr.toArray(), [1, 2, 3]);

  const df = new DataFrame([{ a: 1, b: "x" }, { a: 2, b: "y" }]);
  const restoredCols = decodeDataFrameJSON(encodeDataFrameJSON(df, { orient: "columns" }));
  assert.deepEqual(restoredCols.toRecords(), df.toRecords());
  assert.throws(() => encodeDataFrameJSON(df, { orient: "invalid" }), TypeError);

  const arrow = toArrowInterchange(df);
  assert.deepEqual(fromArrowInterchange(arrow).toRecords(), df.toRecords());
});
