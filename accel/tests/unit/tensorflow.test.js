import test from 'node:test';
import assert from 'node:assert/strict';
import {
  tf, tensor, zeros, ones, matMul, add, relu, sum, mean, tidy, backend,
} from '@pymath/accel/tensorflow';

test('tf.tensor and arithmetic', () => {
  const a = tensor([[1, 2], [3, 4]]);
  assert.deepEqual(a.shape, [2, 2]);
  assert.equal(a.rank, 2);
  const b = ones([2, 2]);
  const c = add(a, b);
  assert.equal(c.data[0], 2);
  assert.equal(c.data[3], 5);
  const r = relu(tensor([-1, 0, 2]));
  assert.deepEqual(Array.from(r.data), [0, 0, 2]);
});

test('tf.matMul and reductions', async () => {
  const a = tensor([[1, 2], [3, 4]]);
  const b = tensor([[1, 0], [0, 1]]);
  const c = await matMul(a, b);
  assert.deepEqual(Array.from(c.data), [1, 2, 3, 4]);
  const s = sum(a);
  assert.equal(s.data[0], 10);
  const m = mean(a);
  assert.ok(Math.abs(m.data[0] - 2.5) < 1e-12);
});

test('tf.tidy and backend probe', () => {
  const out = tidy(() => add(zeros([3]), ones([3])));
  assert.equal(out.size, 3);
  assert.ok(['cpu', 'webgpu', 'cuda'].includes(backend()));
  assert.equal(tf.getBackend(), backend());
});
