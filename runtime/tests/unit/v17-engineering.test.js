import test from 'node:test';
import assert from 'node:assert/strict';
import { captureMemorySnapshot, compareMemorySnapshots, profileMemory } from '@pymath/runtime/memory-profiler';

test('memory snapshots report deltas and profiler captures repeated samples', async () => {
  const before = captureMemorySnapshot({ label: 'before' });
  const after = { ...before, heapUsed: (before.heapUsed ?? 10) + 100 };
  assert.equal(compareMemorySnapshots(before, after).delta.heapUsed, 100);
  const report = await profileMemory(async () => new Array(100).fill(1), { rounds: 3, warmup: 1 });
  assert.equal(report.samples.length, 3);
  assert.equal(typeof report.gcAvailable, 'boolean');
});
