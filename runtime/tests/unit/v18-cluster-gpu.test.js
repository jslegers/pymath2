import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { detectMemoryLeak, writeHeapSnapshot, analyzeHeapSnapshot } from '@pymath/runtime/memory-profiler';

test('heap leak detector identifies sustained growth and rejects flat telemetry', () => {
  const growing = Array.from({ length: 8 }, (_, i) => ({ heapUsed: 10_000 + i * 2_000 }));
  const flat = Array.from({ length: 8 }, () => ({ heapUsed: 10_000 }));
  assert.equal(detectMemoryLeak(growing, { thresholdBytesPerRound: 100 }).suspectedLeak, true);
  assert.equal(detectMemoryLeak(flat, { thresholdBytesPerRound: 100 }).suspectedLeak, false);
});

test('V8 heap snapshot can be written and summarized', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pymath-v18-'));
  try {
    const filename = await writeHeapSnapshot({ filename: join(dir, 'heap.heapsnapshot') });
    const report = await analyzeHeapSnapshot(filename, { top: 5 });
    assert.ok(report.totalNodes > 0);
    assert.ok(report.byType.length > 0);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
