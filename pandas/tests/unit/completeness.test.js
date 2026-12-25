import test from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame } from '@pymath/pandas/dataframe';

test("expanded pandas DataFrame helpers work", () => {
  const df = new DataFrame([
    { k: "a", x: 1, y: 2 },
    { k: "a", x: 1, y: 2 },
    { k: "b", x: 2, y: 4 },
  ]);
  assert.deepEqual(df.rename({ x: "val" }).columns, ["k", "val", "y"]);
  assert.equal(df.dropDuplicates().length, 2);
  assert.equal(df.sample(2, { seed: 42 }).length, 2);
  assert.deepEqual(df.assign({ z: (d) => d.get("x").toArray().map((v) => v * 10) }).get("z").toArray(), [10, 10, 20]);
  assert.deepEqual(df.nunique(), { k: 2, x: 2, y: 2 });
  assert.deepEqual(df.cumsum(["x"]).get("x").toArray(), [1, 2, 4]);
  const corr = df.corr();
  assert.ok(Math.abs(corr.get("y").at(0) - 1) < 1e-12);
});
