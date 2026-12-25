import test from 'node:test';
import assert from 'node:assert/strict';
import { torch, Tensor, tensor, zeros, ones, randn, matmulT, backends } from '@pymath/accel/torch';
import { jax, grad, vmap, device_put } from '@pymath/accel/device-array';
import { jit } from '@pymath/accel/jit';

test('torch tensor basics and matmul', async () => {
  const a = tensor([[1, 2], [3, 4]]);
  assert.equal(a.numel, 4);
  assert.deepEqual(a.shape, [2, 2]);
  const b = ones([2, 2]);
  const c = await a.matmul(b);
  assert.equal(c.shape[0], 2);
  assert.ok(Math.abs(c.data[0] - 3) < 1e-9);
  const z = zeros([3]);
  assert.equal(z.sum().item(), 0);
  const r = randn([4]);
  assert.equal(r.numel, 4);
  assert.ok(backends().cpu);
  assert.equal(a.to('cpu').device, 'cpu');
});

test('jax grad and vmap', () => {
  const f = (x) => {
    let s = 0;
    for (let i = 0; i < x.length; i++) s += x[i] * x[i];
    return s;
  };
  const g = grad(f)([1, 2, 3]);
  assert.ok(Math.abs(g[0] - 2) < 1e-3);
  assert.ok(Math.abs(g[1] - 4) < 1e-3);
  const mapped = vmap(x => x[0] + 1)({ data: [1, 2, 3, 4], shape: [4, 1] });
  assert.deepEqual(mapped, [2, 3, 4, 5]);
  assert.ok(jax.jit || jit);
});
