import test from 'node:test';
import assert from 'node:assert/strict';
import { SharedStorage, createSharedColumnView, serializeSharedStorageForTransfer, hydrateSharedStorageFromTransfer, serializeColumnViewForTransfer, hydrateColumnViewFromTransfer } from '@pymath/storage/storage';

test("SharedStorage and column view transfer round-trip", () => {
  const storage = SharedStorage.fromValues([10, 20, 30, 40], "float64");
  const { payload, transferList } = serializeSharedStorageForTransfer(storage, { transfer: false });
  assert.equal(payload.__pymathSharedStorage, true);
  assert.equal(Array.isArray(transferList), true);
  const hydrated = hydrateSharedStorageFromTransfer(payload);
  assert.deepEqual(hydrated.toArray(), [10, 20, 30, 40]);

  const view = createSharedColumnView(storage, { offset: 1, length: 3, nullMask: [0, 1, 0] });
  const viewTx = serializeColumnViewForTransfer(view, { transfer: false });
  const hydratedView = hydrateColumnViewFromTransfer(viewTx.payload);
  assert.deepEqual(hydratedView.toArray(), [20, null, 40]);
});
