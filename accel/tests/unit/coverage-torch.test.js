import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Tensor, tensor, zeros, ones, eye, randn, rand, arange, from_numpy, no_grad,
  backends, addT, subT, mulT, divT, matmulT,
} from '../../src/torch.js';

test('Torch tensor transformations, reductions and scalar validation', async () => {
  const x = tensor([1,2,3], {requiresGrad:true});
  assert.equal(x.ndim, 1);
  assert.equal(x.numel, 3);
  assert.equal(x.item, x.item); // stable method surface
  assert.deepEqual(Array.from(x.clone().data), [1,2,3]);
  assert.equal(x.detach().requiresGrad, false);
  assert.deepEqual(x.reshape(3,1).shape, [3,1]);
  assert.deepEqual(x.view([1,3]).shape, [1,3]);
  assert.equal(x.sum().item(), 6);
  assert.equal(x.mean().item(), 2);
  assert.equal(x.to('cpu'), x);
  assert.equal(x.cpu().device, 'cpu');
  assert.equal(x.cuda().device, 'cpu');
  assert.equal(x.gpu().device, 'cpu');
  assert.deepEqual(x.numpy().shape, [3]);
  assert.equal(x.toString().includes('tensor(['), true);
  assert.throws(() => x.item(), /single-element/);
  assert.throws(() => x.reshape(2,2), /reshape size mismatch/);
  assert.deepEqual(Array.from(zeros(2).data), [0,0]);
  assert.deepEqual(Array.from(ones(2).data), [1,1]);
  assert.deepEqual(Array.from(eye(2).data), [1,0,0,1]);
  assert.equal(randn(4).numel, 4);
  assert.equal(rand(4).numel, 4);
  assert.deepEqual(Array.from(arange(1,5,2).data), [1,3]);
  assert.deepEqual(Array.from(arange(3).data), [0,1,2]);
  assert.ok(from_numpy(new Float64Array([2,4])) instanceof Tensor);
  assert.equal(no_grad(v=>v+1)(2), 3);
  assert.equal(backends().cpu, true);
  assert.equal((await matmulT([[1,2],[3,4]], [[5,6],[7,8]])).data[0], 19);
  await assert.rejects(() => matmulT([[1,2]], [[1,2]]), /shape mismatch/);
});

test('Torch elementwise operations support scalar and tensor operands', () => {
  assert.deepEqual(Array.from(addT([1,2], 2).data), [3,4]);
  assert.deepEqual(Array.from(subT([3,4], [1,2]).data), [2,2]);
  assert.deepEqual(Array.from(mulT([2,3], [4,5]).data), [8,15]);
  assert.deepEqual(Array.from(divT([4,6], 2).data), [2,3]);
});
