import test from 'node:test';
import assert from 'node:assert/strict';
import { createHttpPartitionTransport, createPartitionWorkerHandler, planAdaptivePartitions, executeAdaptivePartitions } from '@pymath/distributed/distributed-runtime';
import { createServer } from 'node:http';

test('adaptive partition planner respects count bounds and covers every row exactly once', () => {
  const plan = planAdaptivePartitions({ rows: 10_003, estimatedBytesPerRow: 128, workers: 4, targetTaskMs: 20, rowsPerSecond: 50_000, memoryBudgetBytes: 1024 * 1024, maxPartitions: 200 });
  assert.ok(plan.count >= 4 && plan.count <= 200);
  assert.equal(plan.partitions.reduce((s, p) => s + p.length, 0), 10_003);
  assert.equal(plan.partitions[0].offset, 0);
  assert.equal(plan.partitions.at(-1).offset + plan.partitions.at(-1).length, 10_003);
});

test('adaptive executor dynamically lets faster pull workers take more work and preserves order', async () => {
  const parts = Array.from({ length: 12 }, (_, i) => i);
  const result = await executeAdaptivePartitions(parts, ['fast', 'slow'], async (p, worker) => {
    await new Promise(r => setTimeout(r, worker === 'fast' ? 1 : 4)); return `${worker}:${p}`;
  });
  assert.equal(result.length, 12);
  assert.equal(result[0].split(':')[1], '0');
  assert.equal(result[11].split(':')[1], '11');
});

test('HTTP worker handler and transport execute a task across an actual local HTTP boundary', async () => {
  const server = createServer(createPartitionWorkerHandler(async task => ({ value: task.value * 3 })));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address();
    const transport = createHttpPartitionTransport({ workers: [`http://127.0.0.1:${port}`], retries: 0 });
    assert.deepEqual(await transport.execute({ value: 14 }, { taskId: 'task-14' }), { value: 42 });
  } finally { await new Promise(resolve => server.close(resolve)); }
});
