import test from 'node:test';
import assert from 'node:assert/strict';

test('v15 GPU factorization reports unavailable hardware rather than claiming execution', async () => {
  const { webgpuFactorize } = await import('@pymath/accel/webgpu');
  if (!globalThis.navigator?.gpu) await assert.rejects(() => webgpuFactorize([[2, 0], [0, 2]], { method: 'cholesky' }), /WebGPU is not available/);
});
