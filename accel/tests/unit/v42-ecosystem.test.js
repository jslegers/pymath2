import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DeviceArray, device_put, devices, cupy, grad, vmap } from '@pymath/accel/device-array';

describe('jax/cupy device arrays', () => {
  it('devices and device_put', async () => {
    const info = devices();
    assert.equal(info.cpu, true);
    const a = await device_put([1, 2, 3], 'cpu');
    assert.equal(a.device, 'cpu');
    const host = await a.device_get();
    assert.ok(host);
  });
  it('grad and vmap', () => {
    const g = grad((x) => x[0] * x[0] + x[1]);
    const gv = g([3, 4]);
    assert.ok(Math.abs(gv[0] - 6) < 1e-4);
    const mapped = vmap((row) => row[0] + row[1])({ data: [1, 2, 3, 4], shape: [2, 2] });
    assert.deepEqual(mapped, [3, 7]);
  });
  it('cupy namespace', () => {
    assert.equal(typeof cupy.cuda.is_available(), 'boolean');
    const a = cupy.asarray([1, 2]);
    assert.ok(a instanceof DeviceArray);
  });
});
