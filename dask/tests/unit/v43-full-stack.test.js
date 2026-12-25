import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DistributedScheduler } from '@pymath/dask/dask-distributed';

describe('distributed scheduler', () => {
  it('get and mapPartitions', async () => {
    const sched = new DistributedScheduler({ workers: 2 });
    const dsk = {
      a: 1,
      b: 2,
      c: () => 3,
      d: [((x, y) => x + y), 'a', 'b'],
    };
    assert.equal(await sched.get(dsk, 'd'), 3);
    const parts = await sched.mapPartitions([1, 2, 3, 4], (x) => x * 2, { partitions: 2 });
    const gathered = await sched.gather(parts);
    assert.deepEqual(Array.from(gathered), [2, 4, 6, 8]);
  });
});
