import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createClusterRegistry, createClusterRegistryHandler, createHttpServiceDiscovery, executeFaultTolerantPartitions } from '@pymath/distributed/distributed-runtime';

test('cluster registry leases, labels and expiry', () => {
  let now = 1000;
  const registry = createClusterRegistry({ leaseMs: 500, now: () => now });
  registry.register({ id: 'gpu-a', endpoint: 'http://node-a:8080', labels: { gpu: 'true', zone: 'west' } });
  registry.register({ id: 'cpu-b', endpoint: 'http://node-b:8080', labels: { gpu: 'false' } });
  assert.equal(registry.discover({ labels: { gpu: 'true' } }).length, 1);
  assert.equal(registry.heartbeat('gpu-a'), true);
  now += 501;
  assert.deepEqual(registry.discover(), []);
});

test('HTTP discovery client registers, discovers, heartbeats and unregisters', async () => {
  const registry = createClusterRegistry();
  const server = createServer(createClusterRegistryHandler(registry));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const discovery = createHttpServiceDiscovery({ registryUrl: `http://127.0.0.1:${server.address().port}` });
    await discovery.register({ id: 'node-1', endpoint: 'http://127.0.0.1:9001', labels: { role: 'worker' } });
    assert.equal((await discovery.discover({ labels: { role: 'worker' } })).length, 1);
    assert.equal((await discovery.heartbeat('node-1')).ok, true);
    assert.equal((await discovery.unregister('node-1')).ok, true);
    assert.equal((await discovery.discover()).length, 0);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('fault-tolerant scheduler retries failed partitions and checkpoints completed output', async () => {
  const checkpoint = new Map();
  const events = [];
  const result = await executeFaultTolerantPartitions([{ id: 'a', value: 2 }, { id: 'b', value: 5 }], ['node-a', 'node-b'], async (task, worker) => {
    if (task.id === 'a' && worker === 'node-a') throw new Error('simulated node loss');
    return task.value * 10;
  }, { checkpoint: { get: id => checkpoint.get(id), set: (id, value) => checkpoint.set(id, value) }, onEvent: e => events.push(e) });
  assert.deepEqual(result, [20, 50]);
  assert.equal(checkpoint.get('a'), 20);
  assert.ok(events.some(e => e.type === 'partition-failed'));
});
